import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createAccountRouter } from './accountRoutes';
import { createSupportRouter } from './supportRoutes';
import { JsonStore } from './store';

interface RegisteredAccount {
  id: string;
  cookie: string;
  csrfToken: string;
}

test('support routes isolate tickets and allow authenticated admin workflow', async (t) => {
  const previousAdminEmail = process.env.ADMIN_EMAIL;
  process.env.ADMIN_EMAIL = 'support-admin@example.com';
  t.after(() => {
    if (previousAdminEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previousAdminEmail;
  });
  const directory = await mkdtemp(path.join(tmpdir(), 'lumora-support-'));
  const store = new JsonStore(path.join(directory, 'data.json'));
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', createAccountRouter(store));
  app.use('/api/support', createSupportRouter(store));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  });
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const register = async (name: string, email: string): Promise<RegisteredAccount> => {
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password: 'StrongPassword123!' }),
    });
    assert.equal(response.status, 201);
    const data = (await response.json()) as { user: { id: string }; csrfToken: string };
    const cookie = (response.headers.get('set-cookie') || '').match(/lumora_(?:session|csrf)=[^;]+/g)?.join('; ') || '';
    return { id: data.user.id, cookie, csrfToken: data.csrfToken };
  };
  const admin = await register('Support Admin', 'support-admin@example.com');
  const customer = await register('Customer', 'customer@example.com');
  const outsider = await register('Outsider', 'outsider@example.com');

  const articlesResponse = await fetch(`${baseUrl}/api/support/articles?q=arabic`);
  assert.equal(articlesResponse.status, 200);
  const articles = (await articlesResponse.json()) as { articles: Array<{ id: string }> };
  assert.equal(articles.articles.length, 1);
  assert.equal(articles.articles[0].id, 'arabic-rtl');

  const anonymousResponse = await fetch(`${baseUrl}/api/support/tickets`);
  assert.equal(anonymousResponse.status, 401);

  const invalidResponse = await fetch(`${baseUrl}/api/support/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: customer.cookie, 'x-csrf-token': customer.csrfToken },
    body: JSON.stringify({ subject: 'x', category: 'design', priority: 'normal', message: 'short' }),
  });
  assert.equal(invalidResponse.status, 400);

  const createResponse = await fetch(`${baseUrl}/api/support/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: customer.cookie, 'x-csrf-token': customer.csrfToken },
    body: JSON.stringify({ subject: 'Cannot export Arabic PDF', category: 'design', priority: 'high', message: 'The Arabic text is not preserved in the exported file.' }),
  });
  assert.equal(createResponse.status, 201);
  const created = (await createResponse.json()) as { ticket: { id: string; status: string; messages: unknown[] } };
  assert.equal(created.ticket.status, 'open');
  assert.equal(created.ticket.messages.length, 1);
  const ticketId = created.ticket.id;

  const customerList = await fetch(`${baseUrl}/api/support/tickets`, { headers: { Cookie: customer.cookie } });
  const customerData = (await customerList.json()) as { tickets: Array<{ id: string }> };
  assert.equal(customerData.tickets.length, 1);
  const adminOwnList = await fetch(`${baseUrl}/api/support/tickets`, { headers: { Cookie: admin.cookie } });
  assert.equal(((await adminOwnList.json()) as { tickets: unknown[] }).tickets.length, 0);
  const outsiderTicket = await fetch(`${baseUrl}/api/support/tickets/${ticketId}`, { headers: { Cookie: outsider.cookie } });
  assert.equal(outsiderTicket.status, 404);

  const replyResponse = await fetch(`${baseUrl}/api/support/tickets/${ticketId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: customer.cookie, 'x-csrf-token': customer.csrfToken },
    body: JSON.stringify({ message: 'I can provide a screenshot if needed.' }),
  });
  assert.equal(replyResponse.status, 200);
  assert.equal(((await replyResponse.json()) as { ticket: { messages: unknown[] } }).ticket.messages.length, 2);

  const forbiddenAdminList = await fetch(`${baseUrl}/api/support/admin/tickets`, { headers: { Cookie: customer.cookie } });
  assert.equal(forbiddenAdminList.status, 403);
  const adminListResponse = await fetch(`${baseUrl}/api/support/admin/tickets`, { headers: { Cookie: admin.cookie } });
  assert.equal(adminListResponse.status, 200);
  const adminList = (await adminListResponse.json()) as { tickets: Array<{ id: string; user: { email: string } }> };
  assert.equal(adminList.tickets.length, 1);
  assert.equal(adminList.tickets[0].user.email, 'customer@example.com');

  const updateResponse = await fetch(`${baseUrl}/api/support/admin/tickets/${ticketId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie, 'x-csrf-token': admin.csrfToken },
    body: JSON.stringify({ status: 'resolved', priority: 'normal' }),
  });
  assert.equal(updateResponse.status, 200);
  const updated = (await updateResponse.json()) as { ticket: { status: string; priority: string } };
  assert.equal(updated.ticket.status, 'resolved');
  assert.equal(updated.ticket.priority, 'normal');

  const reopenResponse = await fetch(`${baseUrl}/api/support/tickets/${ticketId}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: customer.cookie, 'x-csrf-token': customer.csrfToken },
    body: JSON.stringify({ message: 'The issue is still present.' }),
  });
  assert.equal(reopenResponse.status, 200);
  assert.equal(((await reopenResponse.json()) as { ticket: { status: string } }).ticket.status, 'open');

  const invalidUpdate = await fetch(`${baseUrl}/api/support/admin/tickets/${ticketId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: admin.cookie, 'x-csrf-token': admin.csrfToken },
    body: JSON.stringify({ status: 'not-a-status' }),
  });
  assert.equal(invalidUpdate.status, 400);
});
