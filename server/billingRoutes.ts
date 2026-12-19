import { createHmac, randomUUID } from 'node:crypto';
import express, { NextFunction, Request, Response, Router } from 'express';
import { BILLING_PLANS, getBillingPlan, isBillingInterval } from '../src/lib/billing';
import type { BillingInterval } from '../src/lib/billing';
import { safeEqual } from './auth';
import { AuthContext, requireAuth, requireCsrf } from './accountRoutes';
import { getEnvSecret } from './secrets';
import { JsonStore, StoredSubscription } from './store';

function asyncRoute(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    void handler(req, res).catch(next);
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function stripeConfigured(): boolean {
  return Boolean(getEnvSecret('STRIPE_SECRET_KEY'));
}

function manualPlansAllowed(): boolean {
  return process.env.ALLOW_MANUAL_PLAN_CHANGES === 'true';
}

function appUrl(): string | null {
  const configured = getEnvSecret('APP_URL');
  if (!configured) return null;
  try {
    const url = new URL(configured);
    if (process.env.NODE_ENV === 'production' && url.protocol !== 'https:') return null;
    return configured.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

async function stripeRequest(path: string, params: URLSearchParams): Promise<Record<string, any>> {
  const key = getEnvSecret('STRIPE_SECRET_KEY');
  if (!key) throw new Error('STRIPE_NOT_CONFIGURED');
  const response = await fetch(`https://api.stripe.com/v1${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params,
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, any>;
  if (!response.ok) throw new Error('PAYMENT_PROVIDER_ERROR');
  return data;
}

function currentSubscription(store: JsonStore, userId: string): Promise<StoredSubscription | undefined> {
  return store.readData().then((data) =>
    data.subscriptions
      .filter((subscription) => subscription.userId === userId)
      .sort((left, right) => right.updatedAt - left.updatedAt)[0]
  );
}

async function saveSubscription(
  store: JsonStore,
  userId: string,
  planId: string,
  interval: BillingInterval,
  status: StoredSubscription['status'],
  currentPeriodEnd: number | null,
  stripeSubscriptionId?: string
) {
  await store.update((data) => {
    const existing = data.subscriptions.find((subscription) => subscription.userId === userId);
    if (existing) {
      existing.planId = planId;
      existing.interval = interval;
      existing.status = status;
      existing.currentPeriodEnd = currentPeriodEnd;
      existing.stripeSubscriptionId = stripeSubscriptionId;
      existing.updatedAt = Date.now();
      return;
    }
    data.subscriptions.push({
      id: randomUUID(),
      userId,
      planId,
      interval,
      status,
      currentPeriodEnd,
      stripeSubscriptionId,
      updatedAt: Date.now(),
    });
  });
}

function subscriptionPayload(subscription: StoredSubscription | undefined) {
  return subscription
    ? {
        planId: subscription.planId,
        interval: subscription.interval,
        status: subscription.status,
        currentPeriodEnd: subscription.currentPeriodEnd,
      }
    : { planId: 'free', interval: 'month', status: 'active', currentPeriodEnd: null };
}

export function createBillingRouter(store: JsonStore): Router {
  const router = express.Router();
  const authenticated = requireAuth(store);
  const csrfProtected = requireCsrf;

  router.get('/plans', (_req, res) => {
    res.json({ plans: BILLING_PLANS, stripeConfigured: stripeConfigured(), manualAllowed: manualPlansAllowed() });
  });

  router.get('/subscription', authenticated, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    res.json({ subscription: subscriptionPayload(await currentSubscription(store, context.user.id)) });
  }));

  router.post('/subscription', authenticated, csrfProtected, asyncRoute(async (req, res) => {
    if (!manualPlansAllowed()) {
      res.status(503).json({ error: 'Manual plan changes are disabled. Configure Stripe or enable the development option.', code: 'MANUAL_PLAN_CHANGES_DISABLED' });
      return;
    }
    const context = res.locals.account as AuthContext;
    const body = isRecord(req.body) ? req.body : {};
    const plan = typeof body.planId === 'string' ? getBillingPlan(body.planId) : undefined;
    if (!plan || !isBillingInterval(body.interval)) {
      res.status(400).json({ error: 'A valid plan and billing interval are required.' });
      return;
    }
    await saveSubscription(store, context.user.id, plan.id, body.interval, 'active', null);
    res.json({ subscription: subscriptionPayload(await currentSubscription(store, context.user.id)) });
  }));

  router.post('/checkout', authenticated, csrfProtected, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    const body = isRecord(req.body) ? req.body : {};
    const plan = typeof body.planId === 'string' ? getBillingPlan(body.planId) : undefined;
    if (!plan || !isBillingInterval(body.interval) || plan.id === 'free' || plan.id === 'enterprise') {
      res.status(400).json({ error: 'Choose a paid self-serve plan and a valid interval.' });
      return;
    }
    if (!stripeConfigured()) {
      res.status(503).json({ error: 'Stripe is not configured on the server. Add STRIPE_SECRET_KEY to enable checkout.', code: 'STRIPE_NOT_CONFIGURED' });
      return;
    }
    const baseUrl = appUrl();
    if (!baseUrl) {
      res.status(503).json({ error: 'APP_URL must be configured with a valid public application URL.', code: 'APP_URL_NOT_CONFIGURED' });
      return;
    }
    const interval = body.interval as BillingInterval;
    const params = new URLSearchParams({
      mode: 'subscription',
      success_url: `${baseUrl}/?billing=success`,
      cancel_url: `${baseUrl}/?billing=canceled`,
      client_reference_id: context.user.id,
      'metadata[userId]': context.user.id,
      'metadata[planId]': plan.id,
      'metadata[interval]': interval,
      'subscription_data[metadata][userId]': context.user.id,
      'subscription_data[metadata][planId]': plan.id,
      'subscription_data[metadata][interval]': interval,
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': 'usd',
      'line_items[0][price_data][unit_amount]': String(interval === 'month' ? plan.monthlyPriceCents : plan.annualPriceCents),
      'line_items[0][price_data][product_data][name]': `LUMORA ${plan.name}`,
      'line_items[0][price_data][recurring][interval]': interval,
    });
    if (context.user.stripeCustomerId) params.set('customer', context.user.stripeCustomerId);
    else params.set('customer_email', context.user.email);
    try {
      const session = await stripeRequest('/checkout/sessions', params);
      if (typeof session.url !== 'string') throw new Error('PAYMENT_PROVIDER_ERROR');
      const customerId = typeof session.customer === 'string' ? session.customer : context.user.stripeCustomerId;
      if (customerId) {
        await store.update((data) => {
          const user = data.users.find((candidate) => candidate.id === context.user.id);
          if (user) user.stripeCustomerId = customerId;
        });
      }
      res.json({ url: session.url });
    } catch {
      res.status(502).json({ error: 'The payment provider could not create a checkout session.', code: 'PAYMENT_PROVIDER_ERROR' });
    }
  }));

  router.post('/portal', authenticated, csrfProtected, asyncRoute(async (req, res) => {
    const context = res.locals.account as AuthContext;
    if (!stripeConfigured()) {
      res.status(503).json({ error: 'Stripe is not configured on the server.', code: 'STRIPE_NOT_CONFIGURED' });
      return;
    }
    const baseUrl = appUrl();
    if (!baseUrl) {
      res.status(503).json({ error: 'APP_URL must be configured.', code: 'APP_URL_NOT_CONFIGURED' });
      return;
    }
    try {
      const data = await store.readData();
      const user = data.users.find((candidate) => candidate.id === context.user.id);
      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      let customerId: string | null = user.stripeCustomerId || null;
      if (!customerId) {
        const customer = await stripeRequest('/customers', new URLSearchParams({
          email: user.email,
          name: user.name,
          'metadata[userId]': user.id,
        }));
        const createdCustomerId = typeof customer.id === 'string' ? customer.id : null;
        if (!createdCustomerId) throw new Error('PAYMENT_PROVIDER_ERROR');
        customerId = createdCustomerId;
        await store.update((current) => {
          const target = current.users.find((candidate) => candidate.id === user.id);
          if (target) target.stripeCustomerId = createdCustomerId;
        });
      }
      if (!customerId) throw new Error('PAYMENT_PROVIDER_ERROR');
      const session = await stripeRequest('/billing_portal/sessions', new URLSearchParams({
        customer: customerId,
        return_url: `${baseUrl}/account`,
      }));
      if (typeof session.url !== 'string') throw new Error('PAYMENT_PROVIDER_ERROR');
      res.json({ url: session.url });
    } catch {
      res.status(502).json({ error: 'The payment provider could not create a portal session.', code: 'PAYMENT_PROVIDER_ERROR' });
    }
  }));

  router.post('/webhook', asyncRoute(async (req, res) => {
    const secret = getEnvSecret('STRIPE_WEBHOOK_SECRET');
    if (!secret) {
      res.status(503).json({ error: 'STRIPE_WEBHOOK_SECRET is not configured.', code: 'STRIPE_NOT_CONFIGURED' });
      return;
    }
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
    const signature = String(req.headers['stripe-signature'] || '');
    const parts = signature.split(',');
    const timestamp = parts.find((part) => part.startsWith('t='))?.slice(2);
    const signatures = parts.filter((part) => part.startsWith('v1=')).map((part) => part.slice(3));
    const expected = timestamp
      ? createHmac('sha256', secret).update(`${timestamp}.${raw.toString('utf8')}`).digest('hex')
      : '';
    const timestampSeconds = Number(timestamp);
    const freshTimestamp = Number.isFinite(timestampSeconds) && Math.abs(Date.now() / 1000 - timestampSeconds) <= 300;
    if (!expected || !freshTimestamp || !signatures.some((candidate) => safeEqual(candidate, expected))) {
      res.status(400).json({ error: 'Invalid webhook signature.' });
      return;
    }

    let event: { type?: string; data?: { object?: Record<string, any> } };
    try {
      event = JSON.parse(raw.toString('utf8')) as typeof event;
    } catch {
      res.status(400).json({ error: 'Invalid webhook payload.' });
      return;
    }
    const object = event.data?.object;
    if (!object) {
      res.json({ received: true });
      return;
    }

    if (event.type === 'checkout.session.completed') {
      const userId = typeof object.metadata?.userId === 'string' ? object.metadata.userId : object.client_reference_id;
      const plan = typeof object.metadata?.planId === 'string' ? getBillingPlan(object.metadata.planId) : undefined;
      const interval = object.metadata?.interval;
      if (typeof userId === 'string' && typeof object.customer === 'string') {
        await store.update((data) => {
          const user = data.users.find((candidate) => candidate.id === userId);
          if (user) user.stripeCustomerId = object.customer;
        });
      }
      if (typeof userId === 'string' && plan && isBillingInterval(interval)) {
        await saveSubscription(store, userId, plan.id, interval, 'active', null, typeof object.subscription === 'string' ? object.subscription : undefined);
      }
    } else if (event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
      const userId = typeof object.metadata?.userId === 'string' ? object.metadata.userId : undefined;
      const data = await store.readData();
      const user = userId
        ? data.users.find((candidate) => candidate.id === userId)
        : data.users.find((candidate) => candidate.stripeCustomerId === object.customer);
      const plan = typeof object.metadata?.planId === 'string' ? getBillingPlan(object.metadata.planId) : undefined;
      const interval = object.metadata?.interval;
      if (user && plan && isBillingInterval(interval)) {
        await saveSubscription(
          store,
          user.id,
          plan.id,
          interval,
          event.type === 'customer.subscription.deleted' ? 'canceled' : object.status === 'trialing' ? 'trialing' : object.status === 'past_due' ? 'past_due' : 'active',
          typeof object.current_period_end === 'number' ? object.current_period_end * 1000 : null,
          typeof object.id === 'string' ? object.id : undefined
        );
      }
    }
    res.json({ received: true });
  }));

  router.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    res.status(500).json({ error: 'The billing service could not complete the request.' });
  });

  return router;
}
