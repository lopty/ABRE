import Stripe from 'stripe';
import { calculatePricing, checkUpgradeRequired, calculateProration, BILLING_CYCLES } from '../shared/pricingTiers';

const STRIPE_CONFIGURED = !!process.env.STRIPE_SECRET_KEY;

const stripe = STRIPE_CONFIGURED ? new Stripe(process.env.STRIPE_SECRET_KEY!) : null;

// Stripe Price IDs for different tiers and billing cycles
export const STRIPE_PRICE_IDS = {
  per_user: {
    monthly: process.env.STRIPE_PER_USER_MONTHLY_PRICE_ID,
    quarterly: process.env.STRIPE_PER_USER_QUARTERLY_PRICE_ID,
    yearly: process.env.STRIPE_PER_USER_YEARLY_PRICE_ID,
  },
  business: {
    monthly: process.env.STRIPE_BUSINESS_MONTHLY_PRICE_ID,
    quarterly: process.env.STRIPE_BUSINESS_QUARTERLY_PRICE_ID,
    yearly: process.env.STRIPE_BUSINESS_YEARLY_PRICE_ID,
  }
};

interface CreateSubscriptionParams {
  userId: string;
  email: string;
  name: string;
  organizationId: string;
  teamSize: number;
  billingCycle: 'monthly' | 'quarterly' | 'yearly';
  trialDays?: number;
}

interface UpgradeSubscriptionParams {
  stripeSubscriptionId: string;
  currentTeamSize: number;
  newTeamSize: number;
  billingCycle: 'monthly' | 'quarterly' | 'yearly';
}

export class StripeService {
  
  // Create customer or retrieve existing one
  async createOrGetCustomer(userId: string, email: string, name: string): Promise<Stripe.Customer> {
    // Try to find existing customer by metadata
    const existingCustomers = await stripe.customers.search({
      query: `metadata['userId']:'${userId}'`,
    });

    if (existingCustomers.data.length > 0) {
      return existingCustomers.data[0];
    }

    // Create new customer
    return await stripe.customers.create({
      email,
      name,
      metadata: {
        userId,
      },
    });
  }

  // Create subscription with Monday.com-style pricing
  async createSubscription(params: CreateSubscriptionParams): Promise<{
    subscriptionId: string;
    clientSecret: string;
    pricingTier: string;
    monthlyPrice: number;
  }> {
    const { userId, email, name, organizationId, teamSize, billingCycle, trialDays = 3 } = params;
    
    // Calculate pricing
    const billingCycleConfig = BILLING_CYCLES.find(c => c.id === billingCycle);
    if (!billingCycleConfig) {
      throw new Error('Invalid billing cycle');
    }
    
    const pricing = calculatePricing(teamSize, billingCycleConfig);
    if (pricing.error || !pricing.tier) {
      throw new Error(pricing.error || 'Failed to calculate pricing');
    }

    // Get customer
    const customer = await this.createOrGetCustomer(userId, email, name);

    // Determine price ID and quantity
    let priceId: string | undefined;
    let quantity = 1;

    if (pricing.tier.id === 'per_user_tier') {
      priceId = STRIPE_PRICE_IDS.per_user[billingCycle];
      quantity = teamSize;
    } else if (pricing.tier.id === 'business_tier') {
      priceId = STRIPE_PRICE_IDS.business[billingCycle];
      quantity = 1;
    }

    if (!priceId) {
      throw new Error(`No Stripe price ID configured for ${pricing.tier.id} ${billingCycle}`);
    }

    // Create subscription
    const subscription = await stripe.subscriptions.create({
      customer: customer.id,
      items: [{
        price: priceId,
        quantity,
      }],
      payment_behavior: 'default_incomplete',
      expand: ['latest_invoice.payment_intent'],
      trial_period_days: trialDays,
      metadata: {
        organizationId,
        userId,
        pricingTier: pricing.tier.id,
        teamSize: teamSize.toString(),
        billingCycle,
      },
    });

    return {
      subscriptionId: subscription.id,
      clientSecret: subscription.latest_invoice?.payment_intent?.client_secret || '',
      pricingTier: pricing.tier.id,
      monthlyPrice: pricing.monthlyPrice,
    };
  }

  // Handle automatic upgrade when adding 25th user
  async upgradeSubscription(params: UpgradeSubscriptionParams): Promise<{
    newSubscriptionId: string;
    additionalCost: number;
    prorationAmount: number;
  }> {
    const { stripeSubscriptionId, currentTeamSize, newTeamSize, billingCycle } = params;

    // Check if upgrade is required
    const upgradeInfo = checkUpgradeRequired(currentTeamSize, newTeamSize);
    if (!upgradeInfo.upgradeRequired || !upgradeInfo.newTier) {
      throw new Error('No upgrade required');
    }

    // Get current subscription
    const currentSubscription = await stripe.subscriptions.retrieve(stripeSubscriptionId);
    
    // Calculate current billing cycle remaining days
    const now = Math.floor(Date.now() / 1000);
    const currentPeriodEnd = currentSubscription.current_period_end;
    const totalDaysInCycle = billingCycle === 'monthly' ? 30 : billingCycle === 'quarterly' ? 90 : 365;
    const daysRemaining = Math.ceil((currentPeriodEnd - now) / (24 * 60 * 60));

    // Get new tier pricing
    const billingCycleConfig = BILLING_CYCLES.find(c => c.id === billingCycle);
    if (!billingCycleConfig) {
      throw new Error('Invalid billing cycle');
    }

    const newPricing = calculatePricing(newTeamSize, billingCycleConfig);
    const currentPricing = calculatePricing(currentTeamSize, billingCycleConfig);

    if (!newPricing.tier || !currentPricing.tier) {
      throw new Error('Failed to calculate pricing for upgrade');
    }

    // Calculate proration
    const prorationAmount = calculateProration(
      currentPricing.monthlyPrice,
      newPricing.monthlyPrice,
      daysRemaining,
      totalDaysInCycle
    );

    // Get new price ID
    const newPriceId = upgradeInfo.newTier.id === 'business_tier' 
      ? STRIPE_PRICE_IDS.business[billingCycle]
      : undefined;

    if (!newPriceId) {
      throw new Error(`No Stripe price ID for new tier: ${upgradeInfo.newTier.id}`);
    }

    // Update subscription to new tier
    const updatedSubscription = await stripe.subscriptions.update(
      stripeSubscriptionId,
      {
        items: [{
          id: currentSubscription.items.data[0].id,
          price: newPriceId,
          quantity: 1, // Business tier is fixed price
        }],
        proration_behavior: 'always_invoice', // Immediate billing
        metadata: {
          ...currentSubscription.metadata,
          pricingTier: upgradeInfo.newTier.id,
          teamSize: newTeamSize.toString(),
          upgradedAt: new Date().toISOString(),
        },
      }
    );

    return {
      newSubscriptionId: updatedSubscription.id,
      additionalCost: upgradeInfo.additionalCost || 0,
      prorationAmount,
    };
  }

  // Update user count for per-user subscriptions (1-24 users)
  async updateUserCount(stripeSubscriptionId: string, newUserCount: number): Promise<{
    success: boolean;
    prorationAmount: number;
  }> {
    // Get current subscription
    const subscription = await stripe.subscriptions.retrieve(stripeSubscriptionId);
    
    // Verify it's a per-user subscription
    if (subscription.metadata.pricingTier !== 'per_user_tier') {
      throw new Error('This operation is only for per-user subscriptions');
    }

    // Check if this would trigger an upgrade
    const currentTeamSize = parseInt(subscription.metadata.teamSize || '0');
    if (newUserCount >= 25) {
      throw new Error('Adding 25+ users requires upgrade to Business tier. Use upgradeSubscription instead.');
    }

    // Calculate proration for upcoming invoice
    const upcomingInvoice = await stripe.invoices.upcoming({
      customer: subscription.customer as string,
      subscription: stripeSubscriptionId,
      subscription_items: [{
        id: subscription.items.data[0].id,
        quantity: newUserCount,
      }],
    });

    const prorationAmount = upcomingInvoice.lines.data
      .filter(line => line.proration)
      .reduce((sum, line) => sum + line.amount, 0) / 100;

    // Update subscription quantity
    await stripe.subscriptions.update(stripeSubscriptionId, {
      items: [{
        id: subscription.items.data[0].id,
        quantity: newUserCount,
      }],
      proration_behavior: 'always_invoice',
      metadata: {
        ...subscription.metadata,
        teamSize: newUserCount.toString(),
      },
    });

    return {
      success: true,
      prorationAmount,
    };
  }

  // Preview pricing changes before applying
  async previewPricingChange(
    stripeSubscriptionId: string, 
    newTeamSize: number
  ): Promise<{
    currentPrice: number;
    newPrice: number;
    prorationAmount: number;
    upgradeRequired: boolean;
    newTier?: string;
  }> {
    const subscription = await stripe.subscriptions.retrieve(stripeSubscriptionId);
    const currentTeamSize = parseInt(subscription.metadata.teamSize || '0');
    const billingCycle = subscription.metadata.billingCycle as 'monthly' | 'quarterly' | 'yearly';

    // Check upgrade requirements
    const upgradeInfo = checkUpgradeRequired(currentTeamSize, newTeamSize);
    
    // Calculate current and new pricing
    const billingCycleConfig = BILLING_CYCLES.find(c => c.id === billingCycle);
    if (!billingCycleConfig) {
      throw new Error('Invalid billing cycle');
    }

    const currentPricing = calculatePricing(currentTeamSize, billingCycleConfig);
    const newPricing = calculatePricing(newTeamSize, billingCycleConfig);

    if (!currentPricing.tier || !newPricing.tier) {
      throw new Error('Failed to calculate pricing');
    }

    // If upgrade required, show business tier pricing
    let priceId: string | undefined;
    let quantity = newTeamSize;

    if (upgradeInfo.upgradeRequired && upgradeInfo.newTier) {
      priceId = STRIPE_PRICE_IDS.business[billingCycle];
      quantity = 1;
    } else {
      priceId = STRIPE_PRICE_IDS.per_user[billingCycle];
    }

    if (!priceId) {
      throw new Error('Unable to determine price ID for preview');
    }

    // Preview upcoming invoice
    const upcomingInvoice = await stripe.invoices.upcoming({
      customer: subscription.customer as string,
      subscription: stripeSubscriptionId,
      subscription_items: [{
        id: subscription.items.data[0].id,
        price: priceId,
        quantity,
      }],
    });

    const prorationAmount = upcomingInvoice.lines.data
      .filter(line => line.proration)
      .reduce((sum, line) => sum + line.amount, 0) / 100;

    return {
      currentPrice: currentPricing.monthlyPrice,
      newPrice: newPricing.monthlyPrice,
      prorationAmount,
      upgradeRequired: upgradeInfo.upgradeRequired,
      newTier: upgradeInfo.newTier?.name,
    };
  }
}