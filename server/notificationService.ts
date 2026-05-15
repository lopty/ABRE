import { db } from './db';
import { userNotifications, users, notificationPreferences } from '../shared/schema';
import { eq, and, inArray } from 'drizzle-orm';
import {
  notificationEvents, NOTIFICATION_EVENTS,
  type GenericNotificationData,
  type TaskNotificationData,
  type TaskStatusChangeData,
  type MeetingNotificationData,
  type AnnouncementNotificationData,
  type LeadNotificationData,
  type ComplaintNotificationData,
  type FeedbackNotificationData,
  type BurnoutNotificationData,
  type ApprovalNotificationData,
} from './notificationEvents';
import { sendEmail } from './mailgun';

const FROM_EMAIL = `Al Basel Group <noreply@${process.env.MAILGUN_DOMAIN || 'mg.albaselgroup.ae'}>`;

export class NotificationService {
  private static instance: NotificationService;
  private listenerSetup = false;

  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  setupListeners() {
    if (this.listenerSetup) return;

    notificationEvents.on(NOTIFICATION_EVENTS.GENERIC, async (data: GenericNotificationData) => {
      try {
        const [user] = await db.select().from(users).where(eq(users.id, data.userId)).limit(1);
        if (!user || !user.organizationId) return;

        const category = this.mapTypeToCategory(data.type);
        const orgId = data.organizationId || user.organizationId;

        // Check user's category preference
        const prefs = await this.getUserCategoryPreference(data.userId, category);

        // 1. In-app notification (store if in_app enabled)
        if (prefs.inApp) {
          await db.insert(userNotifications).values({
            userId: data.userId,
            organizationId: orgId,
            title: data.title,
            message: data.message,
            category,
            actionUrl: data.actionUrl,
            metadata: { type: data.type, ...data.metadata },
          });
          console.log(`[NotificationService] In-app stored for ${user.name}: ${data.title}`);
        }

        // 2. Email notification
        if (prefs.email && user.email) {
          this.sendNotificationEmail(user.email, user.name, data.title, data.message, data.actionUrl).catch(e =>
            console.error('[NotificationService] Email send failed:', e)
          );
        }
      } catch (error) {
        console.error('[NotificationService] Failed to process notification:', error);
      }
    });

    // TASK_ASSIGNED → in-app + email to assignee
    notificationEvents.on(NOTIFICATION_EVENTS.TASK_ASSIGNED, async (data: TaskNotificationData) => {
      try {
        notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
          userId: data.assigneeId,
          organizationId: data.organizationId,
          title: `Task Assigned: ${data.title}`,
          message: `${data.assignerName} assigned you a ${data.priority} priority task due ${new Date(data.dueDate).toLocaleDateString('en-GB')}.`,
          type: 'work_assignment',
          actionUrl: '/tasks',
          metadata: { taskTitle: data.title, priority: data.priority, dueDate: data.dueDate },
        });
      } catch (e) { console.error('[NotificationService] TASK_ASSIGNED error:', e); }
    });

    // TASK_STATUS_CHANGED → in-app + email to manager
    notificationEvents.on(NOTIFICATION_EVENTS.TASK_STATUS_CHANGED, async (data: TaskStatusChangeData) => {
      try {
        notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
          userId: data.managerId,
          organizationId: data.organizationId,
          title: 'Task Status Updated',
          message: `${data.assigneeName} changed "${data.taskTitle}" from ${data.oldStatus} → ${data.newStatus}.`,
          type: 'task_update',
          actionUrl: '/tasks',
          metadata: { taskId: data.taskId, taskTitle: data.taskTitle, oldStatus: data.oldStatus, newStatus: data.newStatus },
        });
      } catch (e) { console.error('[NotificationService] TASK_STATUS_CHANGED error:', e); }
    });

    // MEETING_SCHEDULED → in-app + email to attendee
    notificationEvents.on(NOTIFICATION_EVENTS.MEETING_SCHEDULED, async (data: MeetingNotificationData) => {
      try {
        const when = new Date(data.startTime).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
        notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
          userId: data.attendeeId,
          organizationId: data.organizationId,
          title: `Meeting: ${data.title}`,
          message: `${data.organizerName} scheduled a meeting on ${when}.${data.description ? ' ' + data.description.slice(0, 80) : ''}`,
          type: 'work_assignment',
          actionUrl: '/calendar',
          metadata: { meetingTitle: data.title, startTime: data.startTime },
        });
      } catch (e) { console.error('[NotificationService] MEETING_SCHEDULED error:', e); }
    });

    // ANNOUNCEMENT → in-app to recipient (email optional via preferences)
    notificationEvents.on(NOTIFICATION_EVENTS.ANNOUNCEMENT, async (data: AnnouncementNotificationData) => {
      try {
        notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
          userId: data.recipientId,
          organizationId: data.organizationId,
          title: `Announcement from ${data.senderName}`,
          message: data.message.slice(0, 200),
          type: 'announcement',
          actionUrl: '/announcements',
          metadata: { priority: data.priority, targetDescription: data.targetDescription },
        });
      } catch (e) { console.error('[NotificationService] ANNOUNCEMENT error:', e); }
    });

    // LEAD_CREATED → in-app to assigned agent + branch managers
    notificationEvents.on(NOTIFICATION_EVENTS.LEAD_CREATED, async (data: LeadNotificationData) => {
      try {
        if (data.assignedToId) {
          notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
            userId: data.assignedToId,
            organizationId: data.organizationId,
            title: `New Lead Assigned: ${data.contactName}`,
            message: `${data.createdByName} assigned you a new lead${data.companyName ? ` from ${data.companyName}` : ''}.${data.value ? ` Potential value: AED ${Number(data.value).toLocaleString()}.` : ''}`,
            type: 'lead_alert',
            actionUrl: '/crm',
            metadata: { leadId: data.leadId, leadName: data.contactName },
          });
        }
        this.notifyRoleUsers(data.organizationId, ['Branch Manager', 'Admin', 'Organization Owner'], {
          title: `New Lead: ${data.contactName}`,
          message: `${data.createdByName} added a new lead${data.companyName ? ` from ${data.companyName}` : ''}.${data.value ? ` Value: AED ${Number(data.value).toLocaleString()}.` : ''}`,
          type: 'lead_alert',
          actionUrl: '/crm',
          metadata: { leadId: data.leadId, leadName: data.contactName },
        }, data.assignedToId);
      } catch (e) { console.error('[NotificationService] LEAD_CREATED error:', e); }
    });

    // COMPLAINT_CREATED → in-app + email to HR Manager / Admin / Owner
    notificationEvents.on(NOTIFICATION_EVENTS.COMPLAINT_CREATED, async (data: ComplaintNotificationData) => {
      try {
        this.notifyRoleUsers(data.organizationId, ['HR Manager', 'Admin', 'Organization Owner'], {
          title: `New Complaint: ${data.subject}`,
          message: `${data.isAnonymous ? 'An anonymous employee' : data.submitterName} submitted a ${data.severity} severity complaint.`,
          type: 'hr_alert',
          actionUrl: '/complaints',
          metadata: { complaintId: data.complaintId, severity: data.severity },
        }, undefined);
      } catch (e) { console.error('[NotificationService] COMPLAINT_CREATED error:', e); }
    });

    // FEEDBACK_RECEIVED → in-app + email to HR Manager / Admin / Owner
    notificationEvents.on(NOTIFICATION_EVENTS.FEEDBACK_RECEIVED, async (data: FeedbackNotificationData) => {
      try {
        this.notifyRoleUsers(data.organizationId, ['HR Manager', 'Admin', 'Organization Owner'], {
          title: `New Feedback: ${data.subject}`,
          message: `${data.isAnonymous ? 'Anonymous feedback' : `Feedback from ${data.submitterName}`} has been submitted.`,
          type: 'hr_alert',
          actionUrl: '/feedback',
          metadata: { feedbackId: data.feedbackId },
        }, undefined);
      } catch (e) { console.error('[NotificationService] FEEDBACK_RECEIVED error:', e); }
    });

    // BURNOUT_DETECTED → in-app + email to the manager
    notificationEvents.on(NOTIFICATION_EVENTS.BURNOUT_DETECTED, async (data: BurnoutNotificationData) => {
      try {
        notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
          userId: data.managerId,
          organizationId: data.organizationId,
          title: `Burnout Risk: ${data.employeeName}`,
          message: `${data.employeeName} shows ${data.riskLevel} burnout risk. Indicators: ${data.indicators.slice(0, 3).join(', ')}.`,
          type: 'hr_alert',
          actionUrl: '/team',
          metadata: { employeeName: data.employeeName, riskLevel: data.riskLevel },
        });
      } catch (e) { console.error('[NotificationService] BURNOUT_DETECTED error:', e); }
    });

    // APPROVAL_CREATED → in-app + email to Admin / Owner / Branch Manager
    notificationEvents.on(NOTIFICATION_EVENTS.APPROVAL_CREATED, async (data: ApprovalNotificationData) => {
      try {
        this.notifyRoleUsers(data.organizationId, ['Admin', 'Organization Owner', 'Branch Manager'], {
          title: `Approval Needed: ${data.title}`,
          message: `${data.urgency.toUpperCase()} urgency — ${data.requestType}. ${data.description.slice(0, 120)}`,
          type: 'work_assignment',
          actionUrl: '/approvals',
          metadata: { approvalId: data.approvalId, requestType: data.requestType, urgency: data.urgency },
        }, data.requestedForId);
      } catch (e) { console.error('[NotificationService] APPROVAL_CREATED error:', e); }
    });

    this.listenerSetup = true;
    console.log('[NotificationService] In-app notification listener configured');
  }

  private async getUserCategoryPreference(userId: string, category: string): Promise<{ inApp: boolean; email: boolean; telegram: boolean }> {
    try {
      const [pref] = await db.select()
        .from(notificationPreferences)
        .where(and(eq(notificationPreferences.userId, userId), eq(notificationPreferences.category, category)))
        .limit(1);
      if (pref) return { inApp: pref.inApp, email: pref.email, telegram: pref.telegram };
    } catch {}
    return { inApp: true, email: true, telegram: false };
  }

  private async sendNotificationEmail(toEmail: string, toName: string, title: string, message: string, actionUrl?: string) {
    const baseUrl = process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : 'https://app.albaselgroup.ae';
    const link = actionUrl ? `${baseUrl}${actionUrl}` : baseUrl;
    await sendEmail({
      to: toEmail,
      from: FROM_EMAIL,
      subject: title,
      text: `${title}\n\n${message}\n\nView: ${link}`,
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;background:#fff;border-radius:8px;overflow:hidden;border:1px solid #e5e7eb;">
          <div style="background:#0f172a;padding:20px 24px;">
            <span style="color:#fff;font-size:16px;font-weight:700;">Al Basel Group</span>
          </div>
          <div style="padding:24px;">
            <h2 style="margin:0 0 8px;font-size:17px;color:#111827;">${title}</h2>
            <p style="margin:0 0 20px;font-size:14px;color:#4b5563;line-height:1.6;">${message}</p>
            <a href="${link}" style="display:inline-block;background:#2563eb;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;font-size:14px;font-weight:500;">View Details</a>
          </div>
          <div style="padding:12px 24px;background:#f9fafb;border-top:1px solid #e5e7eb;">
            <p style="margin:0;font-size:12px;color:#9ca3af;">This is an automated notification from Al Basel Group internal platform.</p>
          </div>
        </div>
      ` as any,
    });
  }

  mapTypeToCategory(type: string): string {
    if (type.includes('task') || type.includes('reassign') || type.includes('work')) return 'work_assignment';
    if (type.includes('announcement') || type.includes('broadcast')) return 'announcement';
    if (type.includes('hr') || type.includes('leave') || type.includes('complaint') || type.includes('document') || type.includes('burnout') || type.includes('feedback')) return 'hr_alert';
    if (type.includes('finance') || type.includes('commission') || type.includes('payment') || type.includes('cheque')) return 'finance_alert';
    if (type.includes('maintenance')) return 'maintenance_alert';
    if (type.includes('lead')) return 'lead_alert';
    if (type.includes('deal') || type.includes('stage')) return 'deal_alert';
    if (type.includes('property') || type.includes('contract') || type.includes('dewa') || type.includes('rental')) return 'property_alert';
    return 'system';
  }

  // Notify all users in an org that have one of the given roles
  async notifyRoleUsers(
    organizationId: string,
    roles: string[],
    data: { title: string; message: string; type: string; actionUrl?: string; metadata?: Record<string, any> },
    excludeUserId?: string
  ) {
    try {
      const roleUsers = await db.select({ id: users.id })
        .from(users)
        .where(and(
          eq(users.organizationId, organizationId),
          inArray(users.role, roles)
        ));

      for (const u of roleUsers) {
        if (excludeUserId && u.id === excludeUserId) continue;
        notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
          userId: u.id,
          organizationId,
          ...data,
        });
      }
    } catch (e) {
      console.error('[NotificationService] notifyRoleUsers failed:', e);
    }
  }

  async getNotificationsForUser(userId: string, limit = 50) {
    const notifications = await db
      .select()
      .from(userNotifications)
      .where(eq(userNotifications.userId, userId))
      .orderBy(userNotifications.createdAt)
      .limit(limit);
    return notifications.reverse();
  }

  async markAsRead(notificationId: string, userId: string) {
    await db
      .update(userNotifications)
      .set({ readAt: new Date() })
      .where(eq(userNotifications.id, notificationId));
  }

  async markAllAsRead(userId: string) {
    await db
      .update(userNotifications)
      .set({ readAt: new Date() })
      .where(eq(userNotifications.userId, userId));
  }

  async deleteNotification(notificationId: string, userId: string) {
    const { eq: eqFn, and: andFn } = await import('drizzle-orm');
    await db.delete(userNotifications)
      .where(andFn(eqFn(userNotifications.id, notificationId), eqFn(userNotifications.userId, userId)));
  }

  async getUserPreferences(userId: string): Promise<Array<{ category: string; inApp: boolean; email: boolean; telegram: boolean }>> {
    const existing = await db.select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId));

    const ALL_CATEGORIES = ['work_assignment', 'task_update', 'announcement', 'system', 'hr_alert', 'finance_alert', 'maintenance_alert', 'lead_alert', 'deal_alert', 'property_alert'];
    const map = new Map(existing.map(p => [p.category, p]));

    return ALL_CATEGORIES.map(cat => {
      const p = map.get(cat);
      return { category: cat, inApp: p ? p.inApp : true, email: p ? p.email : true, telegram: p ? p.telegram : false };
    });
  }

  async upsertPreference(userId: string, organizationId: string, category: string, channels: { inApp?: boolean; email?: boolean; telegram?: boolean }) {
    const existing = await db.select()
      .from(notificationPreferences)
      .where(and(eq(notificationPreferences.userId, userId), eq(notificationPreferences.category, category)))
      .limit(1);

    if (existing.length > 0) {
      await db.update(notificationPreferences)
        .set({ ...channels, updatedAt: new Date() })
        .where(and(eq(notificationPreferences.userId, userId), eq(notificationPreferences.category, category)));
    } else {
      await db.insert(notificationPreferences).values({
        userId,
        organizationId,
        category,
        inApp: channels.inApp ?? true,
        email: channels.email ?? true,
        telegram: channels.telegram ?? false,
      });
    }
  }
}

export const notificationService = NotificationService.getInstance();
