import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createBlankDocument } from '../src/lib/design';
import { JsonStore } from './store';

test('JSON store persists updates atomically and recovers from missing files', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'lumora-store-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, 'nested', 'data.json');
  const store = new JsonStore(filePath);

  assert.deepEqual(await store.readData(), { users: [], sessions: [], authTokens: [], projects: [], subscriptions: [], supportTickets: [] });
  await store.update((data) => {
    data.users.push({
      id: 'user-1',
      name: 'Test User',
      email: 'test@example.com',
      passwordHash: 'test-only-hash',
      createdAt: 1,
      updatedAt: 1,
    });
  });
  await Promise.all([
    store.update((data) => {
      data.projects.push({
        id: 'project-1',
        userId: 'user-1',
        name: 'Project',
        document: createBlankDocument('Project'),
        createdAt: 1,
        updatedAt: 1,
      });
    }),
    store.update((data) => {
      data.sessions.push({
        id: 'session-1',
        userId: 'user-1',
        tokenHash: 'token-hash',
        csrfHash: 'csrf-hash',
        createdAt: 1,
        expiresAt: 2,
      });
    }),
  ]);

  const data = await store.readData();
  assert.equal(data.users.length, 1);
  assert.equal(data.projects.length, 1);
  assert.equal(data.sessions.length, 1);
  const raw = JSON.parse(await readFile(filePath, 'utf8')) as { users: unknown[] };
  assert.equal(raw.users.length, 1);
});
