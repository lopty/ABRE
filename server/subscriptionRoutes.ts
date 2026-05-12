import { Router } from 'express';
import { storage } from './storage';
import { emailScheduler } from './emailAutomationScheduler';
// Simple admin authentication for subscription routes
const adminAuth = (req: any, res: any, next: any) => {
  if (req.headers['x-admin-key'] !== 'replit123admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  next();
};

const router = Router();

// Get enhanced subscription status with billing details for admin
router.get('/api/admin/organizations/:id/subscription-details', adminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if user is admin
    if (req.user.role !== 'Admin' && req.user.role !== 'Super Admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const organization = await storage.getOrganizationById(id);
    if (!organization) {
      return res.status(404).json({ message: 'Organization not found' });
    }

    const memberCount = await storage.getOrganizationMemberCount(id);
    
    // Calculate days until expiry
    let daysUntilExpiry = null;
    if (organization.currentPeriodEnd) {
      const expiryDate = new Date(organization.currentPeriodEnd);
      const now = new Date();
      daysUntilExpiry = Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    }

    const subscriptionDetails = {
      id: organization.id,
      name: organization.name,
      email: organization.email,
      plan: organization.plan || 'free',
      billingCycle: organization.billingCycle || 'monthly',
      subscriptionStatus: organization.subscriptionStatus || 'active',
      currentPeriodStart: organization.currentPeriodStart,
      currentPeriodEnd: organization.currentPeriodEnd,
      cancelAtPeriodEnd: organization.cancelAtPeriodEnd || false,
      memberLimit: organization.memberLimit || 5,
      memberCount,
      daysUntilExpiry,
      stripeSubscriptionId: organization.subscriptionId,
      stripeCustomerId: organization.customerId
    };

    res.json(subscriptionDetails);
  } catch (error) {
    console.error('Error fetching subscription details:', error);
    res.status(500).json({ message: 'Failed to fetch subscription details' });
  }
});

// Update organization plan with real-time frontend sync
router.patch('/api/admin/organizations/:id/plan', adminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { plan, billingCycle } = req.body;
    
    // Check if user is admin
    if (req.user.role !== 'Admin' && req.user.role !== 'Super Admin') {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const organization = await storage.getOrganizationById(id);
    if (!organization) {
      return res.status(404).json({ message: 'Organization not found' });
    }

    // Update subscription plan
    const updates: any = { plan };
    
    if (billingCycle) {
      updates.billingCycle = billingCycle;
    }

    // Set period dates for paid plans
    if (plan !== 'free') {
      const now = new Date();
      updates.currentPeriodStart = now;
      
      // Calculate end date based on billing cycle
      const periodEnd = new Date(now);
      switch (billingCycle || 'monthly') {
        case 'yearly':
          periodEnd.setFullYear(periodEnd.getFullYear() + 1);
          break;
        case 'quarterly':
          periodEnd.setMonth(periodEnd.getMonth() + 3);
          break;
        default: // monthly
          periodEnd.setMonth(periodEnd.getMonth() + 1);
          break;
      }
      updates.currentPeriodEnd = periodEnd;
    }

    await storage.updateOrganization(id, updates);

    // Send real-time notification to all clients in this organization
    console.log(`Manual plan update: Organization ${id} changed to ${plan} by platform admin`);
    
    // Import and use real-time sync to notify all connected clients
    try {
      const realTimeSyncModule = require('./realTimeSync');
      const realTimeSync = realTimeSyncModule.realTimeSync || realTimeSyncModule.default || realTimeSyncModule;
      
      console.log('🔍 Real-time sync module loaded:', !!realTimeSync);
      console.log('🔍 notifyPlanUpdate function available:', typeof realTimeSync?.notifyPlanUpdate);
      
      if (realTimeSync && typeof realTimeSync.notifyPlanUpdate === 'function') {
        console.log(`🔄 Broadcasting plan update to WebSocket clients for organization ${id}...`);
        console.log(`📊 Active connections: ${realTimeSync.getActiveConnections()}`);
        console.log(`📊 Organization connections: ${realTimeSync.getOrganizationConnections(id)}`);
        realTimeSync.notifyPlanUpdate(id, {
          plan,
          billingCycle,
          ...updates
        });
      } else {
        console.log('⚠️ Real-time sync not available or not properly initialized');
        console.log('⚠️ Available methods:', realTimeSync ? Object.getOwnPropertyNames(realTimeSync) : 'No module');
      }
    } catch (error) {
      console.error('❌ Error broadcasting plan update:', error);
    }

    // Send admin notification about plan change
    const orgAdmin = await storage.getOrganizationAdmin(id);
    if (orgAdmin) {
      // You could send a plan change notification email here
      console.log(`Plan updated for ${organization.name}: ${plan}`);
    }

    res.json({ 
      message: 'Plan updated successfully',
      organization: { ...organization, ...updates }
    });
  } catch (error) {
    console.error('Error updating organization plan:', error);
    res.status(500).json({ message: 'Failed to update plan' });
  }
});

// Manual email triggers for admin testing
router.post('/api/admin/emails/trigger-upgrade-reminders', async (req, res) => {
  // Admin authentication
  if (req.headers['x-admin-key'] !== 'replit123admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  try {
    await emailScheduler.triggerUpgradeReminders();
    res.json({ message: 'Upgrade reminder emails triggered successfully' });
  } catch (error) {
    console.error('Error triggering upgrade reminders:', error);
    res.status(500).json({ message: 'Failed to trigger emails' });
  }
});

router.post('/api/admin/emails/trigger-expiration-warnings', async (req, res) => {
  // Admin authentication
  if (req.headers['x-admin-key'] !== 'replit123admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  try {
    await emailScheduler.triggerExpirationWarnings();
    res.json({ message: 'Expiration warning emails triggered successfully' });
  } catch (error) {
    console.error('Error triggering expiration warnings:', error);
    res.status(500).json({ message: 'Failed to trigger emails' });
  }
});

router.post('/api/admin/emails/trigger-renewal-reminders', async (req, res) => {
  // Admin authentication
  if (req.headers['x-admin-key'] !== 'replit123admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  try {
    await emailScheduler.triggerRenewalReminders();
    res.json({ message: 'Renewal reminder emails triggered successfully' });
  } catch (error) {
    console.error('Error triggering renewal reminders:', error);
    res.status(500).json({ message: 'Failed to trigger emails' });
  }
});

// Manual feature email triggers for admin testing
router.post('/api/admin/emails/trigger-feature-email/:emailIndex', async (req, res) => {
  // Admin authentication
  if (req.headers['x-admin-key'] !== 'replit123admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  try {
    const emailIndex = parseInt(req.params.emailIndex);
    const emailNames = ['Aria Assistant', 'Marketplace', 'Gamification', 'In-App Chat', 'Team Intelligence'];
    
    if (emailIndex < 0 || emailIndex >= 5) {
      return res.status(400).json({ message: 'Invalid email index. Must be 0-4.' });
    }
    
    await emailScheduler.triggerFeatureEmail(emailIndex);
    res.json({ message: `${emailNames[emailIndex]} feature email triggered successfully` });
  } catch (error) {
    console.error('Error triggering feature email:', error);
    res.status(500).json({ message: 'Failed to trigger feature email' });
  }
});

router.post('/api/admin/emails/trigger-all-feature-emails', async (req, res) => {
  // Admin authentication
  if (req.headers['x-admin-key'] !== 'replit123admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }
  try {
    await emailScheduler.triggerAllFeatureEmails();
    res.json({ message: 'All feature emails triggered successfully' });
  } catch (error) {
    console.error('Error triggering all feature emails:', error);
    res.status(500).json({ message: 'Failed to trigger feature emails' });
  }
});

// Get subscription analytics for admin dashboard
router.get('/api/admin/subscription-analytics', adminAuth, async (req, res) => {
  try {
    // Get organizations by plan
    const freeOrgs = await storage.getOrganizationsByPlan('free');
    const proOrgs = await storage.getOrganizationsByPlan('pro');
    const businessOrgs = await storage.getOrganizationsByPlan('business');
    const enterpriseOrgs = await storage.getOrganizationsByPlan('enterprise');

    // Get expiring subscriptions
    const expiringIn7Days = await storage.getOrganizationsExpiringInDays(7);
    const expiringIn30Days = await storage.getOrganizationsExpiringInDays(30);
    const expiredOrgs = await storage.getExpiredOrganizations();

    const analytics = {
      planDistribution: {
        free: freeOrgs.length,
        pro: proOrgs.length,
        business: businessOrgs.length,
        enterprise: enterpriseOrgs.length
      },
      expirationStatus: {
        expiringIn7Days: expiringIn7Days.length,
        expiringIn30Days: expiringIn30Days.length,
        expired: expiredOrgs.length
      },
      upcomingExpirations: expiringIn7Days.map(org => ({
        id: org.id,
        name: org.name,
        plan: org.plan,
        expiryDate: org.currentPeriodEnd,
        daysUntilExpiry: Math.ceil((new Date(org.currentPeriodEnd!).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
      }))
    };

    res.json(analytics);
  } catch (error) {
    console.error('Error fetching subscription analytics:', error);
    res.status(500).json({ message: 'Failed to fetch analytics' });
  }
});

export default router;