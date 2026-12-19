import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createBlankDocument } from '../src/lib/design';
import { createAccountRouter } from './accountRoutes';
import { JsonStore } from './store';

test('account routes enforce sessions, CSRF, ownership, and project CRUD', async (t) => {
  const previousAdminEmail = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = 'person@example.com';
  t.after(() => {
    if (previousAdminEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previousAdminEmail;
  });
  const directory = await mkdtemp(path.join(tmpdir(), 'lumora-routes-'));
  const store = new JsonStore(path.join(directory, 'data.json'));
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', createAccountRouter(store));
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
    body: JSON.stringify({
      name: 'Test User',
      email: ' PERSON@Example.com ',
      password: 'StrongPassword123!',
    }),
  });
  const registerData = (await registerResponse.json()) as {
    user: { email: string };
    csrfToken: string;
  };
  assert.equal(registerResponse.status, 201);
  assert.equal(registerData.user.email, 'person@example.com');
  assert.equal('passwordHash' in registerData.user, false);
  const setCookie = registerResponse.headers.get('set-cookie') || '';
  const cookie = (setCookie.match(/lumora_(?:session|csrf)=[^;]+/g) || []).join('; ');
  assert.ok(cookie.includes('lumora_session='));
  assert.ok(cookie.includes('lumora_csrf='));
  const csrfToken = registerData.csrfToken;

  const meResponse = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookie } });
  assert.equal(meResponse.status, 200);

  const document = createBlankDocument('Route test');
  const createResponse = await fetch(`${baseUrl}/api/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ document }),
  });
  assert.equal(createResponse.status, 403);

  const projectResponse = await fetch(`${baseUrl}/api/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'x-csrf-token': csrfToken },
    body: JSON.stringify({ document }),
  });
  const project = (await projectResponse.json()) as { id: string; document: { name: string } };
  assert.equal(projectResponse.status, 201);
  assert.equal(project.document.name, 'Route test');

  const otherRegisterResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Other User',
      email: 'other@example.com',
      password: 'OtherPassword123!',
    }),
  });
  assert.equal(otherRegisterResponse.status, 201);
  const otherSetCookie = otherRegisterResponse.headers.get('set-cookie') || '';
  const otherCookie = (otherSetCookie.match(/lumora_(?:session|csrf)=[^;]+/g) || []).join('; ');
  const otherProjectResponse = await fetch(`${baseUrl}/api/projects/${project.id}`, {
    headers: { Cookie: otherCookie },
  });
  assert.equal(otherProjectResponse.status, 404);

  const adminResponse = await fetch(`${baseUrl}/api/admin/overview`, { headers: { Cookie: cookie } });
  assert.equal(adminResponse.status, 200);
  const adminData = (await adminResponse.json()) as { stats: { users: number } };
  assert.ok(adminData.stats.users >= 2);
  const forbiddenAdminResponse = await fetch(`${baseUrl}/api/admin/overview`, { headers: { Cookie: otherCookie } });
  assert.equal(forbiddenAdminResponse.status, 403);

  const listResponse = await fetch(`${baseUrl}/api/projects`, { headers: { Cookie: cookie } });
  const list = (await listResponse.json()) as { projects: unknown[] };
  assert.equal(list.projects.length, 1);

  const updateResponse = await fetch(`${baseUrl}/api/projects/${project.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'x-csrf-token': csrfToken },
    body: JSON.stringify({ name: 'Updated route test', document: { ...document, name: 'Updated route test' } }),
  });
  assert.equal(updateResponse.status, 200);

  const getResponse = await fetch(`${baseUrl}/api/projects/${project.id}`, { headers: { Cookie: cookie } });
  const loaded = (await getResponse.json()) as { name: string; document: { name: string } };
  assert.equal(loaded.name, 'Updated route test');
  assert.equal(loaded.document.name, 'Updated route test');

  const deleteResponse = await fetch(`${baseUrl}/api/projects/${project.id}`, {
    method: 'DELETE',
    headers: { Cookie: cookie, 'x-csrf-token': csrfToken },
  });
  assert.equal(deleteResponse.status, 200);

  const logoutResponse = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: cookie, 'x-csrf-token': csrfToken },
  });
  assert.equal(logoutResponse.status, 200);
  const afterLogout = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookie } });
  assert.equal(afterLogout.status, 401);
});
