export type BillingInterval = 'month' | 'year';
export type BillingPlanId = 'free' | 'pro' | 'team' | 'business' | 'enterprise';

export interface BillingPlan {
  id: BillingPlanId;
  name: string;
  description: string;
  monthlyPriceCents: number;
  annualPriceCents: number;
  features: string[];
}

export const BILLING_PLANS: BillingPlan[] = [
  {
    id: 'free',
    name: 'Free',
    description: 'Start creating with the core workspace.',
    monthlyPriceCents: 0,
    annualPriceCents: 0,
    features: ['Core design editor', 'Local projects', 'Community templates'],
  },
  {
    id: 'pro',
    name: 'Pro',
    description: 'For independent creators and premium workflows.',
    monthlyPriceCents: 1200,
    annualPriceCents: 11500,
    features: ['Advanced design tools', 'Premium templates', 'Expanded AI allowances'],
  },
  {
    id: 'team',
    name: 'Team',
    description: 'For collaborative creative teams.',
    monthlyPriceCents: 2400,
    annualPriceCents: 23000,
    features: ['Shared workspaces', 'Brand kits', 'Team permissions'],
  },
  {
    id: 'business',
    name: 'Business',
    description: 'For organizations running creative operations.',
    monthlyPriceCents: 4900,
    annualPriceCents: 47000,
    features: ['Automation', 'Advanced permissions', 'Usage analytics'],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    description: 'Custom agreements and dedicated infrastructure.',
    monthlyPriceCents: 0,
    annualPriceCents: 0,
    features: ['Custom agreement', 'Advanced security', 'Dedicated support'],
  },
];

export function getBillingPlan(id: string): BillingPlan | undefined {
  return BILLING_PLANS.find((plan) => plan.id === id);
}

export function isBillingInterval(value: unknown): value is BillingInterval {
  return value === 'month' || value === 'year';
}
