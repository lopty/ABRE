import { storage } from './storage';
import QRCode from 'qrcode';

export interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  currency: string;
  billingCycle: 'monthly' | 'quarterly' | 'yearly';
  features: string[];
  description: string;
  popular?: boolean;
  pricingType?: 'per_user' | 'fixed' | 'contact_sales';
  minUsers?: number;
  maxUsers?: number;
}

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'free',
    name: 'Free Trial',
    price: 0,
    currency: 'USD',
    billingCycle: 'monthly',
    features: [
      'Up to 5 team members',
      'Basic CRM (manual entry only)',
      'Basic enterprise productivity management',
      'Essential analytics',
      'Standard support',
      '3-day trial of all features'
    ],
    description: 'Perfect for small teams getting started'
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 5, // Per user per month
    currency: 'USD',
    billingCycle: 'monthly',
    features: [
      'Team size: 1-24 members',
      'Advanced CRM with CSV import',
      'Per-user billing: $5/user/month',
      'Core task management',
      'Real-time collaboration',
      'Basic analytics',
      'Email support'
    ],
    description: 'Pay-per-user pricing for small to medium teams',
    popular: true,
    pricingType: 'per_user',
    maxUsers: 24
  },
  {
    id: 'business',
    name: 'Business',
    price: 249.99,
    currency: 'USD',
    billingCycle: 'monthly',
    features: [
      'Team size: up to 50 members',
      'Fixed monthly pricing',
      'Everything in Pro',
      'Advanced analytics',
      'Custom integrations',
      'API access',
      'Priority support'
    ],
    description: 'Fixed pricing for large teams (auto-upgrade at 25+ users)',
    pricingType: 'fixed',
    minUsers: 25,
    maxUsers: 50
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 0, // Contact sales
    currency: 'USD',
    billingCycle: 'monthly',
    features: [
      'Team size: unlimited members',
      'Custom pricing available',
      'Everything in Business',
      'White-label solutions',
      'Custom development',
      'SLA guarantees',
      'Dedicated support'
    ],
    description: 'Contact sales for custom enterprise solutions',
    pricingType: 'contact_sales',
    minUsers: 51
  }
];

export class PayPalService {
  private clientId: string;
  private clientSecret: string;
  private baseUrl: string;

  constructor() {
    this.clientId = process.env.PAYPAL_CLIENT_ID!;
    this.clientSecret = process.env.PAYPAL_CLIENT_SECRET!;
    this.baseUrl = process.env.NODE_ENV === 'production' 
      ? 'https://api.paypal.com' 
      : 'https://api.sandbox.paypal.com';
  }

  async getAccessToken(): Promise<string> {
    const auth = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');
    
    const response = await fetch(`${this.baseUrl}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });

    const data = await response.json();
    return data.access_token;
  }

  async createSubscription(planId: string, userId: string) {
    const accessToken = await this.getAccessToken();
    const plan = SUBSCRIPTION_PLANS.find(p => p.id === planId);
    
    if (!plan || plan.id === 'free') {
      throw new Error('Invalid subscription plan');
    }

    const subscriptionData = {
      plan_id: planId,
      start_time: new Date().toISOString(),
      subscriber: {
        email_address: process.env.PAYPAL_EMAIL,
      },
      application_context: {
        brand_name: 'Team-IT',
        locale: 'en-US',
        shipping_preference: 'NO_SHIPPING',
        user_action: 'SUBSCRIBE_NOW',
        payment_method: {
          payer_selected: 'PAYPAL',
          payee_preferred: 'IMMEDIATE_PAYMENT_REQUIRED',
        },
        return_url: `${process.env.REPLIT_DOMAINS?.split(',')[0] || 'localhost:3000'}/subscription/success`,
        cancel_url: `${process.env.REPLIT_DOMAINS?.split(',')[0] || 'localhost:3000'}/subscription/cancel`,
      },
    };

    const response = await fetch(`${this.baseUrl}/v1/billing/subscriptions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(subscriptionData),
    });

    const subscription = await response.json();
    return subscription;
  }

  async createPayment(planId: string, returnUrl: string, cancelUrl: string) {
    const accessToken = await this.getAccessToken();
    const plan = SUBSCRIPTION_PLANS.find(p => p.id === planId);
    
    if (!plan || plan.id === 'free') {
      throw new Error('Invalid subscription plan');
    }

    const paymentData = {
      intent: 'sale',
      payer: {
        payment_method: 'paypal',
      },
      transactions: [{
        amount: {
          total: plan.price.toString(),
          currency: plan.currency,
        },
        description: `Team-IT ${plan.name} Subscription`,
        item_list: {
          items: [{
            name: `Team-IT ${plan.name}`,
            sku: planId,
            price: plan.price.toString(),
            currency: plan.currency,
            quantity: 1,
          }],
        },
      }],
      redirect_urls: {
        return_url: returnUrl,
        cancel_url: cancelUrl,
      },
    };

    const response = await fetch(`${this.baseUrl}/v1/payments/payment`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(paymentData),
    });

    const payment = await response.json();
    return payment;
  }

  async executePayment(paymentId: string, payerId: string) {
    const accessToken = await this.getAccessToken();

    const response = await fetch(`${this.baseUrl}/v1/payments/payment/${paymentId}/execute`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ payer_id: payerId }),
    });

    const executedPayment = await response.json();
    return executedPayment;
  }
}

export class CryptoService {
  async createCryptoPayment(planId: string, currency: 'bitcoin' | 'usdt', userId: string, organizationId: string) {
    const plan = SUBSCRIPTION_PLANS.find(p => p.id === planId);
    if (!plan || plan.id === 'free') {
      throw new Error('Invalid subscription plan');
    }

    const walletAddress = currency === 'bitcoin' 
      ? process.env.BITCOIN_WALLET_ADDRESS!
      : process.env.USDT_WALLET_ADDRESS!;

    // Get current crypto prices (simplified - in production use real API)
    const exchangeRate = currency === 'bitcoin' ? 45000 : 1; // BTC ~$45k, USDT ~$1
    const cryptoAmount = plan.price / exchangeRate;

    // Generate QR code for payment
    const paymentString = `${currency}:${walletAddress}?amount=${cryptoAmount}&label=Team-IT ${plan.name}`;
    const qrCode = await QRCode.toDataURL(paymentString);

    // Create crypto payment record
    const transaction = await storage.createPaymentTransaction({
      subscriptionId: '', // Will be set after subscription creation
      organizationId,
      userId,
      transactionType: 'payment',
      paymentMethod: 'crypto',
      paymentProvider: 'blockchain',
      amount: plan.price.toString(),
      currency: 'USD',
      status: 'pending',
      description: `Team-IT ${plan.name} - ${currency.toUpperCase()} Payment`,
    });

    const cryptoPayment = await storage.createCryptoPayment({
      transactionId: transaction.id,
      organizationId,
      userId,
      cryptoCurrency: currency,
      walletAddress,
      expectedAmount: cryptoAmount.toString(),
      exchangeRate: exchangeRate.toString(),
      qrCode,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
    });

    return {
      transaction,
      cryptoPayment,
      walletAddress,
      expectedAmount: cryptoAmount,
      qrCode,
      currency: currency.toUpperCase(),
      planName: plan.name,
      usdAmount: plan.price,
    };
  }

  async confirmCryptoPayment(cryptoPaymentId: string, txHash: string) {
    // In production, verify the transaction on the blockchain
    // For now, we'll mark it as confirmed
    
    const cryptoPayment = await storage.getCryptoPayment(cryptoPaymentId);
    if (!cryptoPayment) {
      throw new Error('Crypto payment not found');
    }

    // Update crypto payment
    await storage.updateCryptoPayment(cryptoPaymentId, {
      txHash,
      confirmations: 1,
      confirmedAt: new Date(),
    });

    // Update transaction status
    await storage.updatePaymentTransaction(cryptoPayment.transactionId, {
      status: 'completed',
      processedAt: new Date(),
      externalTransactionId: txHash,
    });

    return cryptoPayment;
  }
}

export class SubscriptionService {
  private paypal: PayPalService;
  private crypto: CryptoService;

  constructor() {
    this.paypal = new PayPalService();
    this.crypto = new CryptoService();
  }

  async getUserSubscription(userId: string) {
    return await storage.getUserSubscription(userId);
  }

  async createSubscription(userId: string, organizationId: string, planId: string, paymentMethod: 'paypal' | 'crypto' | 'manual') {
    const plan = SUBSCRIPTION_PLANS.find(p => p.id === planId);
    if (!plan) {
      throw new Error('Invalid subscription plan');
    }

    const startDate = new Date();
    const endDate = new Date();
    if (plan.billingCycle === 'monthly') {
      endDate.setMonth(endDate.getMonth() + 1);
    } else if (plan.billingCycle === 'quarterly') {
      endDate.setMonth(endDate.getMonth() + 3);
    } else {
      endDate.setFullYear(endDate.getFullYear() + 1);
    }

    const subscription = await storage.createSubscription({
      organizationId,
      userId,
      plan: planId,
      status: paymentMethod === 'manual' ? 'pending' : 'active',
      paymentMethod,
      amount: plan.price.toString(),
      currency: plan.currency,
      billingCycle: plan.billingCycle,
      startDate,
      endDate,
      nextBillingDate: endDate,
    });

    return subscription;
  }

  async updateSubscriptionStatus(subscriptionId: string, status: string) {
    return await storage.updateSubscription(subscriptionId, { status });
  }

  async cancelSubscription(subscriptionId: string) {
    return await storage.updateSubscription(subscriptionId, {
      status: 'cancelled',
      cancelledAt: new Date(),
    });
  }

  async checkSubscriptionExpiry(userId: string) {
    const subscription = await this.getUserSubscription(userId);
    if (!subscription || subscription.plan === 'free') {
      return { isExpired: false, subscription };
    }

    const now = new Date();
    const isExpired = subscription.endDate && new Date(subscription.endDate) < now;
    
    if (isExpired && subscription.status === 'active') {
      await this.updateSubscriptionStatus(subscription.id, 'expired');
      return { isExpired: true, subscription: { ...subscription, status: 'expired' } };
    }

    return { isExpired, subscription };
  }

  hasFeatureAccess(subscription: any, feature: string): boolean {
    if (!subscription || subscription.status !== 'active') {
      return false;
    }

    if (subscription.plan === 'free') {
      const freeFeatures = ['basic_analytics', 'task_management', 'team_collaboration'];
      return freeFeatures.includes(feature);
    }

    if (subscription.plan === 'pro' || subscription.plan === 'pro-yearly') {
      return true; // Pro has access to all features
    }

    return false;
  }
}

export const subscriptionService = new SubscriptionService();