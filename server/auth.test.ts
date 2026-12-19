import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSession,
  findValidSession,
  hashPassword,
  hashToken,
  isValidEmail,
  normalizeEmail,
  safeEqual,
  validatePassword,
  verifyPassword,
} from './auth';

test('Argon2id password hashing verifies only the correct password', async () => {
  const password = 'StrongPassword123!';
  const hash = await hashPassword(password);
  assert.match(hash, /argon2id/);
  assert.notEqual(hash, password);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword('WrongPassword123!', hash), false);
});

test('password and email policies reject unsafe values', () => {
  assert.equal(validatePassword('StrongPassword123!'), null);
  assert.match(validatePassword('weak') || '', /12/);
  assert.match(validatePassword('alllowercase123') || '', /uppercase/);
  assert.equal(isValidEmail(normalizeEmail(' Person@Example.com ')), true);
  assert.equal(isValidEmail('not-an-email'), false);
});

test('sessions use hashed tokens and expire correctly', () => {
  const session = createSession('user-1', 1000);
  assert.notEqual(session.token, session.record.tokenHash);
  assert.notEqual(session.csrfToken, session.record.csrfHash);
  assert.equal(safeEqual(hashToken(session.csrfToken), session.record.csrfHash), true);
  assert.equal(findValidSession([session.record], session.token, 1001)?.id, session.record.id);
  assert.equal(findValidSession([session.record], session.token, session.record.expiresAt), undefined);
  assert.equal(findValidSession([session.record], 'wrong-token', 1001), undefined);
});
