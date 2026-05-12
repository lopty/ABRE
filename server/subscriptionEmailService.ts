import { storage } from './storage';
import { sendEmail } from './mailgun';

export interface EmailSchedule {
  type: 'daily_upgrade' | 'admin_upgrade_notification' | 'expiration_warning' | 'renewal_reminder';
  recipientId: string;
  organizationId: string;
  scheduledDate: Date;
  sent: boolean;
}

export class SubscriptionEmailService {
  
  // Send daily upgrade emails to free users
  async sendDailyUpgradeReminders() {
    console.log('📧 Sending daily upgrade reminders to free users...');
    
    try {
      // Get all organizations on free plan
      const freeOrganizations = await storage.getOrganizationsByPlan('free');
      
      for (const org of freeOrganizations) {
        // Get organization owner/admin
        const orgAdmin = await storage.getOrganizationAdmin(org.id);
        if (!orgAdmin) continue;
        
        const memberCount = await storage.getOrganizationMemberCount(org.id);
        
        // Use existing sendEmail function from mailgun.ts
        await sendEmail({
          from: 'Team-IT <noreply@teamitsuite.com>',
          to: orgAdmin.email,
          subject: `Upgrade Your ${org.name} Plan - Unlock More Features!`,
          html: this.generateUpgradeReminderHTML({
            organizationName: org.name,
            currentPlan: 'Free',
            memberCount,
            upgradeUrl: `https://app.teamitsuite.com/subscription`,
            adminName: orgAdmin.name || 'Admin'
          }),
          text: `Hi ${orgAdmin.name || 'Admin'}, consider upgrading your ${org.name} plan for more features!`
        });
        
        console.log(`✅ Sent upgrade reminder to ${org.name} (${orgAdmin.email})`);
      }
    } catch (error) {
      console.error('❌ Error sending daily upgrade reminders:', error);
    }
  }

  // Send admin upgrade notifications when team reaches threshold
  async sendAdminUpgradeNotification(organizationId: string, memberCount: number) {
    console.log(`📧 Sending admin upgrade notification for org ${organizationId}, members: ${memberCount}`);
    
    try {
      const organization = await storage.getOrganization(organizationId);
      const orgAdmin = await storage.getOrganizationAdmin(organizationId);
      
      if (!organization || !orgAdmin) return;
      
      // Determine recommended plan based on member count
      let recommendedPlan = 'Pro';
      let recommendedPrice = `$${memberCount * 5}`;
      
      if (memberCount >= 25) {
        recommendedPlan = 'Business';
        recommendedPrice = '$249.99';
      }
      
      // Use existing sendEmail function from mailgun.ts
      await sendEmail({
        from: 'Team-IT <noreply@teamitsuite.com>',
        to: orgAdmin.email,
        subject: `Team Growth Alert: ${organization.name} - Upgrade Recommended`,
        html: this.generateAdminNotificationHTML({
          organizationName: organization.name,
          currentMemberCount: memberCount,
          recommendedPlan,
          recommendedPrice,
          currentPlan: organization.plan || 'Free',
          upgradeUrl: `https://app.teamitsuite.com/subscription`,
          adminName: orgAdmin.name || 'Admin'
        }),
        text: `Hi ${orgAdmin.name || 'Admin'}, your team ${organization.name} has grown to ${memberCount} members. Consider upgrading to ${recommendedPlan} plan.`
      });
      
      console.log(`✅ Sent admin upgrade notification to ${organization.name}`);
    } catch (error) {
      console.error('❌ Error sending admin upgrade notification:', error);
    }
  }

  // Send expiration warnings for subscriptions ending within 7 days
  async sendExpirationWarnings() {
    console.log('📧 Sending expiration warnings...');
    
    try {
      // Get organizations with subscriptions expiring in 7 days
      const expiringOrgs = await storage.getOrganizationsExpiringInDays(7);
      
      for (const org of expiringOrgs) {
        const orgAdmin = await storage.getOrganizationAdmin(org.id);
        if (!orgAdmin) continue;
        
        const daysUntilExpiry = Math.ceil(
          (new Date(org.currentPeriodEnd!).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
        );
        
        // Use existing sendEmail function from mailgun.ts
        await sendEmail({
          from: 'Team-IT <noreply@teamitsuite.com>',
          to: orgAdmin.email,
          subject: `⚠️ ${org.name} Subscription Expires in ${daysUntilExpiry} Days`,
          html: this.generateExpirationWarningHTML({
            organizationName: org.name,
            currentPlan: org.plan || 'Free',
            expiryDate: new Date(org.currentPeriodEnd!).toLocaleDateString(),
            daysUntilExpiry,
            renewalUrl: `https://app.teamitsuite.com/subscription`,
            adminName: orgAdmin.name || 'Admin'
          }),
          text: `Hi ${orgAdmin.name || 'Admin'}, your ${org.name} subscription expires in ${daysUntilExpiry} days. Renew now to avoid service interruption.`
        });
        
        console.log(`✅ Sent expiration warning to ${org.name} (expires in ${daysUntilExpiry} days)`);
      }
    } catch (error) {
      console.error('❌ Error sending expiration warnings:', error);
    }
  }

  // Send renewal reminders for expired subscriptions
  async sendRenewalReminders() {
    console.log('📧 Sending renewal reminders...');
    
    try {
      // Get organizations with expired subscriptions
      const expiredOrgs = await storage.getExpiredOrganizations();
      
      for (const org of expiredOrgs) {
        const orgAdmin = await storage.getOrganizationAdmin(org.id);
        if (!orgAdmin) continue;
        
        const daysSinceExpiry = Math.ceil(
          (new Date().getTime() - new Date(org.currentPeriodEnd!).getTime()) / (1000 * 60 * 60 * 24)
        );
        
        // Use existing sendEmail function from mailgun.ts
        await sendEmail({
          from: 'Team-IT <noreply@teamitsuite.com>',
          to: orgAdmin.email,
          subject: `🔄 Renew Your ${org.name} Subscription - Service Suspended`,
          html: this.generateRenewalReminderHTML({
            organizationName: org.name,
            previousPlan: org.plan || 'Pro',
            expiredDate: new Date(org.currentPeriodEnd!).toLocaleDateString(),
            daysSinceExpiry,
            renewalUrl: `https://app.teamitsuite.com/subscription`,
            adminName: orgAdmin.name || 'Admin'
          }),
          text: `Hi ${orgAdmin.name || 'Admin'}, your ${org.name} subscription expired ${daysSinceExpiry} days ago. Renew now to restore full access.`
        });
        
        console.log(`✅ Sent renewal reminder to ${org.name} (expired ${daysSinceExpiry} days ago)`);
      }
    } catch (error) {
      console.error('❌ Error sending renewal reminders:', error);
    }
  }

  // HTML template generators
  private generateUpgradeReminderHTML(data: any): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0; font-size: 28px;">Ready to Scale Up?</h1>
          <p style="color: #f0f0f0; margin: 10px 0 0 0; font-size: 16px;">Transform your team productivity today</p>
        </div>
        
        <div style="background: white; padding: 40px; border-radius: 0 0 10px 10px; border: 2px solid #e2e8f0;">
          <p style="font-size: 16px; color: #333; margin-bottom: 20px;">Hi ${data.adminName},</p>
          
          <p style="font-size: 16px; color: #666; line-height: 1.6;">
            Your team at <strong>${data.organizationName}</strong> has been making great progress with our Free plan! 
            With ${data.memberCount} team members, you're ready to unlock powerful Pro features.
          </p>
          
          <div style="background: #f8fafc; padding: 30px; border-radius: 8px; margin: 30px 0; border-left: 4px solid #667eea;">
            <h3 style="color: #333; margin: 0 0 15px 0;">🚀 Pro Plan Benefits:</h3>
            <ul style="color: #666; padding-left: 20px; line-height: 1.8;">
              <li>Pay only $5 per active user</li>
              <li>Advanced task management & analytics</li>
              <li>Real-time collaboration tools</li>
              <li>Priority email support</li>
              <li>Custom workflow automation</li>
            </ul>
            <p style="font-size: 18px; font-weight: bold; color: #667eea; margin: 20px 0 0 0;">
              Monthly cost for your team: $${data.memberCount * 5}
            </p>
          </div>
          
          <div style="text-align: center; margin: 40px 0;">
            <a href="${data.upgradeUrl}" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 15px 40px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; display: inline-block;">
              Upgrade to Pro →
            </a>
          </div>
          
          <p style="font-size: 14px; color: #999; text-align: center; margin-top: 30px;">
            Questions? Reply to this email - we're here to help!<br>
            <a href="mailto:support@teamitsuite.com" style="color: #667eea;">support@teamitsuite.com</a>
          </p>
        </div>
      </div>
    `;
  }

  private generateAdminNotificationHTML(data: any): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #4ade80 0%, #22c55e 100%); padding: 40px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0; font-size: 28px;">Team Growth Alert! 🎉</h1>
          <p style="color: #f0fdf4; margin: 10px 0 0 0; font-size: 16px;">Your team is expanding - time to upgrade!</p>
        </div>
        
        <div style="background: white; padding: 40px; border-radius: 0 0 10px 10px; border: 2px solid #e2e8f0;">
          <p style="font-size: 16px; color: #333; margin-bottom: 20px;">Hi ${data.adminName},</p>
          
          <p style="font-size: 16px; color: #666; line-height: 1.6;">
            Great news! <strong>${data.organizationName}</strong> has grown to <strong>${data.currentMemberCount} members</strong>. 
            It's time to unlock the full potential of your expanding team with our ${data.recommendedPlan} plan.
          </p>
          
          <div style="background: #f0fdf4; padding: 30px; border-radius: 8px; margin: 30px 0; border-left: 4px solid #22c55e;">
            <h3 style="color: #333; margin: 0 0 15px 0;">📈 Recommended: ${data.recommendedPlan} Plan</h3>
            <p style="font-size: 18px; font-weight: bold; color: #22c55e; margin: 0 0 15px 0;">
              ${data.recommendedPrice}/month
            </p>
            <ul style="color: #666; padding-left: 20px; line-height: 1.8;">
              <li>Supports your current ${data.currentMemberCount} members + room to grow</li>
              <li>Advanced analytics and reporting</li>
              <li>Enhanced collaboration features</li>
              <li>Priority support</li>
            </ul>
          </div>
          
          <div style="text-align: center; margin: 40px 0;">
            <a href="${data.upgradeUrl}" style="background: linear-gradient(135deg, #4ade80 0%, #22c55e 100%); color: white; padding: 15px 40px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; display: inline-block;">
              Upgrade to ${data.recommendedPlan} →
            </a>
          </div>
          
          <p style="font-size: 14px; color: #999; text-align: center; margin-top: 30px;">
            Need help choosing the right plan? Contact us!<br>
            <a href="mailto:support@teamitsuite.com" style="color: #22c55e;">support@teamitsuite.com</a>
          </p>
        </div>
      </div>
    `;
  }

  private generateExpirationWarningHTML(data: any): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); padding: 40px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0; font-size: 28px;">⚠️ Subscription Expiring</h1>
          <p style="color: #fef3c7; margin: 10px 0 0 0; font-size: 16px;">Don't lose access to your team tools</p>
        </div>
        
        <div style="background: white; padding: 40px; border-radius: 0 0 10px 10px; border: 2px solid #e2e8f0;">
          <p style="font-size: 16px; color: #333; margin-bottom: 20px;">Hi ${data.adminName},</p>
          
          <p style="font-size: 16px; color: #666; line-height: 1.6;">
            Your <strong>${data.organizationName}</strong> ${data.currentPlan} subscription expires in <strong>${data.daysUntilExpiry} days</strong> on ${data.expiryDate}.
          </p>
          
          <div style="background: #fffbeb; padding: 30px; border-radius: 8px; margin: 30px 0; border-left: 4px solid #f59e0b;">
            <h3 style="color: #333; margin: 0 0 15px 0;">🚨 What happens if you don't renew:</h3>
            <ul style="color: #666; padding-left: 20px; line-height: 1.8;">
              <li>Team access will be limited to Free plan features</li>
              <li>Advanced analytics will be disabled</li>
              <li>Priority support will be suspended</li>
              <li>Custom workflows will stop working</li>
            </ul>
          </div>
          
          <div style="text-align: center; margin: 40px 0;">
            <a href="${data.renewalUrl}" style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: white; padding: 15px 40px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; display: inline-block;">
              Renew Now →
            </a>
          </div>
          
          <p style="font-size: 14px; color: #999; text-align: center; margin-top: 30px;">
            Questions about renewal? We're here to help!<br>
            <a href="mailto:support@teamitsuite.com" style="color: #f59e0b;">support@teamitsuite.com</a>
          </p>
        </div>
      </div>
    `;
  }

  private generateRenewalReminderHTML(data: any): string {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%); padding: 40px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0; font-size: 28px;">🔄 Subscription Expired</h1>
          <p style="color: #fecaca; margin: 10px 0 0 0; font-size: 16px;">Renew now to restore full access</p>
        </div>
        
        <div style="background: white; padding: 40px; border-radius: 0 0 10px 10px; border: 2px solid #e2e8f0;">
          <p style="font-size: 16px; color: #333; margin-bottom: 20px;">Hi ${data.adminName},</p>
          
          <p style="font-size: 16px; color: #666; line-height: 1.6;">
            Your <strong>${data.organizationName}</strong> ${data.previousPlan} subscription expired ${data.daysSinceExpiry} days ago on ${data.expiredDate}. 
            Your team's access has been limited to Free plan features.
          </p>
          
          <div style="background: #fef2f2; padding: 30px; border-radius: 8px; margin: 30px 0; border-left: 4px solid #dc2626;">
            <h3 style="color: #333; margin: 0 0 15px 0;">🚫 Currently Limited Access:</h3>
            <ul style="color: #666; padding-left: 20px; line-height: 1.8;">
              <li>Advanced features are disabled</li>
              <li>Team size limited to 5 members</li>
              <li>No priority support</li>
              <li>Analytics and reporting unavailable</li>
            </ul>
          </div>
          
          <div style="text-align: center; margin: 40px 0;">
            <a href="${data.renewalUrl}" style="background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%); color: white; padding: 15px 40px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; display: inline-block;">
              Renew ${data.previousPlan} Plan →
            </a>
          </div>
          
          <p style="font-size: 14px; color: #999; text-align: center; margin-top: 30px;">
            Need assistance with renewal? Contact support!<br>
            <a href="mailto:support@teamitsuite.com" style="color: #dc2626;">support@teamitsuite.com</a>
          </p>
        </div>
      </div>
    `;
  }
}

// Singleton instance
export const subscriptionEmailService = new SubscriptionEmailService();