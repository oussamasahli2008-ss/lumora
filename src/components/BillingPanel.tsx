import { useEffect, useState } from 'react';
import { Check, CreditCard, ExternalLink, Loader2, Settings2 } from 'lucide-react';
import {
  BILLING_PLANS,
  BillingInterval,
  BillingPlan,
  getBillingPlan,
} from '../lib/billing';
import type { AccountUser } from '../lib/account';

interface BillingPanelProps {
  user: AccountUser;
  csrfToken: string;
}

interface SubscriptionState {
  planId: string;
  interval: BillingInterval;
  status: string;
  currentPeriodEnd: number | null;
}

interface BillingConfiguration {
  stripeConfigured: boolean;
  manualAllowed: boolean;
}

export function BillingPanel({ user, csrfToken }: BillingPanelProps) {
  const [plans, setPlans] = useState<BillingPlan[]>(BILLING_PLANS);
  const [subscription, setSubscription] = useState<SubscriptionState>({
    planId: 'free',
    interval: 'month',
    status: 'active',
    currentPeriodEnd: null,
  });
  const [configuration, setConfiguration] = useState<BillingConfiguration>({
    stripeConfigured: false,
    manualAllowed: false,
  });
  const [interval, setInterval] = useState<BillingInterval>('month');
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    void Promise.all([
      fetch('/api/billing/plans').then(async (response) => {
        const data = (await response.json()) as {
          plans?: BillingPlan[];
          stripeConfigured?: boolean;
          manualAllowed?: boolean;
          error?: string;
        };
        if (!response.ok) throw new Error(data.error || 'Could not load plans.');
        return data;
      }),
      fetch('/api/billing/subscription').then(async (response) => {
        const data = (await response.json()) as { subscription?: SubscriptionState; error?: string };
        if (!response.ok) throw new Error(data.error || 'Could not load the subscription.');
        return data;
      }),
    ]).then(([planData, subscriptionData]) => {
      if (!active) return;
      if (planData.plans) setPlans(planData.plans);
      setConfiguration({
        stripeConfigured: Boolean(planData.stripeConfigured),
        manualAllowed: Boolean(planData.manualAllowed),
      });
      if (subscriptionData.subscription) setSubscription(subscriptionData.subscription);
    }).catch((caught) => {
      if (active) setError(caught instanceof Error ? caught.message : 'Could not load billing.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [user.id, csrfToken]);

  const send = async (path: string, body?: Record<string, unknown>) => {
    const response = await fetch(path, {
      method: body ? 'POST' : 'GET',
      headers: body
        ? { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken }
        : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!response.ok) throw new Error(data.error || 'The billing request failed.');
    return data;
  };

  const choosePlan = async (plan: BillingPlan) => {
    setActing(true);
    setError('');
    setMessage('');
    try {
      if (configuration.manualAllowed) {
        const data = (await send('/api/billing/subscription', { planId: plan.id, interval })) as {
          subscription?: SubscriptionState;
        };
        if (data.subscription) setSubscription(data.subscription);
        setMessage(`${plan.name} plan activated manually.`);
        return;
      }
      if (plan.id === 'free' || plan.id === 'enterprise') {
        setError(plan.id === 'enterprise' ? 'Enterprise requires a custom agreement.' : 'Manual plan changes are disabled.');
        return;
      }
      if (!configuration.stripeConfigured) {
        setError('Stripe is not configured on the server. Add STRIPE_SECRET_KEY to enable checkout.');
        return;
      }
      const data = await send('/api/billing/checkout', { planId: plan.id, interval });
      if (!data.url) throw new Error('The payment provider did not return a checkout URL.');
      window.location.assign(data.url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The billing request failed.');
    } finally {
      setActing(false);
    }
  };

  const openPortal = async () => {
    setActing(true);
    setError('');
    setMessage('');
    try {
      const data = await send('/api/billing/portal', {});
      if (!data.url) throw new Error('The payment provider did not return a portal URL.');
      window.location.assign(data.url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not open billing portal.');
    } finally {
      setActing(false);
    }
  };

  const currentPlan = getBillingPlan(subscription.planId);

  return (
    <section className="space-y-5 rounded-xl border border-line bg-surface p-6 surface-shadow" aria-label="Subscription and billing">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold text-ink">Subscription and billing</h2>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
            Choose a plan for {user.email}. Payment details are handled by Stripe; LUMORA never stores card numbers.
          </p>
        </div>
        {configuration.stripeConfigured && (
          <button type="button" onClick={openPortal} disabled={acting} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line px-3 text-[12px] text-ink-secondary hover:bg-hover disabled:opacity-50">
            <ExternalLink className="h-3.5 w-3.5" /> Manage billing
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg bg-subtle p-3">
        <span className="text-[12px] text-ink-muted">Current plan</span>
        <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-medium text-accent">
          {currentPlan?.name || subscription.planId} · {subscription.status}
        </span>
        {subscription.currentPeriodEnd && (
          <span className="text-[11px] text-ink-muted">Renews {new Date(subscription.currentPeriodEnd).toLocaleDateString()}</span>
        )}
        <div className="ms-auto flex rounded-md bg-surface p-0.5 surface-shadow">
          {(['month', 'year'] as const).map((option) => (
            <button key={option} type="button" onClick={() => setInterval(option)} className={`h-7 rounded px-2.5 text-[11px] ${interval === option ? 'bg-accent-soft text-accent' : 'text-ink-muted'}`}>
              {option === 'month' ? 'Monthly' : 'Yearly'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-6 text-[12px] text-ink-muted"><Loader2 className="h-4 w-4 animate-spin" /> Loading billing configuration…</div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => {
            const active = subscription.planId === plan.id;
            const price = interval === 'month' ? plan.monthlyPriceCents : plan.annualPriceCents;
            const custom = plan.id === 'enterprise';
            const unavailable = !configuration.manualAllowed && (plan.id === 'free' || !configuration.stripeConfigured);
            return (
              <div key={plan.id} className={`flex flex-col rounded-lg border p-4 ${active ? 'border-accent bg-accent-soft/40' : 'border-line bg-canvas'}`}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[13px] font-semibold text-ink">{plan.name}</h3>
                  {active && <span className="text-[10px] font-medium uppercase text-accent">Current</span>}
                </div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-ink-muted">{plan.description}</p>
                <p className="mt-3 font-display text-[20px] font-semibold text-ink">
                  {custom ? 'Custom' : price === 0 ? 'Free' : `$${(price / 100).toFixed(2)}`}
                  {!custom && price > 0 && <span className="text-[11px] font-normal text-ink-muted"> / {interval === 'month' ? 'mo' : 'yr'}</span>}
                </p>
                <ul className="mt-3 flex-1 space-y-1.5">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-secondary">
                      <Check className="mt-0.5 h-3 w-3 shrink-0 text-accent" /> {feature}
                    </li>
                  ))}
                </ul>
                {!custom && (
                  <button type="button" onClick={() => void choosePlan(plan)} disabled={acting || active || unavailable} className="mt-4 inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-accent px-3 text-[11.5px] font-medium text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50">
                    {acting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : configuration.manualAllowed ? <Settings2 className="h-3.5 w-3.5" /> : <CreditCard className="h-3.5 w-3.5" />}
                    {active ? 'Active plan' : configuration.manualAllowed ? 'Activate manually' : plan.id === 'free' ? 'Free plan' : 'Continue to checkout'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!configuration.stripeConfigured && !configuration.manualAllowed && !loading && (
        <p className="rounded-md bg-subtle p-3 text-[11.5px] leading-relaxed text-ink-muted">
          Checkout is unavailable until the server configures Stripe. The local workspace and Free plan remain available.
        </p>
      )}
      {configuration.manualAllowed && (
        <p className="rounded-md bg-subtle p-3 text-[11.5px] leading-relaxed text-ink-muted">
          Manual plan activation is enabled for development. It does not create a payment or a Stripe subscription.
        </p>
      )}
      {error && <p className="rounded-md bg-status-err-soft p-3 text-[12px] text-status-err">{error}</p>}
      {message && <p className="rounded-md bg-status-ok-soft p-3 text-[12px] text-status-ok">{message}</p>}
    </section>
  );
}
