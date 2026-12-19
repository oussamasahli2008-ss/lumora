import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import express from 'express';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createAccountRouter } from './accountRoutes';
import { createBillingRouter } from './billingRoutes';
import { JsonStore } from './store';

const ENV_KEYS = ['ALLOW_MANUAL_PLAN_CHANGES', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'APP_URL'] as const;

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

test('billing routes protect subscriptions and verify Stripe webhook signatures', async (t) => {
  preserveEnvironment(t);
  process.env.ALLOW_MANUAL_PLAN_CHANGES = 'true';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_secret';
  const directory = await mkdtemp(path.join(tmpdir(), 'lumora-billing-'));
  const store = new JsonStore(path.join(directory, 'data.json'));
  const app = express();
  app.use('/api/billing/webhook', express.raw({ type: 'application/json' }));
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', createAccountRouter(store));
  app.use('/api/billing', createBillingRouter(store));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  });
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const registerResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Billing User', email: 'billing@example.com', password: 'StrongPassword123!' }),
  });
  assert.equal(registerResponse.status, 201);
  const registration = (await registerResponse.json()) as { user: { id: string }; csrfToken: string };
  const cookie = (registerResponse.headers.get('set-cookie') || '').match(/lumora_(?:session|csrf)=[^;]+/g)?.join('; ') || '';
  const authHeaders = { Cookie: cookie, 'x-csrf-token': registration.csrfToken };

  const plansResponse = await fetch(`${baseUrl}/api/billing/plans`);
  assert.equal(plansResponse.status, 200);
  const plans = (await plansResponse.json()) as { plans: unknown[]; stripeConfigured: boolean; manualAllowed: boolean };
  assert.equal(plans.plans.length, 5);
  assert.equal(plans.stripeConfigured, false);
  assert.equal(plans.manualAllowed, true);

  const anonymousResponse = await fetch(`${baseUrl}/api/billing/subscription`);
  assert.equal(anonymousResponse.status, 401);

  const missingCsrfResponse = await fetch(`${baseUrl}/api/billing/subscription`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ planId: 'pro', interval: 'month' }),
  });
  assert.equal(missingCsrfResponse.status, 403);

  const manualResponse = await fetch(`${baseUrl}/api/billing/subscription`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ planId: 'pro', interval: 'year' }),
  });
  assert.equal(manualResponse.status, 200);
  const manual = (await manualResponse.json()) as { subscription: { planId: string; interval: string } };
  assert.equal(manual.subscription.planId, 'pro');
  assert.equal(manual.subscription.interval, 'year');

  const checkoutResponse = await fetch(`${baseUrl}/api/billing/checkout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ planId: 'team', interval: 'month' }),
  });
  assert.equal(checkoutResponse.status, 503);
  assert.equal(((await checkoutResponse.json()) as { code?: string }).code, 'STRIPE_NOT_CONFIGURED');

  const event = {
    type: 'checkout.session.completed',
    data: {
      object: {
        client_reference_id: registration.user.id,
        subscription: 'sub_test_123',
        metadata: { userId: registration.user.id, planId: 'team', interval: 'month' },
      },
    },
  };
  const rawBody = JSON.stringify(event);
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET).update(`${timestamp}.${rawBody}`).digest('hex');
  const webhookResponse = await fetch(`${baseUrl}/api/billing/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'stripe-signature': `t=${timestamp},v1=${signature}` },
    body: rawBody,
  });
  assert.equal(webhookResponse.status, 200);

  const subscriptionResponse = await fetch(`${baseUrl}/api/billing/subscription`, { headers: { Cookie: cookie } });
  const subscription = (await subscriptionResponse.json()) as { subscription: { planId: string; interval: string; status: string } };
  assert.equal(subscription.subscription.planId, 'team');
  assert.equal(subscription.subscription.interval, 'month');
  assert.equal(subscription.subscription.status, 'active');

  const invalidResponse = await fetch(`${baseUrl}/api/billing/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'stripe-signature': `t=${timestamp},v1=invalid` },
    body: rawBody,
  });
  assert.equal(invalidResponse.status, 400);
});

test('billing routes create configured checkout and portal sessions with a reusable customer', async (t) => {
  preserveEnvironment(t);
  process.env.STRIPE_SECRET_KEY = 'sk_test_lumora';
  process.env.APP_URL = 'https://app.example.com';
  const originalFetch = globalThis.fetch;
  const stripeRequests: Array<{ path: string; params: URLSearchParams }> = [];
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.startsWith('https://api.stripe.com/')) {
      const params = init?.body as URLSearchParams;
      stripeRequests.push({ path: url, params });
      if (url.endsWith('/checkout/sessions')) {
        return new Response(JSON.stringify({ id: 'cs_test_123', url: 'https://checkout.stripe.com/test', customer: 'cus_test_123' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/billing_portal/sessions')) {
        return new Response(JSON.stringify({ id: 'bps_test_123', url: 'https://billing.stripe.com/test' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ id: 'cus_test_123' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return originalFetch(input, init);
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const directory = await mkdtemp(path.join(tmpdir(), 'lumora-billing-stripe-'));
  const store = new JsonStore(path.join(directory, 'data.json'));
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', createAccountRouter(store));
  app.use('/api/billing', createBillingRouter(store));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  });
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const registerResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Stripe User', email: 'stripe@example.com', password: 'StrongPassword123!' }),
  });
  const registration = (await registerResponse.json()) as { csrfToken: string };
  const cookie = (registerResponse.headers.get('set-cookie') || '').match(/lumora_(?:session|csrf)=[^;]+/g)?.join('; ') || '';
  const headers = { 'Content-Type': 'application/json', Cookie: cookie, 'x-csrf-token': registration.csrfToken };

  const checkoutResponse = await fetch(`${baseUrl}/api/billing/checkout`, {
    method: 'POST', headers, body: JSON.stringify({ planId: 'pro', interval: 'month' }),
  });
  assert.equal(checkoutResponse.status, 200);
  assert.equal(((await checkoutResponse.json()) as { url: string }).url, 'https://checkout.stripe.com/test');
  assert.equal(stripeRequests[0].params.get('customer_email'), 'stripe@example.com');
  assert.equal(stripeRequests[0].params.get('metadata[planId]'), 'pro');
  assert.equal(stripeRequests[0].params.get('line_items[0][price_data][unit_amount]'), '1200');
  assert.equal((await store.readData()).users[0].stripeCustomerId, 'cus_test_123');

  const secondCheckoutResponse = await fetch(`${baseUrl}/api/billing/checkout`, {
    method: 'POST', headers, body: JSON.stringify({ planId: 'team', interval: 'year' }),
  });
  assert.equal(secondCheckoutResponse.status, 200);
  assert.equal(stripeRequests[1].params.get('customer'), 'cus_test_123');
  assert.equal(stripeRequests[1].params.get('customer_email'), null);

  const portalResponse = await fetch(`${baseUrl}/api/billing/portal`, { method: 'POST', headers, body: '{}' });
  assert.equal(portalResponse.status, 200);
  assert.equal(((await portalResponse.json()) as { url: string }).url, 'https://billing.stripe.com/test');
  assert.equal(stripeRequests[2].path, 'https://api.stripe.com/v1/billing_portal/sessions');
  assert.equal(stripeRequests[2].params.get('customer'), 'cus_test_123');
  assert.equal(stripeRequests[2].params.get('return_url'), 'https://app.example.com/account');
});

test('billing routes disable manual activation unless explicitly enabled', async (t) => {
  preserveEnvironment(t);
  const directory = await mkdtemp(path.join(tmpdir(), 'lumora-billing-disabled-'));
  const store = new JsonStore(path.join(directory, 'data.json'));
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', createAccountRouter(store));
  app.use('/api/billing', createBillingRouter(store));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  });
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const registerResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'No Manual', email: 'no-manual@example.com', password: 'StrongPassword123!' }),
  });
  const registration = (await registerResponse.json()) as { csrfToken: string };
  const cookie = (registerResponse.headers.get('set-cookie') || '').match(/lumora_(?:session|csrf)=[^;]+/g)?.join('; ') || '';
  const response = await fetch(`${baseUrl}/api/billing/subscription`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'x-csrf-token': registration.csrfToken },
    body: JSON.stringify({ planId: 'pro', interval: 'month' }),
  });
  assert.equal(response.status, 503);
  assert.equal(((await response.json()) as { code?: string }).code, 'MANUAL_PLAN_CHANGES_DISABLED');
});
