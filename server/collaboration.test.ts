import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import WebSocket from 'ws';
import { createBlankDocument, DesignDocument } from '../src/lib/design';
import { createAccountRouter } from './accountRoutes';
import { createCollaborationServer } from './collaboration';
import { JsonStore } from './store';

interface Payload {
  type?: string;
  document?: DesignDocument;
  error?: string;
}

function createInbox(socket: WebSocket) {
  const messages: Payload[] = [];
  const waiters: Array<{ predicate: (payload: Payload) => boolean; resolve: (payload: Payload) => void; reject: (error: Error) => void; timer: NodeJS.Timeout }> = [];
  socket.on('message', (raw) => {
    const payload = JSON.parse(raw.toString()) as Payload;
    const index = waiters.findIndex((waiter) => waiter.predicate(payload));
    if (index >= 0) {
      const [waiter] = waiters.splice(index, 1);
      clearTimeout(waiter.timer);
      waiter.resolve(payload);
    } else {
      messages.push(payload);
    }
  });
  return {
    next(predicate: (payload: Payload) => boolean): Promise<Payload> {
      const index = messages.findIndex(predicate);
      if (index >= 0) return Promise.resolve(messages.splice(index, 1)[0]);
      return new Promise<Payload>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Timed out waiting for collaboration message.')), 3000);
        waiters.push({ predicate, resolve, reject, timer });
      });
    },
  };
}

test('collaboration rooms authenticate, broadcast, persist, and reject stale updates', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'lumora-collaboration-'));
  const store = new JsonStore(path.join(directory, 'data.json'));
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', createAccountRouter(store));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const collaboration = createCollaborationServer(server, store);
  const clients: WebSocket[] = [];
  t.after(async () => {
    for (const client of clients) client.close();
    await new Promise<void>((resolve) => collaboration.close(() => resolve()));
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  });
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const registerResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Collaborator', email: 'collab@example.com', password: 'StrongPassword123!' }),
  });
  const registration = (await registerResponse.json()) as { csrfToken: string };
  const setCookie = registerResponse.headers.get('set-cookie') || '';
  const cookie = (setCookie.match(/lumora_(?:session|csrf)=[^;]+/g) || []).join('; ');
  const document = createBlankDocument('Shared design');
  const projectResponse = await fetch(`${baseUrl}/api/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie, 'x-csrf-token': registration.csrfToken },
    body: JSON.stringify({ document }),
  });
  const project = (await projectResponse.json()) as { id: string };
  assert.equal(projectResponse.status, 201);

  const connect = async () => {
    const socket = new WebSocket(`ws://127.0.0.1:${address.port}/api/collaboration?projectId=${project.id}`, { headers: { Cookie: cookie } });
    clients.push(socket);
    const inbox = createInbox(socket);
    await inbox.next((payload) => payload.type === 'document:load');
    return { socket, inbox };
  };
  const first = await connect();
  const second = await connect();

  const updated: DesignDocument = { ...document, name: 'Live update', updatedAt: Date.now() + 1000 };
  first.socket.send(JSON.stringify({ type: 'document:update', document: updated }));
  const broadcast = await second.inbox.next((payload) => payload.type === 'document:update');
  assert.equal(broadcast.document?.name, 'Live update');
  const stored = await store.readData();
  assert.equal(stored.projects[0].document.name, 'Live update');

  first.socket.send(JSON.stringify({ type: 'document:update', document: { ...document, updatedAt: 1 } }));
  const conflict = await first.inbox.next((payload) => payload.type === 'document:conflict');
  assert.equal(conflict.document?.name, 'Live update');
});
