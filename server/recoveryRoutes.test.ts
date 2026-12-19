import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createAccountRouter } from './accountRoutes';
import { createRecoveryRouter } from './recoveryRoutes';
import { JsonStore } from './store';

const ENV_KEYS = ['APP_URL', 'ALLOW_DEV_AUTH_EMAIL', 'AUTH_EMAIL_WEBHOOK_URL', 'AUTH_EMAIL_WEBHOOK_TOKEN'] as const;

function preserveEnvironment(t: test.TestContext) {
  const previous = new Map<string, string | undefined>();
  for (const key of ENV_KEYS) {
    previous.set(key, process.env[key]);
    delete process.env[key];
  }
  t.after(() => {
    for (const key of ENV_KEYS) {
      const value = previous.get(key);
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

async function setup(t: test.TestContext) {
  const directory = await mkdtemp(path.join(tmpdir(), 'lumora-recovery-'));
  const store = new JsonStore(path.join(directory, 'data.json'));
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', createRecoveryRouter(store));
  app.use('/api', createAccountRouter(store));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  });
  const address = server.address() as AddressInfo;
  return { store, baseUrl: `http://127.0.0.1:${address.port}` };
}

async function register(baseUrl: string, email: string) {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Recovery User', email, password: 'StrongPassword123!' }),
  });
  assert.equal(response.status, 201);
  const data = (await response.json()) as { user: { id: string }; csrfToken: string };
  const cookie = (response.headers.get('set-cookie') || '').match(/lumora_(?:session|csrf)=[^;]+/g)?.join('; ') || '';
  return { id: data.user.id, cookie, csrfToken: data.csrfToken };
}

test('password recovery and email verification use single-use hashed tokens', async (t) => {
  preserveEnvironment(t);
  process.env.APP_URL = 'https://app.example.com';
  process.env.ALLOW_DEV_AUTH_EMAIL = 'true';
  const { store, baseUrl } = await setup(t);
  const account = await register(baseUrl, 'recovery@example.com');

  const forgotResponse = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'recovery@example.com' }),
  });
  assert.equal(forgotResponse.status, 200);
  const forgot = (await forgotResponse.json()) as { delivery: string; devUrl?: string };
  assert.equal(forgot.delivery, 'development');
  assert.ok(forgot.devUrl);
  const resetToken = new URL(forgot.devUrl!).searchParams.get('reset')!;
  assert.ok(resetToken.length >= 32);
  const storedAfterRequest = await store.readData();
  assert.equal(storedAfterRequest.authTokens.length, 1);
  assert.notEqual(storedAfterRequest.authTokens[0].tokenHash, resetToken);

  const weakResponse = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: resetToken, password: 'weak' }),
  });
  assert.equal(weakResponse.status, 400);
  const resetResponse = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: resetToken, password: 'NewStrongPassword456!' }),
  });
  assert.equal(resetResponse.status, 200);
  const oldSession = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: account.cookie } });
  assert.equal(oldSession.status, 401);
  const reuseResponse = await fetch(`${baseUrl}/api/auth/reset-password`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: resetToken, password: 'AnotherStrongPassword789!' }),
  });
  assert.equal(reuseResponse.status, 400);

  const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'recovery@example.com', password: 'NewStrongPassword456!' }),
  });
  assert.equal(loginResponse.status, 200);
  const login = (await loginResponse.json()) as { csrfToken: string };
  const loginCookie = (loginResponse.headers.get('set-cookie') || '').match(/lumora_(?:session|csrf)=[^;]+/g)?.join('; ') || '';

  const verificationResponse = await fetch(`${baseUrl}/api/auth/email/verification`, {
    method: 'POST', headers: { Cookie: loginCookie, 'x-csrf-token': login.csrfToken },
  });
  assert.equal(verificationResponse.status, 200);
  const verification = (await verificationResponse.json()) as { delivery: string; devUrl?: string };
  assert.equal(verification.delivery, 'development');
  const verificationToken = new URL(verification.devUrl!).searchParams.get('verification')!;
  const verifyResponse = await fetch(`${baseUrl}/api/auth/verify-email`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: verificationToken }),
  });
  assert.equal(verifyResponse.status, 200);
  const meResponse = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: loginCookie } });
  const me = (await meResponse.json()) as { user: { emailVerified: boolean } };
  assert.equal(me.user.emailVerified, true);
  const verifyAgain = await fetch(`${baseUrl}/api/auth/verify-email`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: verificationToken }),
  });
  assert.equal(verifyAgain.status, 400);
});

test('recovery delivery uses a configured webhook without exposing a development URL', async (t) => {
  preserveEnvironment(t);
  process.env.APP_URL = 'https://app.example.com';
  process.env.AUTH_EMAIL_WEBHOOK_URL = 'https://email.example.com/hook';
  process.env.AUTH_EMAIL_WEBHOOK_TOKEN = 'hook-test-token';
  const originalFetch = globalThis.fetch;
  const deliveries: Array<{ email: string; token: string; url: string }> = [];
  globalThis.fetch = async (input, init) => {
    if (String(input) === 'https://email.example.com/hook') {
      const body = JSON.parse(String(init?.body)) as { email: string; token: string; url: string };
      deliveries.push(body);
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return originalFetch(input, init);
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
  });
  const { baseUrl } = await setup(t);
  await register(baseUrl, 'webhook@example.com');
  const response = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'webhook@example.com' }),
  });
  assert.equal(response.status, 200);
  const data = (await response.json()) as { delivery?: string; devUrl?: string };
  assert.deepEqual(data, { ok: true });
  assert.equal(data.devUrl, undefined);
  assert.equal(deliveries.length, 1);
  assert.equal(deliveries[0].email, 'webhook@example.com');
  assert.ok(deliveries[0].token.length >= 32);
  assert.ok(deliveries[0].url.startsWith('https://app.example.com/account?reset='));
  const missingResponse = await fetch(`${baseUrl}/api/auth/forgot-password`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'missing@example.com' }),
  });
  assert.deepEqual(await missingResponse.json(), data);
});
