import { randomUUID } from 'node:crypto';
import express, { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import { getUserRole } from './auth';
import { AuthContext, requireAuth, requireCsrf } from './accountRoutes';
import { JsonStore } from './store';
import {
  HELP_ARTICLES,
  SupportTicket,
  searchHelpArticles,
  validateNewTicket,
  validateTicketMessage,
  validateTicketUpdate,
} from '../src/lib/support';

function asyncRoute(handler: (req: Request, res: Response) => Promise<void>): RequestHandler {
  return (req, res, next) => {
    void handler(req, res).catch(next);
  };
}

function isAdmin(context: AuthContext): boolean {
  return getUserRole(context.user) === 'admin';
}

function requireAdmin(_req: Request, res: Response, next: NextFunction) {
  const context = res.locals.account as AuthContext | undefined;
  if (!context || !isAdmin(context)) {
    res.status(403).json({ error: 'Administrator access is required.', code: 'ADMIN_REQUIRED' });
    return;
  }
  next();
}

function canAccessTicket(ticket: SupportTicket, context: AuthContext): boolean {
  return ticket.userId === context.user.id || isAdmin(context);
}

function ticketWithUser(storeData: Awaited<ReturnType<JsonStore['readData']>>, ticket: SupportTicket) {
  const user = storeData.users.find((candidate) => candidate.id === ticket.userId);
  return {
    ...ticket,
    user: user ? { id: user.id, name: user.name, email: user.email } : null,
  };
}

export function createSupportRouter(store: JsonStore): Router {
  const router = express.Router();
  const authenticated = requireAuth(store);
  const csrfProtected = requireCsrf;

  router.get('/articles', (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q : '';
    res.json({ articles: query ? searchHelpArticles(query) : HELP_ARTICLES });
  });

  router.get('/tickets', authenticated, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    const data = await store.readData();
    const tickets = data.supportTickets
      .filter((ticket) => ticket.userId === context.user.id)
      .sort((left, right) => right.updatedAt - left.updatedAt);
    res.json({ tickets });
  }));

  router.post('/tickets', authenticated, csrfProtected, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    const validation = validateNewTicket(req.body);
    if (!validation.value) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const now = Date.now();
    const ticket: SupportTicket = {
      id: randomUUID(),
      userId: context.user.id,
      subject: validation.value.subject,
      category: validation.value.category,
      priority: validation.value.priority,
      status: 'open',
      messages: [{
        id: randomUUID(),
        authorId: context.user.id,
        authorRole: 'user',
        body: validation.value.message,
        createdAt: now,
      }],
      createdAt: now,
      updatedAt: now,
    };
    await store.update((data) => {
      data.supportTickets.unshift(ticket);
    });
    res.status(201).json({ ticket });
  }));

  router.get('/tickets/:id', authenticated, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    const data = await store.readData();
    const ticket = data.supportTickets.find((candidate) => candidate.id === req.params.id);
    if (!ticket || !canAccessTicket(ticket, context)) {
      res.status(404).json({ error: 'Support ticket not found.' });
      return;
    }
    res.json({ ticket: ticketWithUser(data, ticket) });
  }));

  router.post('/tickets/:id/messages', authenticated, csrfProtected, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    const validation = validateTicketMessage(req.body);
    if (!validation.value) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const data = await store.readData();
    const ticket = data.supportTickets.find((candidate) => candidate.id === req.params.id);
    if (!ticket || !canAccessTicket(ticket, context)) {
      res.status(404).json({ error: 'Support ticket not found.' });
      return;
    }
    const admin = isAdmin(context);
    const message = {
      id: randomUUID(),
      authorId: context.user.id,
      authorRole: admin ? 'admin' as const : 'user' as const,
      body: validation.value,
      createdAt: Date.now(),
    };
    await store.update((current) => {
      const target = current.supportTickets.find((candidate) => candidate.id === ticket.id);
      if (!target) throw new Error('TICKET_NOT_FOUND');
      target.messages.push(message);
      target.updatedAt = message.createdAt;
      if (!admin && (target.status === 'resolved' || target.status === 'closed')) target.status = 'open';
      if (admin && target.status === 'open') target.status = 'pending';
    });
    const updated = await store.readData();
    res.json({ ticket: ticketWithUser(updated, updated.supportTickets.find((candidate) => candidate.id === ticket.id)!) });
  }));

  router.get('/admin/tickets', authenticated, requireAdmin, asyncRoute(async (_req, res) => {
    const data = await store.readData();
    const tickets = [...data.supportTickets]
      .sort((left, right) => right.updatedAt - left.updatedAt)
      .map((ticket) => ticketWithUser(data, ticket));
    res.json({ tickets });
  }));

  router.patch('/admin/tickets/:id', authenticated, csrfProtected, requireAdmin, asyncRoute(async (req, res) => {
    const validation = validateTicketUpdate(req.body);
    if (!validation.value) {
      res.status(400).json({ error: validation.error });
      return;
    }
    const data = await store.readData();
    const ticket = data.supportTickets.find((candidate) => candidate.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Support ticket not found.' });
      return;
    }
    await store.update((current) => {
      const target = current.supportTickets.find((candidate) => candidate.id === ticket.id);
      if (!target) throw new Error('TICKET_NOT_FOUND');
      if (validation.value?.status) target.status = validation.value.status;
      if (validation.value?.priority) target.priority = validation.value.priority;
      target.updatedAt = Date.now();
    });
    const updated = await store.readData();
    res.json({ ticket: ticketWithUser(updated, updated.supportTickets.find((candidate) => candidate.id === ticket.id)!) });
  }));

  router.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error instanceof Error && error.message === 'TICKET_NOT_FOUND') {
      res.status(404).json({ error: 'Support ticket not found.' });
      return;
    }
    res.status(500).json({ error: 'The support service could not complete the request.' });
  });

  return router;
}
