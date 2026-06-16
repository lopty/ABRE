import { SubscriptionEmailService } from './subscriptionEmailService';
import { dailyEmailService } from './dailyEmailService';
import { CRMEmailService } from './crmEmailService';
import { featureEmailService } from './featureEmailService';
import { aria360Service } from './aria360Service';
import { runAriaAutoReplyCheck } from './ariaAutoReplyService';
import { db } from './db';
import { organizations, ariaReminders, users, crmEmailCampaigns } from '@shared/schema';
import { eq, lte, and, inArray } from 'drizzle-orm';
import * as cron from 'node-cron';
import { telegramBot } from './telegramBot';
import { sendEmail } from './mailgun';
import { notificationEvents, NOTIFICATION_EVENTS } from './notificationEvents';
import { shouldSendEmail, shouldSendTelegram } from './notificationPreferencesService';

// Email automation scheduler using existing Mailgun integration
export class EmailAutomationScheduler {
  private emailService: SubscriptionEmailService;

  constructor() {
    this.emailService = new SubscriptionEmailService();
  }

  // Start automated email scheduling
  startScheduler() {
    console.log('🚀 Starting email automation scheduler...');

    // Feature Email 1: Aria Assistant - DISABLED (promotional email)
    // cron.schedule('0 9 * * *', async () => {
    //   console.log('🤖 Sending Aria Assistant feature email...');
    //   await featureEmailService.sendFeatureEmail(0);
    // });

    // Feature Email 2: Marketplace - DISABLED (promotional email)
    // cron.schedule('15 9 * * *', async () => {
    //   console.log('🛒 Sending Marketplace feature email...');
    //   await featureEmailService.sendFeatureEmail(1);
    // });

    // Feature Email 3: Gamification - DISABLED (promotional email)
    // cron.schedule('30 9 * * *', async () => {
    //   console.log('🎮 Sending Gamification feature email...');
    //   await featureEmailService.sendFeatureEmail(2);
    // });

    // Feature Email 4: In-App Chat - DISABLED (promotional email)
    // cron.schedule('45 9 * * *', async () => {
    //   console.log('💬 Sending In-App Chat feature email...');
    //   await featureEmailService.sendFeatureEmail(3);
    // });

    // Feature Email 5: Team Intelligence - 10:00 AM
    cron.schedule('0 10 * * *', async () => {
      console.log('📊 Sending Team Intelligence feature email...');
      await featureEmailService.sendFeatureEmail(4);
    });

    // Weekly expiration warnings on Mondays at 10:15 AM
    cron.schedule('15 10 * * 1', async () => {
      console.log('⚠️ Running weekly expiration warnings...');
      await this.emailService.sendExpirationWarnings();
    });

    // Monthly renewal reminders on 1st of each month at 11:00 AM
    cron.schedule('0 11 1 * *', async () => {
      console.log('🔄 Running monthly renewal reminders...');
      await this.emailService.sendRenewalReminders();
    });

    // Daily task reminders and role-based emails at 12:00 PM
    cron.schedule('0 12 * * *', async () => {
      console.log('📧 Running daily task reminders and role-based emails...');
      await dailyEmailService.sendDailyEmails();
    });

    // CRM follow-up reminders every 2 hours during business hours (9 AM - 5 PM)
    cron.schedule('0 9,11,13,15,17 * * 1-5', async () => {
      console.log('🎯 Checking CRM follow-up reminders...');
      await CRMEmailService.checkAndSendFollowUpReminders();
    });

    // CRM scheduled reach out reminders every hour
    cron.schedule('0 * * * *', async () => {
      console.log('📞 Checking scheduled CRM reach outs...');
      await CRMEmailService.checkScheduledReachOuts();
    });

    // ARIA Proactive Intelligence Scan - every 3 hours (not 30 min to avoid spam)
    // Detects burnout risks, overdue tasks, cold leads, inactive users
    cron.schedule('0 */3 * * *', async () => {
      console.log('🤖 ARIA: Running proactive intelligence scan...');
      await this.runAriaProactiveScan();
    });

    // ARIA Reminders - check every minute for due reminders
    cron.schedule('* * * * *', async () => {
      await this.processReminders();
      await this.processCrmEmailCampaigns();
    });

    // ARIA Auto-Reply - check every 5 minutes for unanswered emails outside business hours
    cron.schedule('*/5 * * * *', async () => {
      try {
        await runAriaAutoReplyCheck();
      } catch (error) {
        console.error('[AriaAutoReply] Scheduler error:', error);
      }
    });

    console.log('✅ Email automation scheduler started successfully');
  }

  // Process due reminders and send notifications
  private async processReminders() {
    try {
      const now = new Date();
      
      // Find all pending reminders that are due
      const dueReminders = await db.select({
        id: ariaReminders.id,
        userId: ariaReminders.userId,
        message: ariaReminders.message,
        remindAt: ariaReminders.remindAt,
        deliveryChannels: ariaReminders.deliveryChannels,
        isRecurring: ariaReminders.isRecurring,
        recurrencePattern: ariaReminders.recurrencePattern,
      })
      .from(ariaReminders)
      .where(and(
        eq(ariaReminders.status, 'pending'),
        lte(ariaReminders.remindAt, now)
      ));

      if (dueReminders.length === 0) return;

      console.log(`⏰ Processing ${dueReminders.length} due reminder(s)...`);

      for (const reminder of dueReminders) {
        try {
          // Get user info for notification
          const [user] = await db.select({ name: users.name, email: users.email })
            .from(users)
            .where(eq(users.id, reminder.userId))
            .limit(1);

          if (!user) continue;

          const channels = (reminder.deliveryChannels as string[]) || ['in_app', 'telegram'];
          
          // Check user's notification preferences
          const userWantsTelegram = await shouldSendTelegram(reminder.userId);
          const userWantsEmail = await shouldSendEmail(reminder.userId);

          // Send in-app notification (always)
          if (channels.includes('in_app')) {
            notificationEvents.emit(NOTIFICATION_EVENTS.SEND_IN_APP_NOTIFICATION, {
              userId: reminder.userId,
              title: 'ARIA Reminder',
              body: reminder.message,
              type: 'reminder',
            });
          }

          // Send Telegram notification (if user prefers and channel enabled)
          if (channels.includes('telegram') && userWantsTelegram) {
            await telegramBot.sendToUser(reminder.userId, `⏰ Reminder: ${reminder.message}`);
          }

          // Send email notification (if user prefers and channel enabled)
          if (channels.includes('email') && userWantsEmail && user.email) {
            await sendEmail({
              to: user.email,
              subject: '⏰ ARIA Reminder',
              html: `<h2>Reminder from ARIA</h2><p>${reminder.message}</p><p style="color: #666; font-size: 12px;">This reminder was set by you via ARIA.</p>`
            });
          }

          // Handle recurring reminders
          if (reminder.isRecurring && reminder.recurrencePattern) {
            const nextRemindAt = new Date(reminder.remindAt);
            switch (reminder.recurrencePattern) {
              case 'daily': nextRemindAt.setDate(nextRemindAt.getDate() + 1); break;
              case 'weekly': nextRemindAt.setDate(nextRemindAt.getDate() + 7); break;
              case 'monthly': nextRemindAt.setMonth(nextRemindAt.getMonth() + 1); break;
            }
            await db.update(ariaReminders)
              .set({ remindAt: nextRemindAt, status: 'pending' })
              .where(eq(ariaReminders.id, reminder.id));
          } else {
            // Mark as sent for non-recurring reminders
            await db.update(ariaReminders)
              .set({ status: 'sent' })
              .where(eq(ariaReminders.id, reminder.id));
          }

          console.log(`   ✓ Sent reminder to ${user.name}: "${reminder.message.slice(0, 50)}..."`);
        } catch (err) {
          console.error(`   ✗ Failed to send reminder ${reminder.id}:`, err);
        }
      }
    } catch (error) {
      console.error('Reminder processing error:', error);
    }
  }

  // Process rate-throttled CRM email campaigns every minute
  private async processCrmEmailCampaigns() {
    try {
      const now = new Date();
      const pending = await db.select().from(crmEmailCampaigns)
        .where(and(
          inArray(crmEmailCampaigns.status, ['pending', 'in_progress']),
          lte(crmEmailCampaigns.nextSendAt, now)
        ));

      if (pending.length === 0) return;

      const { createBusinessEmailService } = await import('./businessEmailService');

      for (const campaign of pending) {
        try {
          const recipients = (campaign.recipients as { email: string; name?: string }[]) || [];
          const attachmentsRaw = campaign.attachments as { filename: string; data: string; contentType: string }[] | null;

          // How many to send this tick
          const ratePerHour = campaign.ratePerHour || 1;
          const batchSize = Math.max(1, Math.round(ratePerHour / 60));
          const remaining = recipients.slice(campaign.sentCount);
          const batch = remaining.slice(0, batchSize);

          if (batch.length === 0) {
            await db.update(crmEmailCampaigns)
              .set({ status: 'completed', updatedAt: now })
              .where(eq(crmEmailCampaigns.id, campaign.id));
            continue;
          }

          // Get sender's email service
          if (!campaign.userId) continue;
          const emailService = await createBusinessEmailService(campaign.organizationId, campaign.userId);
          if (!emailService) continue;

          const emailAttachments = attachmentsRaw && attachmentsRaw.length > 0
            ? attachmentsRaw.map(att => ({
                filename: att.filename,
                data: Buffer.from(att.data, 'base64'),
                contentType: att.contentType,
              }))
            : undefined;

          let batchSent = 0;
          let batchFailed = 0;
          for (const recipient of batch) {
            if (!recipient.email) {
              // Skip recipients with no email — count as processed so we never stall
              batchFailed++;
              continue;
            }
            try {
              const result = await emailService.sendEmail({
                to: recipient.email,
                subject: campaign.subject,
                html: campaign.bodyHtml,
                text: campaign.bodyHtml.replace(/<[^>]*>/g, ''),
                attachments: emailAttachments,
                campaignType: (campaign as any).campaignType || 'general',
                campaignName: (campaign as any).campaignName || undefined,
              });
              if (result.success) batchSent++;
              else batchFailed++;
            } catch (err) {
              batchFailed++;
              const errMsg = err instanceof Error ? err.message.split('\n')[0] : String(err);
              console.error(`[CrmCampaign] Skipping ${recipient.email} (delivery failed): ${errMsg}`);
            }
          }

          // Always advance by the full batch size — failed/rejected emails are skipped, never retried
          const newSentCount = campaign.sentCount + batch.length;
          const isComplete = newSentCount >= campaign.totalCount;
          const intervalMs = (batchSize / ratePerHour) * 3600000;
          const nextSendAt = new Date(now.getTime() + intervalMs);

          await db.update(crmEmailCampaigns)
            .set({
              sentCount: newSentCount,
              status: isComplete ? 'completed' : 'in_progress',
              nextSendAt: isComplete ? now : nextSendAt,
              updatedAt: now,
            })
            .where(eq(crmEmailCampaigns.id, campaign.id));

          console.log(`[CrmCampaign] ${campaign.id}: sent ${batchSent}, skipped ${batchFailed} (total processed ${newSentCount}/${campaign.totalCount}) ${isComplete ? '✅ COMPLETE' : `⏳ next at ${nextSendAt.toISOString()}`}`);
        } catch (err) {
          console.error(`[CrmCampaign] Error processing campaign ${campaign.id}:`, err);
        }
      }
    } catch (error) {
      // Silent — don't crash the reminder loop
    }
  }

  // ARIA proactive scan for all active organizations (now includes autonomous manager actions)
  private async runAriaProactiveScan() {
    try {
      const allOrgs = await db.select({ id: organizations.id })
        .from(organizations);
      
      let totalAlerts = 0;
      let totalEmails = 0;
      let totalTaskReassignments = 0;
      let totalSurveysLaunched = 0;
      let totalLeadRedistributions = 0;

      for (const org of allOrgs) {
        try {
          // Run the enhanced autonomous manager scan instead of basic proactive scan
          const result = await aria360Service.runAutonomousManagerScan(org.id);
          totalAlerts += result.alerts.length;
          totalEmails += result.emailsSent;
          totalTaskReassignments += result.autonomousActions.taskReassignments;
          totalSurveysLaunched += result.autonomousActions.surveysLaunched;
          totalLeadRedistributions += result.autonomousActions.leadRedistributions;
        } catch (error) {
          console.error(`ARIA scan failed for org ${org.id}:`, error);
        }
      }

      console.log(`🤖 ARIA Autonomous Manager Scan Complete:`);
      console.log(`   - ${totalAlerts} alerts generated`);
      console.log(`   - ${totalEmails} emails sent`);
      console.log(`   - ${totalTaskReassignments} task reassignment proposals`);
      console.log(`   - ${totalSurveysLaunched} morale surveys launched`);
      console.log(`   - ${totalLeadRedistributions} lead redistribution proposals`);
      console.log(`   - Across ${allOrgs.length} organizations`);
    } catch (error) {
      console.error('ARIA proactive scan error:', error);
    }
  }

  // Manual trigger for ARIA autonomous manager scan (for testing)
  async triggerAriaAutonomousScan(organizationId?: string) {
    console.log('🔧 Manually triggering ARIA autonomous manager scan...');
    if (organizationId) {
      return await aria360Service.runAutonomousManagerScan(organizationId);
    } else {
      await this.runAriaProactiveScan();
      return { success: true, message: 'Scan triggered for all organizations' };
    }
  }

  // Manual trigger methods for admin testing
  async triggerUpgradeReminders() {
    console.log('🔧 Manually triggering upgrade reminders...');
    await this.emailService.sendDailyUpgradeReminders();
  }

  async triggerExpirationWarnings() {
    console.log('🔧 Manually triggering expiration warnings...');
    await this.emailService.sendExpirationWarnings();
  }

  async triggerRenewalReminders() {
    console.log('🔧 Manually triggering renewal reminders...');
    await this.emailService.sendRenewalReminders();
  }

  // Send admin notification when team reaches upgrade threshold
  async sendTeamUpgradeNotification(organizationId: string, memberCount: number) {
    console.log(`🎯 Sending team upgrade notification for org ${organizationId}`);
    await this.emailService.sendAdminUpgradeNotification(organizationId, memberCount);
  }

  // Manual trigger CRM automation for testing
  async triggerCRMFollowUpReminders() {
    console.log('🔧 Manually triggering CRM follow-up reminders...');
    await CRMEmailService.checkAndSendFollowUpReminders();
  }

  async triggerCRMScheduledReachOuts() {
    console.log('🔧 Manually triggering CRM scheduled reach outs...');
    await CRMEmailService.checkScheduledReachOuts();
  }

  // Manual trigger methods for feature emails
  async triggerFeatureEmail(emailIndex: number) {
    const emailNames = ['Aria Assistant', 'Marketplace', 'Gamification', 'In-App Chat', 'Team Intelligence'];
    console.log(`🔧 Manually triggering ${emailNames[emailIndex]} feature email...`);
    await featureEmailService.sendFeatureEmail(emailIndex);
  }

  async triggerAllFeatureEmails() {
    console.log('🔧 Manually triggering all feature emails...');
    for (let i = 0; i < 5; i++) {
      await featureEmailService.sendFeatureEmail(i);
      // Small delay between emails to avoid overwhelming the system
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
}

// Global scheduler instance
export const emailScheduler = new EmailAutomationScheduler();