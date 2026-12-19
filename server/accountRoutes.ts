import { randomUUID } from 'node:crypto';
import express, { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import type { AccountProject, AccountProjectSummary } from '../src/lib/account';
import { validateDesignDocument } from '../src/lib/design';
import type { DesignDocument } from '../src/lib/design';
import {
  SESSION_DURATION_MS,
  createSession,
  findValidSession,
  getUserRole,
  hashPassword,
  hashToken,
  isValidEmail,
  normalizeEmail,
  safeEqual,
  toAccountUser,
  validatePassword,
  verifyPassword,
} from './auth';
import { JsonStore, StoredProject, StoredSession, StoredUser } from './store';

const SESSION_COOKIE = 'lumora_session';
const CSRF_COOKIE = 'lumora_csrf';

export interface AuthContext {
  user: StoredUser;
  session: StoredSession;
  csrfToken: string;
}

function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(value);
      } catch {
        cookies[key] = value;
      }
    }
  }
  return cookies;
}

function cookieOptions(httpOnly: boolean) {
  return {
    httpOnly,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

function setSessionCookies(res: Response, token: string, csrfToken: string) {
  res.cookie(SESSION_COOKIE, token, {
    ...cookieOptions(true),
    maxAge: SESSION_DURATION_MS,
  });
  res.cookie(CSRF_COOKIE, csrfToken, {
    ...cookieOptions(false),
    maxAge: SESSION_DURATION_MS,
  });
}

function clearSessionCookies(res: Response) {
  res.clearCookie(SESSION_COOKIE, cookieOptions(true));
  res.clearCookie(CSRF_COOKIE, cookieOptions(false));
}

export async function getAuthContextFromCookies(
  cookieHeader: string | undefined,
  store: JsonStore
): Promise<AuthContext | null> {
  const cookies = parseCookies(cookieHeader);
  const token = cookies[SESSION_COOKIE];
  const csrfToken = cookies[CSRF_COOKIE];
  if (!token || !csrfToken) return null;
  const data = await store.readData();
  const session = findValidSession(data.sessions, token);
  if (!session || !safeEqual(hashToken(csrfToken), session.csrfHash)) return null;
  const user = data.users.find((candidate) => candidate.id === session.userId);
  if (!user) return null;
  return { user, session, csrfToken };
}

async function getAuthContext(req: Request, store: JsonStore): Promise<AuthContext | null> {
  return getAuthContextFromCookies(req.headers.cookie, store);
}

export function requireAuth(store: JsonStore): RequestHandler {
  return async (req, res, next) => {
    try {
      const context = await getAuthContext(req, store);
      if (!context) {
        res.status(401).json({ error: 'Authentication is required.', code: 'AUTH_REQUIRED' });
        return;
      }
      res.locals.account = context;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireCsrf(_req: Request, res: Response, next: NextFunction) {
  const context = res.locals.account as AuthContext | undefined;
  const supplied = _req.get('x-csrf-token');
  if (!context || !supplied || !safeEqual(supplied, context.csrfToken)) {
    res.status(403).json({ error: 'A valid CSRF token is required.', code: 'CSRF_REQUIRED' });
    return;
  }
  next();
}

function asyncRoute(
  handler: (req: Request, res: Response) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch(next);
  };
}

function textValue(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function projectSummary(project: StoredProject): AccountProjectSummary {
  return {
    id: project.id,
    name: project.name,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
  };
}

function projectPayload(project: StoredProject): AccountProject {
  return { ...projectSummary(project), document: project.document };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function createAccountRouter(store: JsonStore): Router {
  const router = express.Router();
  const authAttempts = new Map<string, { count: number; resetAt: number }>();
  const authenticated = requireAuth(store);
  const csrfProtected = requireCsrf;

  const isAuthRateLimited = (key: string): boolean => {
    const now = Date.now();
    const current = authAttempts.get(key);
    if (!current || current.resetAt <= now) {
      authAttempts.set(key, { count: 1, resetAt: now + 15 * 60_000 });
      return false;
    }
    current.count += 1;
    if (authAttempts.size > 1000) authAttempts.clear();
    return current.count > 8;
  };

  router.post(
    '/auth/register',
    asyncRoute(async (req, res) => {
      const body = isRecord(req.body) ? req.body : {};
      const name = textValue(body.name, 120);
      const email = normalizeEmail(textValue(body.email, 254));
      const password = typeof body.password === 'string' ? body.password : '';
      if (!name || !isValidEmail(email)) {
        res.status(400).json({ error: 'Enter a name and a valid email address.' });
        return;
      }
      const passwordError = validatePassword(password);
      if (passwordError) {
        res.status(400).json({ error: passwordError });
        return;
      }
      const rateKey = `${req.ip || 'unknown'}:${email}`;
      if (isAuthRateLimited(rateKey)) {
        res.status(429).json({ error: 'Too many authentication attempts. Try again later.' });
        return;
      }
      const existing = await store.readData();
      if (existing.users.some((user) => user.email === email)) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const now = Date.now();
      const user: StoredUser = {
        id: randomUUID(),
        name,
        email,
        passwordHash: await hashPassword(password),
        emailVerified: false,
        role: email === process.env.ADMIN_EMAIL?.trim().toLowerCase() ? 'admin' : 'user',
        createdAt: now,
        updatedAt: now,
      };
      const session = createSession(user.id, now);
      try {
        await store.update((data) => {
          if (data.users.some((candidate) => candidate.email === email)) {
            throw new Error('EMAIL_EXISTS');
          }
          data.users.push(user);
          data.sessions.push(session.record);
        });
      } catch (error) {
        if (error instanceof Error && error.message === 'EMAIL_EXISTS') {
          res.status(409).json({ error: 'An account with this email already exists.' });
          return;
        }
        throw error;
      }
      setSessionCookies(res, session.token, session.csrfToken);
      res.status(201).json({ user: toAccountUser(user), csrfToken: session.csrfToken });
    })
  );

  router.post(
    '/auth/login',
    asyncRoute(async (req, res) => {
      const body = isRecord(req.body) ? req.body : {};
      const email = normalizeEmail(textValue(body.email, 254));
      const password = typeof body.password === 'string' ? body.password : '';
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }
      const rateKey = `${req.ip || 'unknown'}:${email}`;
      if (isAuthRateLimited(rateKey)) {
        res.status(429).json({ error: 'Too many authentication attempts. Try again later.' });
        return;
      }
      const data = await store.readData();
      const user = data.users.find((candidate) => candidate.email === email);
      const valid = user ? await verifyPassword(password, user.passwordHash) : false;
      if (!user || !valid) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      const session = createSession(user.id);
      await store.update((current) => {
        current.sessions.push(session.record);
      });
      setSessionCookies(res, session.token, session.csrfToken);
      res.json({ user: toAccountUser(user), csrfToken: session.csrfToken });
    })
  );

  router.get(
    '/auth/me',
    asyncRoute(async (req, res) => {
      const context = await getAuthContext(req, store);
      if (!context) {
        res.status(401).json({ error: 'No active session.', code: 'AUTH_REQUIRED' });
        return;
      }
      res.json({ user: toAccountUser(context.user), csrfToken: context.csrfToken });
    })
  );

  router.post('/auth/logout', authenticated, csrfProtected, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    await store.update((data) => {
      data.sessions = data.sessions.filter((session) => session.id !== context.session.id);
    });
    clearSessionCookies(res);
    res.json({ ok: true });
  }));

  router.delete('/auth/account', authenticated, csrfProtected, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    await store.update((data) => {
      data.users = data.users.filter((user) => user.id !== context.user.id);
      data.sessions = data.sessions.filter((session) => session.userId !== context.user.id);
      data.authTokens = data.authTokens.filter((token) => token.userId !== context.user.id);
      data.projects = data.projects.filter((project) => project.userId !== context.user.id);
    });
    clearSessionCookies(res);
    res.json({ ok: true });
  }));

  router.get('/admin/overview', authenticated, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    if (getUserRole(context.user) !== 'admin') {
      res.status(403).json({ error: 'Administrator access is required.', code: 'ADMIN_REQUIRED' });
      return;
    }
    const data = await store.readData();
    const now = Date.now();
    res.json({
      ok: true,
      stats: {
        users: data.users.length,
        projects: data.projects.length,
        activeSessions: data.sessions.filter((session) => session.expiresAt > now).length,
      },
      users: data.users.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        role: getUserRole(user),
        createdAt: user.createdAt,
      })),
      projects: data.projects.map((project) => ({
        id: project.id,
        name: project.name,
        userId: project.userId,
        updatedAt: project.updatedAt,
      })),
    });
  }));

  router.get('/projects', authenticated, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    const data = await store.readData();
    const projects = data.projects
      .filter((project) => project.userId === context.user.id)
      .sort((left, right) => right.updatedAt - left.updatedAt)
      .map(projectSummary);
    res.json({ ok: true, projects });
  }));

  router.post('/projects', authenticated, csrfProtected, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    const body = isRecord(req.body) ? req.body : {};
    let document: DesignDocument;
    try {
      document = validateDesignDocument(body.document);
    } catch {
      res.status(400).json({ error: 'A valid design document is required.' });
      return;
    }
    const now = Date.now();
    const project: StoredProject = {
      id: randomUUID(),
      userId: context.user.id,
      name: textValue(body.name, 120) || document.name || 'Untitled LUMORA design',
      document,
      createdAt: now,
      updatedAt: now,
    };
    await store.update((data) => {
      data.projects.push(project);
    });
    res.status(201).json(projectPayload(project));
  }));

  router.get('/projects/:id', authenticated, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    const data = await store.readData();
    const project = data.projects.find(
      (candidate) => candidate.id === req.params.id && candidate.userId === context.user.id
    );
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json(projectPayload(project));
  }));

  router.put('/projects/:id', authenticated, csrfProtected, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    const body = isRecord(req.body) ? req.body : {};
    let document: DesignDocument;
    try {
      document = validateDesignDocument(body.document);
    } catch {
      res.status(400).json({ error: 'A valid design document is required.' });
      return;
    }
    const updated = await store.update((data) => {
      const project = data.projects.find(
        (candidate) => candidate.id === req.params.id && candidate.userId === context.user.id
      );
      if (!project) return null;
      project.name = textValue(body.name, 120) || document.name || project.name;
      project.document = document;
      project.updatedAt = Date.now();
      return project;
    });
    if (!updated) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json(projectPayload(updated));
  }));

  router.delete('/projects/:id', authenticated, csrfProtected, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    const removed = await store.update((data) => {
      const before = data.projects.length;
      data.projects = data.projects.filter(
        (project) => !(project.id === req.params.id && project.userId === context.user.id)
      );
      return data.projects.length !== before;
    });
    if (!removed) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ ok: true });
  }));

  router.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    res.status(500).json({ error: 'The account service could not complete the request.' });
  });

  return router;
}
