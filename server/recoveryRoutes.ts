import { randomBytes, randomUUID } from 'node:crypto';
import express, { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import {
  hashPassword,
  hashToken,
  isValidEmail,
  normalizeEmail,
  safeEqual,
  validatePassword,
} from './auth';
import { AuthContext, requireAuth, requireCsrf } from './accountRoutes';
import { getEnvSecret } from './secrets';
import { JsonStore, StoredAuthToken, StoredUser } from './store';
import { validateExternalUrl } from '../src/lib/security';

const RESET_TOKEN_DURATION_MS = 60 * 60 * 1000;
const VERIFICATION_TOKEN_DURATION_MS = 24 * 60 * 60 * 1000;

function asyncRoute(handler: (req: Request, res: Response) => Promise<void>): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch(next);
  };
}

function textValue(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function developmentEmailEnabled(): boolean {
  return process.env.ALLOW_DEV_AUTH_EMAIL === 'true';
}

function applicationUrl(req: Request): string | null {
  const configured = getEnvSecret('APP_URL');
  if (configured) {
    try {
      const url = new URL(configured);
      if (url.protocol === 'https:' || (process.env.NODE_ENV !== 'production' && url.protocol === 'http:')) return configured.replace(/\/+$/, '');
    } catch {
      return null;
    }
  }
  if (developmentEmailEnabled()) return `http://127.0.0.1:${process.env.PORT || 3000}`;
  return null;
}

async function deliverEmail(input: { type: 'email_verification' | 'password_reset'; email: string; token: string; url: string }): Promise<'sent' | 'development' | 'unconfigured'> {
  const webhook = getEnvSecret('AUTH_EMAIL_WEBHOOK_URL');
  if (webhook) {
    const validation = validateExternalUrl(webhook);
    if (!validation.ok || (validation.url!.protocol !== 'https:' && !developmentEmailEnabled())) throw new Error('AUTH_EMAIL_WEBHOOK_URL must be a valid public HTTPS URL.');
    const token = getEnvSecret('AUTH_EMAIL_WEBHOOK_TOKEN');
    const response = await fetch(validation.url!, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(input),
    });
    if (!response.ok) throw new Error('The email delivery provider rejected the request.');
    return 'sent';
  }
  return developmentEmailEnabled() ? 'development' : 'unconfigured';
}

async function issueToken(store: JsonStore, user: StoredUser, type: StoredAuthToken['type']): Promise<{ token: string; record: StoredAuthToken }> {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  const record: StoredAuthToken = {
    id: randomUUID(),
    userId: user.id,
    type,
    tokenHash: hashToken(token),
    createdAt: now,
    expiresAt: now + (type === 'password_reset' ? RESET_TOKEN_DURATION_MS : VERIFICATION_TOKEN_DURATION_MS),
  };
  await store.update((data) => {
    for (const existing of data.authTokens) {
      if (existing.userId === user.id && existing.type === type && !existing.usedAt) existing.usedAt = now;
    }
    data.authTokens.push(record);
  });
  return { token, record };
}

async function consumeToken(
  store: JsonStore,
  token: string,
  type: StoredAuthToken['type'],
  mutate: (user: StoredUser, data: Awaited<ReturnType<JsonStore['readData']>>) => void
): Promise<StoredUser | null> {
  const tokenHash = hashToken(token);
  let result: StoredUser | null = null;
  await store.update((data) => {
    const now = Date.now();
    const record = data.authTokens.find((candidate) =>
      candidate.type === type &&
      !candidate.usedAt &&
      candidate.expiresAt > now &&
      safeEqual(candidate.tokenHash, tokenHash)
    );
    if (!record) return;
    const user = data.users.find((candidate) => candidate.id === record.userId);
    if (!user) return;
    record.usedAt = now;
    mutate(user, data);
    result = user;
  });
  return result;
}

export function createRecoveryRouter(store: JsonStore): Router {
  const router = express.Router();
  const attempts = new Map<string, { count: number; resetAt: number }>();
  const isLimited = (key: string): boolean => {
    const now = Date.now();
    const current = attempts.get(key);
    if (!current || current.resetAt <= now) {
      attempts.set(key, { count: 1, resetAt: now + 15 * 60_000 });
      return false;
    }
    current.count += 1;
    if (attempts.size > 1000) attempts.clear();
    return current.count > 5;
  };

  router.post('/auth/forgot-password', asyncRoute(async (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const email = normalizeEmail(textValue(body.email, 254));
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (isLimited(`forgot:${req.ip || 'unknown'}:${email}`)) {
      res.status(429).json({ error: 'Too many recovery requests. Try again later.' });
      return;
    }
    const data = await store.readData();
    const user = data.users.find((candidate) => candidate.email === email);
    const development = developmentEmailEnabled();
    const genericResponse = () => res.json({ ok: true, ...(development ? { delivery: 'unconfigured' } : {}) });
    if (!user) {
      genericResponse();
      return;
    }
    const baseUrl = applicationUrl(req);
    if (!baseUrl) {
      genericResponse();
      return;
    }
    const { token } = await issueToken(store, user, 'password_reset');
    const url = `${baseUrl}/account?reset=${encodeURIComponent(token)}`;
    try {
      const delivery = await deliverEmail({ type: 'password_reset', email: user.email, token, url });
      res.json(development ? { ok: true, delivery, ...(delivery === 'development' ? { devUrl: url } : {}) } : { ok: true });
    } catch {
      if (development) res.status(502).json({ error: 'The email delivery provider could not send recovery instructions.', code: 'EMAIL_DELIVERY_FAILED' });
      else genericResponse();
    }
  }));

  router.post('/auth/reset-password', asyncRoute(async (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const token = textValue(body.token, 256);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!token) {
      res.status(400).json({ error: 'A reset token is required.' });
      return;
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      res.status(400).json({ error: passwordError });
      return;
    }
    if (isLimited(`reset:${req.ip || 'unknown'}`)) {
      res.status(429).json({ error: 'Too many password reset attempts. Try again later.' });
      return;
    }
    const passwordHash = await hashPassword(password);
    const user = await consumeToken(store, token, 'password_reset', (target, data) => {
      target.passwordHash = passwordHash;
      target.updatedAt = Date.now();
      data.sessions = data.sessions.filter((session) => session.userId !== target.id);
      for (const candidate of data.authTokens) {
        if (candidate.userId === target.id && candidate.type === 'password_reset') candidate.usedAt = Date.now();
      }
    });
    if (!user) {
      res.status(400).json({ error: 'This password reset link is invalid or has expired.' });
      return;
    }
    res.json({ ok: true });
  }));

  router.post('/auth/email/verification', requireAuth(store), requireCsrf, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    const baseUrl = applicationUrl(req);
    if (!baseUrl) {
      res.status(503).json({ error: 'APP_URL must be configured to send verification email.', code: 'APP_URL_NOT_CONFIGURED' });
      return;
    }
    const { token } = await issueToken(store, context.user, 'email_verification');
    const url = `${baseUrl}/account?verification=${encodeURIComponent(token)}`;
    try {
      const delivery = await deliverEmail({ type: 'email_verification', email: context.user.email, token, url });
      res.json({ ok: true, delivery, ...(delivery === 'development' ? { devUrl: url } : {}) });
    } catch {
      res.status(502).json({ error: 'The email delivery provider could not send verification email.', code: 'EMAIL_DELIVERY_FAILED' });
    }
  }));

  router.post('/auth/verify-email', asyncRoute(async (req, res) => {
    const body = isRecord(req.body) ? req.body : {};
    const token = textValue(body.token, 256);
    if (!token) {
      res.status(400).json({ error: 'A verification token is required.' });
      return;
    }
    const user = await consumeToken(store, token, 'email_verification', (target) => {
      target.emailVerified = true;
      target.updatedAt = Date.now();
    });
    if (!user) {
      res.status(400).json({ error: 'This email verification link is invalid or has expired.' });
      return;
    }
    res.json({ ok: true });
  }));

  router.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    res.status(500).json({ error: 'The account recovery service could not complete the request.' });
  });

  return router;
}
