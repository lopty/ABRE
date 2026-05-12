import { Router } from 'express';
import { stripe, SUBSCRIPTION_PRICING, calculateProration, getStripePriceId, calculateSubscriptionEnd, getPlanLimits, calculatePlanPrice, SubscriptionPlan, BillingCycle } from '../stripe';
import { storage } from '../storage';
import { requireAuth } from '../middleware/auth';

const router = Router();

// Create payment intent for subscription
router.post('/create-payment-intent', requireAuth, async (req, res) => {
  try {
    const { plan, planId, billingCycle, organizationId, teamSize = 5 } = req.body;
    const userId = req.user.id;
    
    // Support both plan and planId parameter names
    const planName = plan || planId;

    if (!planName || !billingCycle || !organizationId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Validate plan and billing cycle
    if (!SUBSCRIPTION_PRICING[planName as keyof typeof SUBSCRIPTION_PRICING]) {
      return res.status(400).json({ error: 'Invalid subscription plan' });
    }

    // Calculate price based on plan, billing cycle, and team size
    const price = calculatePlanPrice(planName as SubscriptionPlan, billingCycle as BillingCycle, teamSize);

    if (typeof price !== 'number' || price <= 0) {
      return res.status(400).json({ error: 'Invalid billing cycle or plan not available for purchase' });
    }

    // Get or create customer
    const organization = await storage.getOrganization(organizationId);
    if (!organization) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    let customerId = organization.customerId;
    
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: organization.email,
        name: organization.name,
        metadata: {
          organizationId: organizationId,
          userId: userId
        }
      });
      customerId = customer.id;
      
      // Update organization with customer ID
      await storage.updateOrganization(organizationId, { customerId });
    }

    // Create payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(price * 100), // Convert to cents
      currency: 'usd',
      customer: customerId,
      metadata: {
        plan: planName,
        billingCycle,
        organizationId,
        userId,
        teamSize: String(teamSize)
      },
      automatic_payment_methods: {
        enabled: true,
      },
    });

    res.json({
      clientSecret: paymentIntent.client_secret,
      customerId
    });

  } catch (error) {
    console.error('Error creating payment intent:', error);
    res.status(500).json({ error: 'Failed to create payment intent' });
  }
});

// Create subscription
router.post('/create-subscription', requireAuth, async (req, res) => {
  try {
    const { plan, billingCycle, organizationId, paymentMethodId } = req.body;
    const userId = req.user.id;

    if (!plan || !billingCycle || !organizationId || !paymentMethodId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const organization = await storage.getOrganization(organizationId);
    if (!organization) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    const stripePriceId = getStripePriceId(plan, billingCycle);
    if (!stripePriceId) {
      return res.status(400).json({ error: 'Invalid plan or billing cycle' });
    }

    // Create subscription
    const subscription = await stripe.subscriptions.create({
      customer: organization.customerId!,
      items: [{ price: stripePriceId }],
      payment_behavior: 'default_incomplete',
      payment_settings: { save_default_payment_method: 'on_subscription' },
      expand: ['latest_invoice.payment_intent'],
    });

    // Update organization with subscription details
    const currentPeriodStart = new Date(subscription.current_period_start * 1000);
    const currentPeriodEnd = new Date(subscription.current_period_end * 1000);
    const planLimits = getPlanLimits(plan);

    await storage.updateOrganization(organizationId, {
      plan,
      billingCycle,
      subscriptionStatus: subscription.status,
      subscriptionId: subscription.id,
      currentPeriodStart,
      currentPeriodEnd,
      memberLimit: planLimits.memberLimit
    });

    // Log subscription history
    await storage.createSubscriptionHistory({
      organizationId,
      fromPlan: organization.plan || 'free',
      toPlan: plan,
      fromBillingCycle: organization.billingCycle || 'monthly',
      toBillingCycle: billingCycle,
      changeReason: 'upgrade',
      stripePriceId: stripePriceId,
      effectiveDate: currentPeriodStart
    });

    res.json({
      subscriptionId: subscription.id,
      clientSecret: subscription.latest_invoice?.payment_intent?.client_secret,
      status: subscription.status
    });

  } catch (error) {
    console.error('Error creating subscription:', error);
    res.status(500).json({ error: 'Failed to create subscription' });
  }
});

// Get subscription status
router.get('/status/:organizationId', requireAuth, async (req, res) => {
  try {
    const { organizationId } = req.params;
    
    const organization = await storage.getOrganization(organizationId);
    if (!organization) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    let subscriptionDetails = null;
    
    if (organization.subscriptionId) {
      try {
        const subscription = await stripe.subscriptions.retrieve(organization.subscriptionId);
        subscriptionDetails = {
          id: subscription.id,
          status: subscription.status,
          currentPeriodStart: new Date(subscription.current_period_start * 1000),
          currentPeriodEnd: new Date(subscription.current_period_end * 1000),
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
        };
      } catch (stripeError) {
        console.error('Error fetching subscription from Stripe:', stripeError);
      }
    }

    res.json({
      plan: organization.plan || 'free',
      billingCycle: organization.billingCycle || 'monthly',
      subscriptionStatus: organization.subscriptionStatus || 'active',
      memberLimit: organization.memberLimit || 5,
      currentPeriodStart: organization.currentPeriodStart,
      currentPeriodEnd: organization.currentPeriodEnd,
      cancelAtPeriodEnd: organization.cancelAtPeriodEnd || false,
      stripeSubscription: subscriptionDetails
    });

  } catch (error) {
    console.error('Error getting subscription status:', error);
    res.status(500).json({ error: 'Failed to get subscription status' });
  }
});

// Cancel subscription
router.post('/cancel', requireAuth, async (req, res) => {
  try {
    const { organizationId, immediate = false } = req.body;
    
    const organization = await storage.getOrganization(organizationId);
    if (!organization || !organization.subscriptionId) {
      return res.status(404).json({ error: 'No active subscription found' });
    }

    if (immediate) {
      // Cancel immediately
      const subscription = await stripe.subscriptions.cancel(organization.subscriptionId);
      
      await storage.updateOrganization(organizationId, {
        subscriptionStatus: 'cancelled',
        plan: 'free',
        memberLimit: 5,
        cancelAtPeriodEnd: false
      });

      // Log cancellation
      await storage.createSubscriptionHistory({
        organizationId,
        fromPlan: organization.plan || 'free',
        toPlan: 'free',
        fromBillingCycle: organization.billingCycle || 'monthly',
        toBillingCycle: 'monthly',
        changeReason: 'cancelled',
        effectiveDate: new Date()
      });

    } else {
      // Cancel at period end
      const subscription = await stripe.subscriptions.update(organization.subscriptionId, {
        cancel_at_period_end: true
      });
      
      await storage.updateOrganization(organizationId, {
        cancelAtPeriodEnd: true
      });
    }

    res.json({ success: true });

  } catch (error) {
    console.error('Error cancelling subscription:', error);
    res.status(500).json({ error: 'Failed to cancel subscription' });
  }
});

// Upgrade/downgrade subscription
router.post('/change-plan', requireAuth, async (req, res) => {
  try {
    const { organizationId, newPlan, newBillingCycle } = req.body;
    
    const organization = await storage.getOrganization(organizationId);
    if (!organization) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    if (!organization.subscriptionId) {
      return res.status(400).json({ error: 'No active subscription to modify' });
    }

    const newStripePriceId = getStripePriceId(newPlan, newBillingCycle);
    if (!newStripePriceId) {
      return res.status(400).json({ error: 'Invalid new plan or billing cycle' });
    }

    // Update subscription in Stripe
    const subscription = await stripe.subscriptions.retrieve(organization.subscriptionId);
    const updatedSubscription = await stripe.subscriptions.update(organization.subscriptionId, {
      items: [{
        id: subscription.items.data[0].id,
        price: newStripePriceId,
      }],
      proration_behavior: 'create_prorations',
    });

    const newPeriodEnd = new Date(updatedSubscription.current_period_end * 1000);
    const newPlanLimits = getPlanLimits(newPlan);

    // Update organization
    await storage.updateOrganization(organizationId, {
      plan: newPlan,
      billingCycle: newBillingCycle,
      currentPeriodEnd: newPeriodEnd,
      memberLimit: newPlanLimits.memberLimit,
      cancelAtPeriodEnd: false
    });

    // Log change
    await storage.createSubscriptionHistory({
      organizationId,
      fromPlan: organization.plan || 'free',
      toPlan: newPlan,
      fromBillingCycle: organization.billingCycle || 'monthly',
      toBillingCycle: newBillingCycle,
      changeReason: newPlan > (organization.plan || 'free') ? 'upgrade' : 'downgrade',
      stripePriceId: newStripePriceId,
      effectiveDate: new Date()
    });

    res.json({ success: true });

  } catch (error) {
    console.error('Error changing subscription plan:', error);
    res.status(500).json({ error: 'Failed to change subscription plan' });
  }
});

// Webhook for Stripe events
router.post('/webhook', async (req, res) => {
  const sig = req.headers['stripe-signature'] as string;
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    console.error('Webhook signature verification failed:', err);
    return res.status(400).send('Webhook Error');
  }

  try {
    switch (event.type) {
      case 'invoice.payment_succeeded':
        const invoice = event.data.object;
        if (invoice.subscription) {
          const subscription = await stripe.subscriptions.retrieve(invoice.subscription as string);
          const organizationId = subscription.metadata.organizationId;
          
          if (organizationId) {
            await storage.updateOrganization(organizationId, {
              subscriptionStatus: 'active',
              currentPeriodStart: new Date(subscription.current_period_start * 1000),
              currentPeriodEnd: new Date(subscription.current_period_end * 1000),
            });
          }
        }
        break;

      case 'invoice.payment_failed':
        const failedInvoice = event.data.object;
        if (failedInvoice.subscription) {
          const subscription = await stripe.subscriptions.retrieve(failedInvoice.subscription as string);
          const organizationId = subscription.metadata.organizationId;
          
          if (organizationId) {
            await storage.updateOrganization(organizationId, {
              subscriptionStatus: 'past_due'
            });
          }
        }
        break;

      case 'customer.subscription.deleted':
        const deletedSubscription = event.data.object;
        const organizationId = deletedSubscription.metadata.organizationId;
        
        if (organizationId) {
          await storage.updateOrganization(organizationId, {
            subscriptionStatus: 'cancelled',
            plan: 'free',
            memberLimit: 5,
            subscriptionId: null,
            currentPeriodStart: null,
            currentPeriodEnd: null,
            cancelAtPeriodEnd: false
          });
        }
        break;
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Error processing webhook:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

export default router;