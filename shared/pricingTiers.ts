// Monday.com-style Tiered Pricing System
export interface PricingTier {
  id: string;
  name: string;
  minUsers: number;
  maxUsers: number | null;
  pricingType: 'per_user' | 'fixed';
  basePrice: number; // Monthly base price
  perUserPrice?: number; // For per-user tiers
  features: string[];
  isPopular?: boolean;
}

export interface BillingCycle {
  id: string;
  name: string;
  months: number;
  discountPercent: number;
  savings: string;
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: 'per_user_tier',
    name: 'Flexible Team',
    minUsers: 1,
    maxUsers: 24,
    pricingType: 'per_user',
    basePrice: 0,
    perUserPrice: 20, // $20/user/month (monthly), $17/user/month (yearly)
    features: [
      'All core features',
      'Real-time collaboration',
      'Task management',
      'Basic analytics',
      'Email support'
    ],
    isPopular: true
  },
  {
    id: 'business_tier',
    name: 'Business Plan',
    minUsers: 25,
    maxUsers: 50,
    pricingType: 'fixed',
    basePrice: 249.99,
    features: [
      'Everything in Flexible Team',
      'Up to 50 team members',
      'Advanced analytics',
      'Priority support',
      'Custom integrations',
      'Advanced security'
    ]
  },
  {
    id: 'enterprise_tier',
    name: 'Enterprise',
    minUsers: 51,
    maxUsers: null,
    pricingType: 'fixed',
    basePrice: 0, // Contact sales
    features: [
      'Everything in Business',
      'Unlimited team members',
      'White-label options',
      'Dedicated account manager',
      'Custom SLA',
      'On-premise deployment'
    ]
  }
];

export const BILLING_CYCLES: BillingCycle[] = [
  {
    id: 'monthly',
    name: 'Monthly',
    months: 1,
    discountPercent: 0,
    savings: ''
  },
  {
    id: 'quarterly',
    name: 'Quarterly',
    months: 3,
    discountPercent: 10,
    savings: 'Save 10%'
  },
  {
    id: 'yearly',
    name: 'Yearly',
    months: 12,
    discountPercent: 15, // $17/user/month (15% off $20)
    savings: 'Save 15%'
  }
];

// Calculate pricing for a given team size and billing cycle
export function calculatePricing(teamSize: number, billingCycle: BillingCycle) {
  const tier = getPricingTier(teamSize);
  
  if (!tier) {
    return { error: 'Invalid team size' };
  }

  let monthlyPrice: number;
  
  if (tier.pricingType === 'per_user') {
    monthlyPrice = teamSize * (tier.perUserPrice || 0);
  } else {
    monthlyPrice = tier.basePrice;
  }

  const discountMultiplier = (100 - billingCycle.discountPercent) / 100;
  const totalPrice = monthlyPrice * billingCycle.months * discountMultiplier;
  const savings = monthlyPrice * billingCycle.months - totalPrice;

  return {
    tier,
    billingCycle,
    monthlyPrice,
    totalPrice,
    savings,
    pricePerUser: tier.pricingType === 'per_user' ? tier.perUserPrice : monthlyPrice / teamSize
  };
}

// Get the appropriate pricing tier for a team size
export function getPricingTier(teamSize: number): PricingTier | null {
  return PRICING_TIERS.find(tier => {
    if (tier.maxUsers === null) {
      return teamSize >= tier.minUsers;
    }
    return teamSize >= tier.minUsers && teamSize <= tier.maxUsers;
  }) || null;
}

// Check if adding users would trigger an upgrade
export function checkUpgradeRequired(currentUsers: number, newUsers: number): {
  upgradeRequired: boolean;
  currentTier: PricingTier | null;
  newTier: PricingTier | null;
  additionalCost?: number;
} {
  const currentTier = getPricingTier(currentUsers);
  const newTier = getPricingTier(newUsers);
  
  const upgradeRequired = currentTier?.id !== newTier?.id;
  
  let additionalCost = 0;
  if (upgradeRequired && currentTier && newTier) {
    const currentMonthlyPrice = currentTier.pricingType === 'per_user' 
      ? currentUsers * (currentTier.perUserPrice || 0)
      : currentTier.basePrice;
    
    const newMonthlyPrice = newTier.pricingType === 'per_user'
      ? newUsers * (newTier.perUserPrice || 0)
      : newTier.basePrice;
    
    additionalCost = newMonthlyPrice - currentMonthlyPrice;
  }
  
  return {
    upgradeRequired,
    currentTier,
    newTier,
    additionalCost
  };
}

// Calculate proration for mid-cycle changes
export function calculateProration(
  oldPrice: number,
  newPrice: number,
  daysRemainingInCycle: number,
  totalDaysInCycle: number = 30
): number {
  const priceDifference = newPrice - oldPrice;
  const prorationFactor = daysRemainingInCycle / totalDaysInCycle;
  return priceDifference * prorationFactor;
}

// Trial configuration
export const TRIAL_CONFIG = {
  days: 3,
  description: '3-day free trial',
  features: [
    'Full access to all features',
    'No credit card required',
    'Cancel anytime during trial',
    'Automatic conversion after trial'
  ]
};