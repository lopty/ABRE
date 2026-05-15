/**
 * WhatsApp Business Cloud API service
 * Handles: staff notifications, staff ↔ ARIA bot, customer auto-reply, manual sends
 */
import { db } from './db';
import { users, organizations, clients, whatsappMessages, userProfiles } from '../shared/schema';
import { eq, and, desc, or } from 'drizzle-orm';
import { aria360Service } from './aria360Service';
import { upsertMetaLead } from './metaService';
import {
  notificationEvents, NOTIFICATION_EVENTS,
  TaskNotificationData, MeetingNotificationData, LeadNotificationData,
  ApprovalNotificationData, AnnouncementNotificationData,
  MaintenanceNotificationData, DealStageNotificationData,
} from './notificationEvents';
import { shouldSendWhatsapp } from './notificationPreferencesService';
import OpenAI from 'openai';

// ── OpenAI client ─────────────────────────────────────────────────────────────
let openaiClient: OpenAI | null = null;
function getOpenAI(): OpenAI | null {
  if (!process.env.OPENAI_API_KEY) return null;
  if (!openaiClient) openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return openaiClient;
}

// ── Conversation history (staff ↔ ARIA in-memory, 30min TTL) ─────────────────
interface ConvMsg { role: 'user' | 'assistant'; content: string; ts: number; }
const CONV_TTL = 30 * 60 * 1000;
const CONV_MAX = 20;

// ── WhatsApp Service class ────────────────────────────────────────────────────
export class WhatsAppService {
  private static instance: WhatsAppService;
  private notifiedItems = new Set<string>();
  private convHistory = new Map<string, ConvMsg[]>();

  private constructor() {
    this.setupNotificationListeners();
  }

  static getInstance(): WhatsAppService {
    if (!WhatsAppService.instance) WhatsAppService.instance = new WhatsAppService();
    return WhatsAppService.instance;
  }

  // ── Get org credentials ─────────────────────────────────────────────────────
  private async getOrgCredentials(organizationId: string) {
    const [org] = await db.select({
      phoneNumberId: organizations.metaWhatsappPhoneNumberId,
      accessToken:   organizations.metaPageAccessToken,
      orgName:       organizations.name,
      defaultAssigneeId: organizations.metaDefaultAssigneeId,
      whatsappEnabled:   organizations.metaWhatsappEnabled,
    }).from(organizations).where(eq(organizations.id, organizationId));
    return org || null;
  }

  // ── Core send (Meta Cloud API) ──────────────────────────────────────────────
  async sendMessage(to: string, text: string, phoneNumberId: string, accessToken: string): Promise<boolean> {
    try {
      // Normalize: strip leading +
      const normalizedTo = to.replace(/^\+/, '');
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type:    'individual',
            to:                normalizedTo,
            type:              'text',
            text:              { preview_url: false, body: text },
          }),
        }
      );
      if (!res.ok) {
        const err = await res.text();
        console.error(`[WhatsApp] Send failed to ${normalizedTo}:`, err);
        return false;
      }
      return true;
    } catch (err) {
      console.error('[WhatsApp] sendMessage error:', err);
      return false;
    }
  }

  // ── Send to a staff user by their Al Basel Group userId ───────────────────────────────
  async sendToUser(userId: string, text: string, organizationId?: string): Promise<boolean> {
    try {
      const [u] = await db.select({
        whatsappPhone:   users.whatsappPhone,
        organizationId:  users.organizationId,
      }).from(users).where(eq(users.id, userId));

      if (!u?.whatsappPhone) return false;

      const orgId = organizationId || u.organizationId;
      if (!orgId) return false;

      const creds = await this.getOrgCredentials(orgId);
      if (!creds?.phoneNumberId || !creds?.accessToken) return false;

      return this.sendMessage(u.whatsappPhone, text, creds.phoneNumberId, creds.accessToken);
    } catch (err) {
      console.error('[WhatsApp] sendToUser error:', err);
      return false;
    }
  }

  // ── Manual send to a client phone number (from Al Basel Group UI) ─────────────────────
  async sendToClient(phone: string, text: string, organizationId: string, senderUserId: string): Promise<boolean> {
    const creds = await this.getOrgCredentials(organizationId);
    if (!creds?.phoneNumberId || !creds?.accessToken) return false;

    const sent = await this.sendMessage(phone, text, creds.phoneNumberId, creds.accessToken);
    if (!sent) return false;

    // Store the outbound message
    const normalizedPhone = phone.replace(/^\+/, '');
    await db.insert(whatsappMessages).values({
      organizationId,
      contactPhone:  normalizedPhone,
      direction:     'outbound',
      messageText:   text,
      sentByUserId:  senderUserId,
      isAriaReply:   false,
      sentAt:        new Date(),
    }).catch(e => console.warn('[WhatsApp] Failed to store outbound message:', e));

    return true;
  }

  // ── Route an incoming WhatsApp message (webhook calls this) ─────────────────
  async handleIncoming(
    waId: string,        // sender's phone without +
    name: string,
    messageText: string,
    organizationId: string,
    waMessageId?: string,
  ): Promise<void> {
    // Deduplicate by Meta message ID
    if (waMessageId && this.notifiedItems.has(`wa-msg-${waMessageId}`)) return;
    if (waMessageId) {
      this.notifiedItems.add(`wa-msg-${waMessageId}`);
      setTimeout(() => this.notifiedItems.delete(`wa-msg-${waMessageId}`), 60 * 60 * 1000);
    }

    // Is the sender a staff member?
    const normalizedWaId = waId.replace(/^\+/, '');
    const [staffUser] = await db.select().from(users).where(
      and(
        eq(users.organizationId, organizationId),
        eq(users.whatsappPhone, normalizedWaId),
      )
    ).limit(1);

    const creds = await this.getOrgCredentials(organizationId);
    if (!creds?.phoneNumberId || !creds?.accessToken) return;

    if (staffUser) {
      await this.handleStaffMessage(staffUser, normalizedWaId, messageText, creds);
    } else {
      await this.handleCustomerMessage(normalizedWaId, name, messageText, organizationId, creds);
    }
  }

  // ── Staff ↔ ARIA bot ─────────────────────────────────────────────────────────
  private async handleStaffMessage(
    staffUser: typeof users.$inferSelect,
    waId: string,
    text: string,
    creds: { phoneNumberId: string; accessToken: string },
  ): Promise<void> {
    try {
      // Typing indicator (best-effort)
      // Build ARIA context
      let userTimezone = 'Asia/Dubai';
      try {
        const [profile] = await db.select({ preferences: userProfiles.preferences })
          .from(userProfiles).where(eq(userProfiles.userId, staffUser.id));
        const prefs = profile?.preferences as Record<string, any> | null;
        if (prefs?.timezone) userTimezone = prefs.timezone;
      } catch { /* non-blocking */ }

      const ariaContext = {
        userId:         staffUser.id,
        organizationId: staffUser.organizationId!,
        userRole:       staffUser.role,
        branchId:       staffUser.branchId,
        departmentId:   staffUser.departmentId,
        timezone:       userTimezone,
      };

      // Conversation history
      const history = this.getConvHistory(staffUser.id);
      this.addConvHistory(staffUser.id, 'user', text);

      const result = await aria360Service.handleAriaMessage(
        ariaContext,
        text,
        history.map(m => ({ role: m.role, content: m.content })),
      );

      let reply = result.response
        .replace(/\*\*/g, '')
        .replace(/\*/g, '')
        .replace(/#{1,6}\s/g, '')
        .replace(/`/g, '')
        .trim();

      if (result.actionTaken && result.entityCreated) reply = `✅ ${reply}`;

      this.addConvHistory(staffUser.id, 'assistant', reply);

      await this.sendMessage(`+${waId}`, reply, creds.phoneNumberId, creds.accessToken);
    } catch (err) {
      console.error('[WhatsApp] ARIA staff bot error:', err);
      await this.sendMessage(`+${waId}`, 'Sorry, I encountered an error. Please try again.', creds.phoneNumberId, creds.accessToken);
    }
  }

  // ── Customer auto-reply via ARIA ─────────────────────────────────────────────
  private async handleCustomerMessage(
    waId: string,
    name: string,
    text: string,
    organizationId: string,
    creds: { phoneNumberId: string; accessToken: string; orgName?: string | null; defaultAssigneeId?: string | null },
  ): Promise<void> {
    // Store inbound message
    await db.insert(whatsappMessages).values({
      organizationId,
      contactPhone:  waId,
      contactName:   name || null,
      direction:     'inbound',
      messageText:   text,
      isAriaReply:   false,
      sentAt:        new Date(),
    }).catch(e => console.warn('[WhatsApp] Failed to store inbound:', e));

    // Create/find lead
    await upsertMetaLead(organizationId, {
      name,
      phone: `+${waId}`,
      message: text,
      source: 'Meta - WhatsApp',
    }, creds.defaultAssigneeId).catch(e => console.warn('[WhatsApp] Lead upsert failed:', e));

    // Build ARIA auto-reply
    const openai = getOpenAI();
    if (!openai) return;

    try {
      // Get recent conversation
      const recentMsgs = await db.select({
        direction: whatsappMessages.direction,
        messageText: whatsappMessages.messageText,
        sentAt: whatsappMessages.sentAt,
      })
        .from(whatsappMessages)
        .where(and(
          eq(whatsappMessages.organizationId, organizationId),
          eq(whatsappMessages.contactPhone, waId),
        ))
        .orderBy(desc(whatsappMessages.sentAt))
        .limit(10);

      // Get client CRM info
      const [crmClient] = await db.select().from(clients).where(
        and(
          eq(clients.organizationId, organizationId),
          or(
            eq(clients.phone, `+${waId}`),
            eq(clients.phone, waId),
          )
        )
      ).limit(1);

      const historyText = recentMsgs.reverse().map(m =>
        `${m.direction === 'inbound' ? 'Customer' : 'Us'}: ${m.messageText}`
      ).join('\n');

      const crmContext = crmClient
        ? `CRM: ${crmClient.name}, status: ${crmClient.status}, temp: ${crmClient.leadTemperature}` +
          (crmClient.notes ? `, notes: ${crmClient.notes.substring(0, 200)}` : '')
        : 'New contact — not in CRM yet';

      const [org] = await db.select({ name: organizations.name }).from(organizations)
        .where(eq(organizations.id, organizationId)).limit(1);

      const response = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        temperature: 0.7,
        max_tokens: 300,
        messages: [
          {
            role: 'system',
            content: `You are ARIA, a professional real estate assistant for ${org?.name || 'Al Basel Group'}. 
Reply to the customer's WhatsApp message in a warm, helpful, conversational tone. 
Keep replies concise (2-4 sentences max). No markdown, no bullet points.
If they're asking about properties, briefly acknowledge and say a team member will follow up shortly.
If they've sent a simple greeting, greet back and ask how you can help.
${crmContext}`,
          },
          ...(historyText ? [{ role: 'user' as const, content: `Conversation so far:\n${historyText}` }] : []),
          { role: 'user' as const, content: `Customer message: ${text}` },
        ],
      });

      const reply = response.choices[0]?.message?.content?.trim();
      if (!reply) return;

      await this.sendMessage(`+${waId}`, reply, creds.phoneNumberId, creds.accessToken);

      // Store outbound ARIA message
      await db.insert(whatsappMessages).values({
        organizationId,
        contactPhone: waId,
        contactName:  name || null,
        direction:    'outbound',
        messageText:  reply,
        isAriaReply:  true,
        sentAt:       new Date(),
      }).catch(e => console.warn('[WhatsApp] Failed to store ARIA reply:', e));

    } catch (err) {
      console.error('[WhatsApp] Customer auto-reply error:', err);
    }
  }

  // ── Conversation history helpers ─────────────────────────────────────────────
  private getConvHistory(userId: string): ConvMsg[] {
    const now = Date.now();
    const hist = (this.convHistory.get(userId) || []).filter(m => now - m.ts < CONV_TTL);
    this.convHistory.set(userId, hist);
    return hist;
  }

  private addConvHistory(userId: string, role: 'user' | 'assistant', content: string) {
    const hist = this.getConvHistory(userId);
    hist.push({ role, content, ts: Date.now() });
    if (hist.length > CONV_MAX) hist.splice(0, hist.length - CONV_MAX);
    this.convHistory.set(userId, hist);
  }

  // ── Notification event listeners (parallel to Telegram) ─────────────────────
  private setupNotificationListeners(): void {
    // Task assigned
    notificationEvents.on(NOTIFICATION_EVENTS.TASK_ASSIGNED, async (data: TaskNotificationData) => {
      const key = `wa-task-${data.assigneeId}-${data.title}`;
      if (this.notifiedItems.has(key)) return;
      if (!await shouldSendWhatsapp(data.assigneeId)) return;
      this.notifiedItems.add(key);
      setTimeout(() => this.notifiedItems.delete(key), 3600_000);

      const priority = data.priority === 'High' ? '🔴' : data.priority === 'Medium' ? '🟡' : '🟢';
      const due = new Date(data.dueDate).toLocaleDateString('en-AE', { month: 'short', day: 'numeric', year: 'numeric' });
      await this.sendToUser(data.assigneeId,
        `📋 *New Task Assigned*\n\n${data.title}\n\n${priority} Priority: ${data.priority}\n📆 Due: ${due}\n👤 By: ${data.assignerName}`
      ).catch(e => console.error('[WhatsApp] Task notify error:', e));
    });

    // Meeting scheduled
    notificationEvents.on(NOTIFICATION_EVENTS.MEETING_SCHEDULED, async (data: MeetingNotificationData) => {
      const key = `wa-meeting-${data.attendeeId}-${data.title}`;
      if (this.notifiedItems.has(key)) return;
      if (!await shouldSendWhatsapp(data.attendeeId)) return;
      this.notifiedItems.add(key);
      setTimeout(() => this.notifiedItems.delete(key), 3600_000);

      const dt = new Date(data.startTime).toLocaleString('en-AE', {
        month: 'short', day: 'numeric', year: 'numeric',
        hour: 'numeric', minute: '2-digit', hour12: true,
      });
      await this.sendToUser(data.attendeeId,
        `📅 *Meeting Invite*\n\n${data.title}\n\n📆 ${dt}\n👤 Organized by: ${data.organizerName}` +
        (data.description ? `\n\n📝 ${data.description.substring(0, 120)}` : '')
      ).catch(e => console.error('[WhatsApp] Meeting notify error:', e));
    });

    // Lead created — notify managers
    notificationEvents.on(NOTIFICATION_EVENTS.LEAD_CREATED, async (data: LeadNotificationData) => {
      const key = `wa-lead-${data.leadId}`;
      if (this.notifiedItems.has(key)) return;
      this.notifiedItems.add(key);
      setTimeout(() => this.notifiedItems.delete(key), 3600_000);

      await this.notifyManagers(
        data.organizationId,
        `🎯 *New Lead*\n\n${data.contactName} (${data.companyName})\n👤 Added by: ${data.createdByName}` +
        (data.value ? `\n💰 Value: ${data.value.toLocaleString()} AED` : '')
      ).catch(e => console.error('[WhatsApp] Lead notify error:', e));
    });

    // Approval created
    notificationEvents.on(NOTIFICATION_EVENTS.APPROVAL_CREATED, async (data: ApprovalNotificationData) => {
      const key = `wa-approval-${data.approvalId}-${data.requestedForId}`;
      if (this.notifiedItems.has(key)) return;
      if (!await shouldSendWhatsapp(data.requestedForId)) return;
      this.notifiedItems.add(key);
      setTimeout(() => this.notifiedItems.delete(key), 3600_000);

      const urgencyIcon = data.urgency === 'critical' ? '🔴' : data.urgency === 'high' ? '🟠' : '🟢';
      await this.sendToUser(data.requestedForId,
        `${urgencyIcon} *Approval Required*\n\n${data.title}\n\n${data.description.substring(0, 150)}\n\nPlease review in Al Basel Group.`
      ).catch(e => console.error('[WhatsApp] Approval notify error:', e));
    });

    // Announcement
    notificationEvents.on(NOTIFICATION_EVENTS.ANNOUNCEMENT, async (data: AnnouncementNotificationData) => {
      if (!await shouldSendWhatsapp(data.recipientId)) return;
      const priority = data.priority === 'urgent' ? '🚨' : data.priority === 'high' ? '📢' : '📣';
      await this.sendToUser(data.recipientId,
        `${priority} *Announcement*\n\nFrom: ${data.senderName}\n\n${data.message.substring(0, 300)}`
      ).catch(e => console.error('[WhatsApp] Announcement notify error:', e));
    });

    // Deal stage changed
    notificationEvents.on(NOTIFICATION_EVENTS.DEAL_STAGE_CHANGED, async (data: DealStageNotificationData) => {
      if (!data.assignedUserId) return;
      const key = `wa-deal-${data.dealId}-${data.toStage}`;
      if (this.notifiedItems.has(key)) return;
      if (!await shouldSendWhatsapp(data.assignedUserId)) return;
      this.notifiedItems.add(key);
      setTimeout(() => this.notifiedItems.delete(key), 3600_000);

      await this.sendToUser(data.assignedUserId,
        `🏠 *Deal Updated*\n\n${data.dealTitle}\n\n${data.fromStage} → ${data.toStage}\n👤 By: ${data.changedByName}` +
        (data.dealValue ? `\n💰 ${data.dealValue}` : '')
      ).catch(e => console.error('[WhatsApp] Deal stage notify error:', e));
    });

    // Generic notification
    notificationEvents.on('genericNotification', async (data: {
      userId: string; title: string; message: string; type: string;
    }) => {
      if (!await shouldSendWhatsapp(data.userId)) return;
      await this.sendToUser(data.userId, `🔔 *${data.title}*\n\n${data.message.substring(0, 300)}`)
        .catch(e => console.error('[WhatsApp] Generic notify error:', e));
    });
  }

  // ── Broadcast to all managers in an org ──────────────────────────────────────
  async notifyManagers(organizationId: string, text: string): Promise<void> {
    const managers = await db.select({ id: users.id, role: users.role })
      .from(users)
      .where(and(
        eq(users.organizationId, organizationId),
        eq(users.isActive, true),
      ));

    const MANAGER_ROLES = ['Organization Owner', 'Admin', 'Branch Manager', 'Coordinator'];
    for (const u of managers.filter(m => MANAGER_ROLES.includes(m.role))) {
      if (await shouldSendWhatsapp(u.id)) {
        await this.sendToUser(u.id, text).catch(() => {});
      }
    }
  }
}

export const whatsappService = WhatsAppService.getInstance();
