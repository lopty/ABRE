import Stripe from 'stripe';

const STRIPE_CONFIGURED = !!process.env.STRIPE_SECRET_KEY;

export const stripe = STRIPE_CONFIGURED ? new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-12-18.acacia',
}) : null;

// Subscription pricing configuration
// Pro plan: $20/user/month (monthly), $17/user/month (annual)
export const SUBSCRIPTION_PRICING = {
  free: {
    memberLimit: 5,
    features: ['basic-analytics', 'task-management', 'team-collaboration'],
    monthlyPrice: 0,
    quarterlyPrice: 0,
    yearlyPrice: 0,
    perUserPricing: false,
  },
  pro: {
    memberLimit: 25,
    features: ['everything-in-free', 'advanced-analytics', 'priority-support', 'manager-tools'],
    // Per-user pricing: $20/user/month (monthly), $17/user/month (annual)
    monthlyPricePerUser: 20,
    quarterlyPricePerUser: 18, // ~10% discount
    yearlyPricePerUser: 17, // ~15% discount ($17/month billed annually)
    monthlyPrice: 100, // Default for 5 users (20 * 5)
    quarterlyPrice: 270, // Default for 5 users (18 * 5 * 3)
    yearlyPrice: 1020, // Default for 5 users (17 * 5 * 12)
    perUserPricing: true,
    stripePriceIds: {
      monthly: process.env.STRIPE_PRICE_ID_PRO_MONTHLY,
      quarterly: process.env.STRIPE_PRICE_ID_PRO_QUARTERLY,
      yearly: process.env.STRIPE_PRICE_ID_PRO_YEARLY,
    }
  },
  business: {
    memberLimit: 50,
    features: ['everything-in-pro', 'api-access', 'custom-integrations', 'multi-branch'],
    monthlyPrice: 249.99,
    quarterlyPrice: 249.99 * 3 * 0.9, // 3 months with 10% discount = $674.97
    yearlyPrice: 249.99 * 12 * 0.85, // 12 months with 15% discount = $2549.90
    perUserPricing: false,
    stripePriceIds: {
      monthly: process.env.STRIPE_PRICE_ID_BUSINESS_MONTHLY,
      quarterly: process.env.STRIPE_PRICE_ID_BUSINESS_QUARTERLY,
      yearly: process.env.STRIPE_PRICE_ID_BUSINESS_YEARLY,
    }
  },
  enterprise: {
    memberLimit: -1, // unlimited
    features: ['everything-in-business', 'white-label', 'dedicated-support', 'custom-development'],
    monthlyPrice: 'contact',
    quarterlyPrice: 'contact',
    yearlyPrice: 'contact',
    perUserPricing: false,
  }
};

// Helper function to calculate price based on team size for per-user plans
export function calculatePlanPrice(plan: SubscriptionPlan, billingCycle: BillingCycle, teamSize: number = 5): number {
  const planConfig = SUBSCRIPTION_PRICING[plan];
  if (!planConfig) return 0;
  
  if ('perUserPricing' in planConfig && planConfig.perUserPricing) {
    const pricePerUser = planConfig[`${billingCycle}PricePerUser` as keyof typeof planConfig] as number;
    if (typeof pricePerUser === 'number') {
      const months = billingCycle === 'monthly' ? 1 : billingCycle === 'quarterly' ? 3 : 12;
      return pricePerUser * teamSize * months;
    }
  }
  
  const fixedPrice = planConfig[`${billingCycle}Price` as keyof typeof planConfig];
  return typeof fixedPrice === 'number' ? fixedPrice : 0;
}

export type SubscriptionPlan = keyof typeof SUBSCRIPTION_PRICING;
export type BillingCycle = 'monthly' | 'quarterly' | 'yearly';

export function calculateProration(
  currentPlan: SubscriptionPlan,
  newPlan: SubscriptionPlan,
  billingCycle: BillingCycle,
  remainingDays: number,
  totalDays: number
): number {
  const currentPrice = SUBSCRIPTION_PRICING[currentPlan]?.[`${billingCycle}Price`] as number || 0;
  const newPrice = SUBSCRIPTION_PRICING[newPlan]?.[`${billingCycle}Price`] as number || 0;
  
  if (typeof currentPrice !== 'number' || typeof newPrice !== 'number') {
    return 0;
  }
  
  const dailyCurrentPrice = currentPrice / totalDays;
  const dailyNewPrice = newPrice / totalDays;
  
  return (dailyNewPrice - dailyCurrentPrice) * remainingDays;
}

export function getStripePriceId(plan: SubscriptionPlan, billingCycle: BillingCycle): string | undefined {
  const planConfig = SUBSCRIPTION_PRICING[plan];
  if (!planConfig || !('stripePriceIds' in planConfig)) {
    return undefined;
  }
  return planConfig.stripePriceIds[billingCycle];
}

export function getPlanLimits(plan: SubscriptionPlan) {
  return {
    memberLimit: SUBSCRIPTION_PRICING[plan].memberLimit,
    features: SUBSCRIPTION_PRICING[plan].features,
  };
}

export function calculateSubscriptionEnd(billingCycle: BillingCycle, startDate: Date = new Date()): Date {
  const endDate = new Date(startDate);
  
  switch (billingCycle) {
    case 'monthly':
      endDate.setMonth(endDate.getMonth() + 1);
      break;
    case 'quarterly':
      endDate.setMonth(endDate.getMonth() + 3);
      break;
    case 'yearly':
      endDate.setFullYear(endDate.getFullYear() + 1);
      break;
  }
  
  return endDate;
}

export function isSubscriptionExpired(subscription: any): boolean {
  if (!subscription.currentPeriodEnd) return false;
  return new Date() > new Date(subscription.currentPeriodEnd);
}

export function getDaysUntilExpiry(subscription: any): number {
  if (!subscription.currentPeriodEnd) return 0;
  const today = new Date();
  const expiryDate = new Date(subscription.currentPeriodEnd);
  const diffTime = expiryDate.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}