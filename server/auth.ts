import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import argon2 from 'argon2';
import type { AccountRole, AccountUser } from '../src/lib/account';
import type { StoredSession, StoredUser } from './store';

export const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validatePassword(password: string): string | null {
  if (password.length < 12 || password.length > 128) return 'Password must be between 12 and 128 characters.';
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include lowercase, uppercase, and numeric characters.';
  }
  return null;
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65_536,
    timeCost: 3,
    parallelism: 1,
    hashLength: 32,
  });
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  try {
    return await argon2.verify(passwordHash, password);
  } catch {
    return false;
  }
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export function getUserRole(user: StoredUser): AccountRole {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return user.role === 'admin' || (adminEmail && user.email === adminEmail) ? 'admin' : 'user';
}

export function toAccountUser(user: StoredUser): AccountUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: getUserRole(user),
    emailVerified: user.emailVerified === true,
    createdAt: user.createdAt,
  };
}

export function createSession(userId: string, now = Date.now()): {
  token: string;
  csrfToken: string;
  record: StoredSession;
} {
  const token = randomBytes(32).toString('base64url');
  const csrfToken = randomBytes(32).toString('base64url');
  return {
    token,
    csrfToken,
    record: {
      id: randomUUID(),
      userId,
      tokenHash: hashToken(token),
      csrfHash: hashToken(csrfToken),
      createdAt: now,
      expiresAt: now + SESSION_DURATION_MS,
    },
  };
}

export function findValidSession(
  sessions: StoredSession[],
  token: string,
  now = Date.now()
): StoredSession | undefined {
  const tokenHash = hashToken(token);
  return sessions.find(
    (session) => session.expiresAt > now && safeEqual(session.tokenHash, tokenHash)
  );
}
