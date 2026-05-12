// Dual Pricing Model Configuration
export interface PricingOption {
  id: string;
  type: 'per_user' | 'fixed_plan';
  name: string;
  description: string;
  price: number;
  maxUsers?: number;
  features: string[];
  recommended?: boolean;
  savings?: string;
}

export const PRICING_OPTIONS: PricingOption[] = [
  // Per-User Pricing (Small Teams)
  {
    id: 'per_user',
    type: 'per_user',
    name: 'Pay Per User',
    description: 'Perfect for small teams that want flexibility',
    price: 5, // $5 per user per month
    features: [
      'All core features included',
      'Pay only for active users',
      'Add/remove users anytime',
      'Automatic proration',
      'No minimum commitment'
    ],
    recommended: true
  },
  
  // Fixed Plans (Larger Teams)
  {
    id: 'pro_plan',
    type: 'fixed_plan',
    name: 'Pro Plan',
    description: 'Best value for growing teams',
    price: 149.99,
    maxUsers: 25,
    features: [
      'Up to 25 team members',
      'All premium features',
      'Advanced analytics',
      'Priority support',
      'Team collaboration tools'
    ],
    savings: 'Save $25/month vs per-user pricing'
  },
  
  {
    id: 'business_plan',
    type: 'fixed_plan',
    name: 'Business Plan', 
    description: 'For larger organizations',
    price: 249.99,
    maxUsers: 50,
    features: [
      'Up to 50 team members',
      'Everything in Pro',
      'Advanced security',
      'Custom integrations',
      'Dedicated account manager'
    ],
    savings: 'Save $100/month vs per-user pricing'
  }
];

// Helper function to determine best pricing option
export function getBestPricingOption(teamSize: number): PricingOption {
  // Calculate costs for each option
  const perUserCost = teamSize * 5; // $5 per user
  
  if (teamSize <= 10) {
    return PRICING_OPTIONS[0]; // Always per-user for small teams
  }
  
  if (teamSize <= 25) {
    const proPlanCost = 149.99;
    return perUserCost < proPlanCost ? PRICING_OPTIONS[0] : PRICING_OPTIONS[1];
  }
  
  if (teamSize <= 50) {
    const businessPlanCost = 249.99;
    return perUserCost < businessPlanCost ? PRICING_OPTIONS[0] : PRICING_OPTIONS[2];
  }
  
  // For teams larger than 50, show enterprise contact
  return PRICING_OPTIONS[0]; // Default to per-user for large teams
}

// Calculate monthly cost for different scenarios
export function calculateMonthlyCost(teamSize: number, selectedOption: PricingOption): number {
  if (selectedOption.type === 'per_user') {
    return teamSize * selectedOption.price;
  }
  return selectedOption.price;
}

// Stripe Price IDs (to be set after creating products in Stripe)
export const STRIPE_PRICE_IDS = {
  per_user: process.env.VITE_STRIPE_PER_USER_PRICE_ID,
  pro_plan: process.env.VITE_STRIPE_PRO_PLAN_PRICE_ID,
  business_plan: process.env.VITE_STRIPE_BUSINESS_PLAN_PRICE_ID
};