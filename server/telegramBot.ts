import { db } from "./db";
import { 
  telegramAccounts, telegramMessageLogs, users, tasks, meetings, organizations,
  ariaApprovalQueue, ariaEmployeeProfiles, ariaActionLogs, userProfiles,
  departments, branches, ariaEmployeeEngagements
} from "@shared/schema";
import { eq, and, desc, gte, or, lt, count, sql } from "drizzle-orm";
import { formatInTimeZone } from 'date-fns-tz';
import crypto from "crypto";
import { aria360Service } from "./aria360Service";
import { 
  notificationEvents, 
  NOTIFICATION_EVENTS, 
  ApprovalNotificationData,
  LeadNotificationData,
  ComplaintNotificationData,
  FeedbackNotificationData,
  TaskStatusChangeData,
  BurnoutNotificationData,
  AnnouncementNotificationData,
  MeetingNotificationData,
  TaskNotificationData
} from "./notificationEvents";

type UserRole = 'Organization Owner' | 'Admin' | 'Branch Manager' | 'Coordinator' | 'Employee';

const MANAGER_ROLES: UserRole[] = ['Organization Owner', 'Admin', 'Branch Manager', 'Coordinator'];
const isManager = (role: string) => MANAGER_ROLES.includes(role as UserRole);

// Import notification preferences from dedicated service to avoid circular dependencies
import { shouldSendTelegram, shouldSendEmail } from "./notificationPreferencesService";
export { shouldSendTelegram, shouldSendEmail }; // Re-export for backward compatibility

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_API_BASE = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`;

interface TelegramUser {
  id: number;
  is_bot: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

interface TelegramChat {
  id: number;
  type: string;
  title?: string;
  username?: string;
  first_name?: string;
  last_name?: string;
}

interface TelegramMessage {
  message_id: number;
  from: TelegramUser;
  chat: TelegramChat;
  date: number;
  text?: string;
  entities?: any[];
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  callback_query?: {
    id: string;
    from: TelegramUser;
    message?: TelegramMessage;
    data?: string;
  };
}

interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export class TelegramBotService {
  private static instance: TelegramBotService;
  private webhookConfigured: boolean = false;
  private eventListenersSetup: boolean = false;
  private notifiedApprovals: Set<string> = new Set();
  private notifiedItems: Set<string> = new Set();
  private userThrottleMap: Map<string, { count: number; resetAt: number }> = new Map();
  private conversationHistory: Map<string, ConversationMessage[]> = new Map();
  
  private static readonly THROTTLE_LIMIT = 10;
  private static readonly THROTTLE_WINDOW_MS = 4 * 60 * 60 * 1000;
  private static readonly CONVERSATION_MAX_MESSAGES = 20;
  private static readonly CONVERSATION_EXPIRY_MS = 30 * 60 * 1000; // 30 minutes

  private getConversationHistory(userId: string): ConversationMessage[] {
    const history = this.conversationHistory.get(userId) || [];
    const now = Date.now();
    // Filter out expired messages and keep only recent ones
    const validHistory = history.filter(msg => now - msg.timestamp < TelegramBotService.CONVERSATION_EXPIRY_MS);
    if (validHistory.length !== history.length) {
      this.conversationHistory.set(userId, validHistory);
    }
    return validHistory;
  }

  private addToConversationHistory(userId: string, role: 'user' | 'assistant', content: string): void {
    const history = this.getConversationHistory(userId);
    history.push({ role, content, timestamp: Date.now() });
    // Keep only the last N messages
    if (history.length > TelegramBotService.CONVERSATION_MAX_MESSAGES) {
      history.splice(0, history.length - TelegramBotService.CONVERSATION_MAX_MESSAGES);
    }
    this.conversationHistory.set(userId, history);
  }

  private formatConversationForAria(history: ConversationMessage[]): Array<{ role: string; content: string }> {
    return history.map(msg => ({ role: msg.role, content: msg.content }));
  }

  private constructor() {
    this.setupEventListeners();
  }

  private checkThrottle(userId: string): boolean {
    const now = Date.now();
    const userData = this.userThrottleMap.get(userId);
    
    if (!userData || now > userData.resetAt) {
      this.userThrottleMap.set(userId, { count: 1, resetAt: now + TelegramBotService.THROTTLE_WINDOW_MS });
      return true;
    }
    
    if (userData.count >= TelegramBotService.THROTTLE_LIMIT) {
      console.log(`[Telegram] Throttling notifications for user ${userId} - limit reached (${userData.count}/${TelegramBotService.THROTTLE_LIMIT})`);
      return false;
    }
    
    userData.count++;
    return true;
  }

  private setupEventListeners(): void {
    if (this.eventListenersSetup) return;
    
    notificationEvents.on(NOTIFICATION_EVENTS.APPROVAL_CREATED, async (data: ApprovalNotificationData) => {
      const notificationKey = `approval-${data.approvalId}-${data.requestedForId}`;
      if (this.notifiedItems.has(notificationKey)) return;
      
      const wantsTelegram = await shouldSendTelegram(data.requestedForId);
      if (!wantsTelegram) return;
      if (!this.checkThrottle(data.requestedForId)) return;
      
      try {
        console.log(`[Telegram] Approval notification: ${data.title}`);
        await this.notifyManagerApprovalRequest(data.requestedForId, {
          id: data.approvalId,
          title: data.title,
          description: data.description,
          urgency: data.urgency,
          requestType: data.requestType
        });
        
        this.notifiedItems.add(notificationKey);
        setTimeout(() => this.notifiedItems.delete(notificationKey), 3600000);
      } catch (error) {
        console.error('[Telegram] Failed to send approval notification:', error);
      }
    });

    // Task assignment notification
    notificationEvents.on(NOTIFICATION_EVENTS.TASK_ASSIGNED, async (data: TaskNotificationData) => {
      const notificationKey = `task-${data.assigneeId}-${data.title}`;
      if (this.notifiedItems.has(notificationKey)) return;
      
      const wantsTelegram = await shouldSendTelegram(data.assigneeId);
      if (!wantsTelegram) return;
      if (!this.checkThrottle(data.assigneeId)) return;
      
      try {
        console.log(`[Telegram] Task assignment notification: ${data.title} for ${data.assigneeId}`);
        const dueDate = new Date(data.dueDate);
        const formattedDue = formatInTimeZone(dueDate, 'UTC', 'MMM d, yyyy');
        
        const priorityEmoji = data.priority === 'High' ? '🔴' : data.priority === 'Medium' ? '🟡' : '🟢';
        const message = `📋 *New Task Assigned*\n\n*${data.title}*\n\n${priorityEmoji} Priority: ${data.priority}\n📆 Due: ${formattedDue}\n👤 Assigned by: ${data.assignerName}`;
        
        await this.sendMessageToUser(data.assigneeId, message);
        
        this.notifiedItems.add(notificationKey);
        setTimeout(() => this.notifiedItems.delete(notificationKey), 3600000); // 1 hour
      } catch (error) {
        console.error('[Telegram] Failed to send task assignment notification:', error);
      }
    });

    notificationEvents.on(NOTIFICATION_EVENTS.LEAD_CREATED, async (data: LeadNotificationData) => {
      const notificationKey = `lead-${data.leadId}`;
      if (this.notifiedItems.has(notificationKey)) return;
      
      try {
        console.log(`[Telegram] Lead notification: ${data.companyName}`);
        await this.notifyManagersNewLead(data.organizationId, {
          companyName: data.companyName,
          contactName: data.contactName,
          createdByName: data.createdByName,
          value: data.value
        });
        
        this.notifiedItems.add(notificationKey);
        setTimeout(() => this.notifiedItems.delete(notificationKey), 3600000);
      } catch (error) {
        console.error('[Telegram] Failed to send lead notification:', error);
      }
    });

    notificationEvents.on(NOTIFICATION_EVENTS.COMPLAINT_CREATED, async (data: ComplaintNotificationData) => {
      const notificationKey = `complaint-${data.complaintId}`;
      if (this.notifiedItems.has(notificationKey)) return;
      
      try {
        console.log(`[Telegram] Complaint notification: ${data.subject}`);
        await this.notifyManagersNewComplaint(data.organizationId, {
          subject: data.subject,
          severity: data.severity,
          submitterName: data.isAnonymous ? 'Anonymous' : data.submitterName
        });
        
        this.notifiedItems.add(notificationKey);
        setTimeout(() => this.notifiedItems.delete(notificationKey), 3600000);
      } catch (error) {
        console.error('[Telegram] Failed to send complaint notification:', error);
      }
    });

    notificationEvents.on(NOTIFICATION_EVENTS.FEEDBACK_RECEIVED, async (data: FeedbackNotificationData) => {
      const notificationKey = `feedback-${data.feedbackId}`;
      if (this.notifiedItems.has(notificationKey)) return;
      
      try {
        console.log(`[Telegram] Feedback notification: ${data.subject}`);
        await this.notifyManagersFeedback(data.organizationId, {
          subject: data.subject,
          isAnonymous: data.isAnonymous,
          submitterName: data.submitterName
        });
        
        this.notifiedItems.add(notificationKey);
        setTimeout(() => this.notifiedItems.delete(notificationKey), 3600000);
      } catch (error) {
        console.error('[Telegram] Failed to send feedback notification:', error);
      }
    });

    notificationEvents.on(NOTIFICATION_EVENTS.TASK_STATUS_CHANGED, async (data: TaskStatusChangeData) => {
      if (data.newStatus.toLowerCase() !== 'completed') return;
      
      const notificationKey = `taskstatus-${data.taskId}-${data.newStatus}`;
      if (this.notifiedItems.has(notificationKey)) return;
      
      const wantsTelegram = await shouldSendTelegram(data.managerId);
      if (!wantsTelegram) return;
      if (!this.checkThrottle(data.managerId)) return;
      
      try {
        console.log(`[Telegram] Task completed notification: ${data.taskTitle}`);
        await this.notifyManagerTaskCompleted(data.managerId, {
          taskTitle: data.taskTitle,
          assigneeName: data.assigneeName
        });
        
        this.notifiedItems.add(notificationKey);
        setTimeout(() => this.notifiedItems.delete(notificationKey), 3600000);
      } catch (error) {
        console.error('[Telegram] Failed to send task status notification:', error);
      }
    });

    notificationEvents.on(NOTIFICATION_EVENTS.BURNOUT_DETECTED, async (data: BurnoutNotificationData) => {
      const notificationKey = `burnout-${data.managerId}-${data.employeeName}`;
      if (this.notifiedItems.has(notificationKey)) return;
      
      const wantsTelegram = await shouldSendTelegram(data.managerId);
      if (!wantsTelegram) return;
      
      try {
        console.log(`[Telegram] Burnout alert: ${data.employeeName}`);
        await this.notifyManagerBurnoutAlert(data.managerId, {
          employeeName: data.employeeName,
          riskLevel: data.riskLevel,
          indicators: data.indicators
        });
        
        this.notifiedItems.add(notificationKey);
        setTimeout(() => this.notifiedItems.delete(notificationKey), 24 * 3600000);
      } catch (error) {
        console.error('[Telegram] Failed to send burnout notification:', error);
      }
    });

    // Meeting invite notification
    notificationEvents.on(NOTIFICATION_EVENTS.MEETING_SCHEDULED, async (data: MeetingNotificationData) => {
      const notificationKey = `meeting-${data.attendeeId}-${data.title}`;
      if (this.notifiedItems.has(notificationKey)) return;
      
      const wantsTelegram = await shouldSendTelegram(data.attendeeId);
      if (!wantsTelegram) return;
      if (!this.checkThrottle(data.attendeeId)) return;
      
      try {
        console.log(`[Telegram] Meeting notification: ${data.title} for ${data.attendeeId}`);
        const startDate = new Date(data.startTime);
        const formattedDate = formatInTimeZone(startDate, 'UTC', 'MMM d, yyyy h:mm a');
        
        const message = `📅 *Meeting Invite*\n\n*${data.title}*\n\n📆 ${formattedDate}\n👤 Organized by: ${data.organizerName}\n\n${data.description ? `📝 ${data.description}` : ''}`;
        
        await this.sendMessageToUser(data.attendeeId, message);
        
        this.notifiedItems.add(notificationKey);
        setTimeout(() => this.notifiedItems.delete(notificationKey), 3600000); // 1 hour
      } catch (error) {
        console.error('[Telegram] Failed to send meeting notification:', error);
      }
    });

    notificationEvents.on(NOTIFICATION_EVENTS.ANNOUNCEMENT, async (data: AnnouncementNotificationData) => {
      const notificationKey = `announcement-${data.recipientId}-${Date.now()}`;
      if (this.notifiedItems.has(notificationKey)) return;
      
      const wantsTelegram = await shouldSendTelegram(data.recipientId);
      if (!wantsTelegram) return;
      if (!this.checkThrottle(data.recipientId)) return;
      
      try {
        console.log(`[Telegram] Announcement notification to recipient: ${data.recipientId}`);
        await this.notifyUserAnnouncement(data.recipientId, {
          senderName: data.senderName,
          message: data.message,
          priority: data.priority,
          targetDescription: data.targetDescription
        });
        
        this.notifiedItems.add(notificationKey);
        setTimeout(() => this.notifiedItems.delete(notificationKey), 3600000);
      } catch (error) {
        console.error('[Telegram] Failed to send announcement notification:', error);
      }
    });
    
    // Generic notification handler for work assignments, task updates, etc.
    notificationEvents.on('genericNotification', async (data: { userId: string; title: string; message: string; type: string; metadata?: any }) => {
      console.log(`[Telegram] genericNotification received:`, { userId: data.userId, title: data.title, type: data.type });
      
      const notificationKey = `generic-${data.userId}-${data.type}-${Date.now()}`;
      if (this.notifiedItems.has(notificationKey)) {
        console.log(`[Telegram] Skipping duplicate notification`);
        return;
      }
      
      const wantsTelegram = await shouldSendTelegram(data.userId);
      console.log(`[Telegram] User ${data.userId} wants Telegram:`, wantsTelegram);
      if (!wantsTelegram) return;
      
      if (!this.checkThrottle(data.userId)) {
        console.log(`[Telegram] Throttled for user ${data.userId}`);
        return;
      }
      
      try {
        console.log(`[Telegram] Sending generic notification (${data.type}): ${data.title}`);
        await this.sendGenericNotification(data.userId, data.title, data.message, data.type, data.metadata);
        
        this.notifiedItems.add(notificationKey);
        setTimeout(() => this.notifiedItems.delete(notificationKey), 3600000);
      } catch (error) {
        console.error('[Telegram] Failed to send generic notification:', error);
      }
    });
    
    this.eventListenersSetup = true;
    console.log('[Telegram] Event listeners configured for proactive notifications');
  }

  static getInstance(): TelegramBotService {
    if (!TelegramBotService.instance) {
      TelegramBotService.instance = new TelegramBotService();
    }
    return TelegramBotService.instance;
  }

  async setupWebhook(): Promise<boolean> {
    if (!TELEGRAM_BOT_TOKEN) {
      console.log('⚠️ Telegram bot token not configured');
      return false;
    }

    const webhookUrl = process.env.REPLIT_DEV_DOMAIN 
      ? `https://${process.env.REPLIT_DEV_DOMAIN}/api/telegram/webhook`
      : process.env.TELEGRAM_WEBHOOK_URL;

    if (!webhookUrl) {
      console.log('⚠️ No webhook URL available for Telegram bot');
      return false;
    }

    try {
      // Use a hash of the bot token as the secret for consistency across restarts
      const secretToken = crypto.createHash('sha256').update(TELEGRAM_BOT_TOKEN + '_webhook_secret').digest('hex').slice(0, 32);
      
      const response = await fetch(`${TELEGRAM_API_BASE}/setWebhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: webhookUrl,
          secret_token: secretToken,
          allowed_updates: ['message', 'callback_query'],
        }),
      });

      const result = await response.json();
      
      if (result.ok) {
        console.log(`✅ Telegram webhook configured: ${webhookUrl}`);
        this.webhookConfigured = true;
        return true;
      } else {
        console.error('❌ Failed to set Telegram webhook:', result.description);
        return false;
      }
    } catch (error) {
      console.error('❌ Error setting up Telegram webhook:', error);
      return false;
    }
  }

  async getWebhookInfo(): Promise<any> {
    try {
      const response = await fetch(`${TELEGRAM_API_BASE}/getWebhookInfo`);
      return await response.json();
    } catch (error) {
      console.error('Error getting webhook info:', error);
      return null;
    }
  }

  async sendMessage(chatId: string, text: string, options?: {
    parseMode?: 'HTML' | 'MarkdownV2';
    replyMarkup?: any;
  }): Promise<boolean> {
    try {
      const response = await fetch(`${TELEGRAM_API_BASE}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: options?.parseMode || 'HTML',
          reply_markup: options?.replyMarkup,
        }),
      });

      const result = await response.json();
      
      await this.logMessage({
        telegramChatId: chatId,
        direction: 'outgoing',
        messageType: 'notification',
        messageText: text,
        payload: result,
        status: result.ok ? 'sent' : 'failed',
        errorMessage: result.ok ? undefined : result.description,
      });

      return result.ok;
    } catch (error) {
      console.error('Telegram sendMessage error:', error);
      return false;
    }
  }

  async handleUpdate(update: TelegramUpdate): Promise<void> {
    if (update.message) {
      await this.handleMessage(update.message);
    } else if (update.callback_query) {
      await this.handleCallbackQuery(update.callback_query);
    }
  }

  private async handleMessage(message: TelegramMessage): Promise<void> {
    const chatId = message.chat.id.toString();
    const text = message.text || '';
    const telegramUserId = message.from.id.toString();

    await this.logMessage({
      telegramChatId: chatId,
      direction: 'incoming',
      messageType: 'command',
      messageText: text,
      payload: message,
      status: 'sent',
    });

    if (text.startsWith('/')) {
      await this.handleCommand(chatId, telegramUserId, text, message);
    } else {
      await this.handleNaturalLanguage(chatId, telegramUserId, text, message);
    }
  }

  private async handleCommand(chatId: string, telegramUserId: string, text: string, message: TelegramMessage): Promise<void> {
    const [command, ...args] = text.split(' ');
    const commandName = command.toLowerCase().replace('/', '');

    switch (commandName) {
      case 'start':
        await this.handleStart(chatId, telegramUserId, args, message);
        break;
      case 'link':
        await this.handleLink(chatId, telegramUserId, args, message);
        break;
      case 'unlink':
        await this.handleUnlink(chatId, telegramUserId);
        break;
      case 'tasks':
        await this.handleTasks(chatId, telegramUserId);
        break;
      case 'mytasks':
        await this.handleMyTasks(chatId, telegramUserId);
        break;
      case 'meetings':
        await this.handleMeetings(chatId, telegramUserId);
        break;
      case 'status':
        await this.handleStatus(chatId, telegramUserId);
        break;
      case 'help':
        await this.handleHelp(chatId, telegramUserId);
        break;
      case 'settings':
        await this.handleSettings(chatId, telegramUserId);
        break;
      case 'settimezone':
        if (args.length === 0) {
          await this.sendMessage(chatId, 
            `Please provide a timezone.\n\nExample: <code>/settimezone Asia/Dubai</code>\n\nCommon options: Asia/Dubai, Asia/Singapore, America/New_York, Europe/London`
          );
        } else {
          await this.handleSetTimezone(chatId, telegramUserId, args[0]);
        }
        break;
      default:
        await this.sendMessage(chatId, 
          `I don't recognize that command. Type /help to see available commands.`
        );
    }
  }

  private getManagerMenuKeyboard() {
    return {
      inline_keyboard: [
        [
          { text: '🎯 Dashboard', callback_data: 'mgr_dashboard' },
          { text: '✋ Approvals', callback_data: 'mgr_approvals' },
        ],
        [
          { text: '⚠️ Issues', callback_data: 'mgr_issues' },
          { text: '📊 Team Stats', callback_data: 'mgr_team_stats' },
        ],
        [
          { text: '📋 All Tasks', callback_data: 'mgr_all_tasks' },
          { text: '📅 Meetings', callback_data: 'menu_meetings' },
        ],
        [
          { text: '💬 Complaints', callback_data: 'mgr_complaints' },
          { text: '⚙️ Settings', callback_data: 'menu_settings' },
        ],
      ],
    };
  }

  private getEmployeeMenuKeyboard() {
    return {
      inline_keyboard: [
        [
          { text: '📋 My Tasks', callback_data: 'menu_tasks' },
          { text: '📅 Meetings', callback_data: 'menu_meetings' },
        ],
        [
          { text: '📊 My Status', callback_data: 'menu_status' },
          { text: '⚙️ Settings', callback_data: 'menu_settings' },
        ],
        [
          { text: '❓ Help', callback_data: 'menu_help' },
        ],
      ],
    };
  }

  private getMainMenuKeyboard(userRole?: string) {
    if (userRole && isManager(userRole)) {
      return this.getManagerMenuKeyboard();
    }
    return this.getEmployeeMenuKeyboard();
  }

  private getBackToMenuKeyboard() {
    return {
      inline_keyboard: [
        [{ text: '◀️ Back to Menu', callback_data: 'back_to_menu' }],
      ],
    };
  }

  private getApprovalActionsKeyboard(approvalId: string) {
    return {
      inline_keyboard: [
        [
          { text: '✅ Approve', callback_data: `approve_${approvalId}` },
          { text: '❌ Reject', callback_data: `reject_${approvalId}` },
        ],
        [
          { text: '👁️ Acknowledge', callback_data: `acknowledge_${approvalId}` },
          { text: '⏰ Defer', callback_data: `defer_${approvalId}` },
        ],
        [{ text: '◀️ Back to Approvals', callback_data: 'mgr_approvals' }],
      ],
    };
  }

  private async handleStart(chatId: string, telegramUserId: string, args: string[], message: TelegramMessage): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    
    if (linkedAccount) {
      const user = await db.select().from(users).where(eq(users.id, linkedAccount.userId)).limit(1);
      if (user.length > 0) {
        const userRole = user[0].role;
        const roleLabel = isManager(userRole) ? 'manager' : 'team member';
        
        await this.sendMessage(chatId,
          `👋 Welcome back, <b>${user[0].name}</b>!\n\n` +
          `I'm ARIA, your virtual ${roleLabel}. How can I help you today?\n\n` +
          `<i>Tap a button below or just type what you need!</i>`,
          { replyMarkup: this.getMainMenuKeyboard(userRole) }
        );
        return;
      }
    }

    if (args.length > 0 && args[0].startsWith('verify_')) {
      const token = args[0].replace('verify_', '');
      await this.verifyLinkToken(chatId, telegramUserId, token, message);
      return;
    }

    await this.sendMessage(chatId,
      `👋 Hello! I'm <b>ARIA</b>, your Al Basel Group virtual manager.\n\n` +
      `To get started, link your Telegram account:\n\n` +
      `1️⃣ Log in to Al Basel Group web app\n` +
      `2️⃣ Go to Profile → Connected Apps\n` +
      `3️⃣ Click "Connect Telegram" and copy the code\n` +
      `4️⃣ Send me: <code>/link YOUR_CODE</code>`
    );
  }

  private async handleLink(chatId: string, telegramUserId: string, args: string[], message: TelegramMessage): Promise<void> {
    if (args.length === 0) {
      await this.sendMessage(chatId,
        `To link your account, use:\n<code>/link YOUR_CODE</code>\n\nGet your code from Al Basel Group Settings → Integrations → Telegram`
      );
      return;
    }

    const token = args[0];
    try {
      await this.verifyLinkToken(chatId, telegramUserId, token, message);
    } catch (error) {
      console.error('Link verification error:', error);
      await this.sendMessage(chatId, `❌ An error occurred while linking your account. Please try again or contact support.`);
    }
  }

  private async verifyLinkToken(chatId: string, telegramUserId: string, token: string, message: TelegramMessage): Promise<void> {
    const pendingAccount = await db.select()
      .from(telegramAccounts)
      .where(
        and(
          eq(telegramAccounts.verificationToken, token),
          eq(telegramAccounts.status, 'pending'),
          gte(telegramAccounts.verificationExpiry, new Date())
        )
      )
      .limit(1);

    if (pendingAccount.length === 0) {
      await this.sendMessage(chatId,
        `❌ Invalid or expired link code. Please generate a new code from Al Basel Group Settings.`
      );
      return;
    }

    const existingAccount = await db.select()
      .from(telegramAccounts)
      .where(eq(telegramAccounts.telegramUserId, telegramUserId))
      .limit(1);

    if (existingAccount.length > 0 && existingAccount[0].id !== pendingAccount[0].id) {
      // Clean up the old account record to allow linking to the new one
      await db.delete(telegramAccounts).where(eq(telegramAccounts.id, existingAccount[0].id));
    }

    await db.update(telegramAccounts)
      .set({
        telegramUserId,
        telegramChatId: chatId,
        telegramUsername: message.from.username || null,
        telegramFirstName: message.from.first_name,
        status: 'active',
        verificationToken: null,
        verificationExpiry: null,
        linkedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(telegramAccounts.id, pendingAccount[0].id));

    const user = await db.select().from(users).where(eq(users.id, pendingAccount[0].userId)).limit(1);
    const userRole = user[0]?.role || 'Employee';
    const roleLabel = isManager(userRole) ? 'Manager' : user[0]?.name || 'there';
    
    await this.sendMessage(chatId,
      `✅ <b>Account linked successfully!</b>\n\n` +
      `Hello ${roleLabel}! I'm now connected to your Al Basel Group account.\n\n` +
      `I'll notify you about:\n` +
      `• 📋 New task assignments\n` +
      `• 📅 Meeting reminders\n` +
      `• 📢 Team announcements\n` +
      `• ⚠️ Important alerts\n\n` +
      `<i>Tap a button below or just tell me what you need!</i>`,
      { replyMarkup: this.getMainMenuKeyboard(userRole) }
    );
  }

  private async handleUnlink(chatId: string, telegramUserId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    
    if (!linkedAccount) {
      await this.sendMessage(chatId, `Your Telegram isn't linked to any Al Basel Group account.`);
      return;
    }

    await db.update(telegramAccounts)
      .set({ status: 'disabled', updatedAt: new Date() })
      .where(eq(telegramAccounts.id, linkedAccount.id));

    await this.sendMessage(chatId,
      `✅ Your Telegram has been unlinked from Al Basel Group.\n\nYou won't receive notifications anymore. Use /link to reconnect.`
    );
  }

  private async handleTasks(chatId: string, telegramUserId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    
    if (!linkedAccount) {
      await this.sendMessage(chatId, `Please link your account first using /start`);
      return;
    }

    const user = await db.select().from(users).where(eq(users.id, linkedAccount.userId)).limit(1);
    if (user.length === 0) return;

    const userRole = user[0].role;
    let userTasks;

    if (['Admin', 'Branch Manager', 'Coordinator', 'Organization Owner'].includes(userRole)) {
      userTasks = await db.select({ 
        id: tasks.id, title: tasks.title, description: tasks.description, assigneeId: tasks.assigneeId,
        assignerId: tasks.assignerId, departmentId: tasks.departmentId, type: tasks.type, difficulty: tasks.difficulty,
        salesAmount: tasks.salesAmount, salesAchieved: tasks.salesAchieved, salesApproved: tasks.salesApproved,
        salesPendingApproval: tasks.salesPendingApproval, priority: tasks.priority, status: tasks.status,
        dueDate: tasks.dueDate, rating: tasks.rating, feedback: tasks.feedback, completedAt: tasks.completedAt,
        approvedAt: tasks.approvedAt, isSelfCreated: tasks.isSelfCreated, createdAt: tasks.createdAt, updatedAt: tasks.updatedAt
      })
        .from(tasks)
        .innerJoin(users, eq(tasks.assignerId, users.id))
        .where(and(
          eq(users.organizationId, user[0].organizationId),
          eq(tasks.status, 'Pending')
        ))
        .orderBy(desc(tasks.dueDate))
        .limit(10);
    } else {
      userTasks = await db.select()
        .from(tasks)
        .where(and(
          eq(tasks.assigneeId, linkedAccount.userId),
          eq(tasks.status, 'Pending')
        ))
        .orderBy(desc(tasks.dueDate))
        .limit(10);
    }

    if (userTasks.length === 0) {
      await this.sendMessage(chatId, `✅ No pending tasks! You're all caught up.`, 
        { replyMarkup: this.getBackToMenuKeyboard() });
      return;
    }

    let message = `━━━━━━━━━━━━━━━━━━━━\n`;
    message += `    📋 <b>PENDING TASKS</b>\n`;
    message += `━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    userTasks.forEach((task, i) => {
      const dueDate = task.dueDate 
        ? new Date(task.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        : 'No date';
      const priority = this.getPriorityEmoji(task.priority);
      message += `${priority} <b>${task.title}</b>\n`;
      message += `   Due: ${dueDate}\n`;
      if (i < userTasks.length - 1) message += `\n`;
    });
    
    message += `\n────────────────────\n`;
    message += `<i>${userTasks.length} tasks pending</i>`;

    await this.sendMessage(chatId, message, { replyMarkup: this.getBackToMenuKeyboard() });
  }

  private async handleMyTasks(chatId: string, telegramUserId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    
    if (!linkedAccount) {
      await this.sendMessage(chatId, `Please link your account first using /start`);
      return;
    }

    const userTasks = await db.select()
      .from(tasks)
      .where(and(
        eq(tasks.assigneeId, linkedAccount.userId),
        eq(tasks.status, 'Pending')
      ))
      .orderBy(desc(tasks.dueDate))
      .limit(10);

    if (userTasks.length === 0) {
      await this.sendMessage(chatId, `✅ You have no pending tasks!`,
        { replyMarkup: this.getBackToMenuKeyboard() });
      return;
    }

    let message = `━━━━━━━━━━━━━━━━━━━━\n`;
    message += `      📋 <b>MY TASKS</b>\n`;
    message += `━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    userTasks.forEach((task, i) => {
      const dueDate = task.dueDate 
        ? new Date(task.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        : 'No date';
      const priority = this.getPriorityEmoji(task.priority);
      message += `${priority} <b>${task.title}</b>\n`;
      message += `   Due: ${dueDate}\n`;
      if (i < userTasks.length - 1) message += `\n`;
    });
    
    message += `\n────────────────────\n`;
    message += `<i>${userTasks.length} tasks assigned to you</i>`;

    await this.sendMessage(chatId, message, { replyMarkup: this.getBackToMenuKeyboard() });
  }

  private async handleMeetings(chatId: string, telegramUserId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    
    if (!linkedAccount) {
      await this.sendMessage(chatId, `Please link your account first using /start`);
      return;
    }

    const upcomingMeetings = await db.select()
      .from(meetings)
      .where(gte(meetings.startTime, new Date()))
      .orderBy(meetings.startTime)
      .limit(5);

    if (upcomingMeetings.length === 0) {
      await this.sendMessage(chatId, `📅 No upcoming meetings scheduled.`,
        { replyMarkup: this.getBackToMenuKeyboard() });
      return;
    }

    // Get user's timezone preference
    let userTimezone = 'UTC';
    try {
      const linkedAccount = await this.getLinkedAccount(telegramUserId);
      if (linkedAccount) {
        const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.userId, linkedAccount.userId)).limit(1);
        const prefs = profile?.preferences as any;
        if (prefs?.timezone) {
          userTimezone = prefs.timezone;
        }
      }
    } catch (e) {
      // Use UTC if can't get timezone
    }

    let message = `━━━━━━━━━━━━━━━━━━━━\n`;
    message += `    📅 <b>UPCOMING MEETINGS</b>\n`;
    message += `━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    upcomingMeetings.forEach((meeting, i) => {
      const startTime = new Date(meeting.startTime);
      // Format using user's timezone
      const date = formatInTimeZone(startTime, userTimezone, 'EEE, MMM d');
      const time = formatInTimeZone(startTime, userTimezone, 'h:mm a');
      message += `<b>${meeting.title}</b>\n`;
      message += `   📆 ${date} · ${time}\n`;
      if (i < upcomingMeetings.length - 1) message += `\n`;
    });
    
    // Show timezone info
    message += `\n<i>Times shown in ${userTimezone}</i>`;

    await this.sendMessage(chatId, message, { replyMarkup: this.getBackToMenuKeyboard() });
  }

  private async handleStatus(chatId: string, telegramUserId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    
    if (!linkedAccount) {
      await this.sendMessage(chatId, `Please link your account first using /start`);
      return;
    }

    const user = await db.select().from(users).where(eq(users.id, linkedAccount.userId)).limit(1);
    if (user.length === 0) return;

    const pendingTasks = await db.select()
      .from(tasks)
      .where(and(
        eq(tasks.assigneeId, linkedAccount.userId),
        eq(tasks.status, 'Pending')
      ));

    const completedTasks = await db.select()
      .from(tasks)
      .where(and(
        eq(tasks.assigneeId, linkedAccount.userId),
        eq(tasks.status, 'Completed')
      ));

    let statusMessage = `━━━━━━━━━━━━━━━━━━━━\n`;
    statusMessage += `      📊 <b>MY STATUS</b>\n`;
    statusMessage += `━━━━━━━━━━━━━━━━━━━━\n\n`;
    statusMessage += `<b>${user[0].name}</b>\n`;
    statusMessage += `${user[0].role}\n\n`;
    statusMessage += `<b>Task Summary</b>\n`;
    statusMessage += `┌─────────────────────\n`;
    statusMessage += `│ ⏳ Pending    <b>${pendingTasks.length}</b>\n`;
    statusMessage += `│ ✅ Completed  <b>${completedTasks.length}</b>\n`;
    statusMessage += `└─────────────────────\n\n`;
    statusMessage += `<i>Keep up the great work!</i> 💪`;
    
    await this.sendMessage(chatId, statusMessage, { replyMarkup: this.getBackToMenuKeyboard() });
  }

  private async handleSettings(chatId: string, telegramUserId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    
    if (!linkedAccount) {
      await this.sendMessage(chatId, `Please link your account first using /start`);
      return;
    }

    const prefs = linkedAccount.notificationPrefs as any || {};
    
    // Fetch user's timezone preference
    let userTimezone = 'Not set (defaults to UTC)';
    try {
      const profile = await db.select({ preferences: userProfiles.preferences })
        .from(userProfiles)
        .where(eq(userProfiles.userId, linkedAccount.userId))
        .limit(1);
      if (profile.length > 0 && profile[0].preferences) {
        const profilePrefs = profile[0].preferences as Record<string, any>;
        if (profilePrefs.timezone) {
          userTimezone = profilePrefs.timezone;
        }
      }
    } catch (e) {
      // Ignore errors fetching timezone
    }

    await this.sendMessage(chatId,
      `⚙️ <b>Settings</b>\n\n` +
      `<b>Timezone:</b> ${userTimezone}\n` +
      `<i>Set with:</i> <code>/settimezone Asia/Dubai</code>\n\n` +
      `<b>Notifications:</b>\n` +
      `📋 Tasks: ${prefs.tasks !== false ? '✅ On' : '❌ Off'}\n` +
      `📅 Meetings: ${prefs.meetings !== false ? '✅ On' : '❌ Off'}\n` +
      `📢 Announcements: ${prefs.announcements !== false ? '✅ On' : '❌ Off'}\n` +
      `⚠️ Burnout alerts: ${prefs.burnout !== false ? '✅ On' : '❌ Off'}\n` +
      `✋ Approvals: ${prefs.approvals !== false ? '✅ On' : '❌ Off'}`,
      { replyMarkup: this.getBackToMenuKeyboard() }
    );
  }

  private async handleSetTimezone(chatId: string, telegramUserId: string, timezone: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    
    if (!linkedAccount) {
      await this.sendMessage(chatId, `Please link your account first using /start`);
      return;
    }

    // Validate timezone format
    const validTimezones = [
      'UTC', 'GMT',
      'America/New_York', 'America/Los_Angeles', 'America/Chicago', 'America/Denver',
      'America/Toronto', 'America/Vancouver', 'America/Mexico_City', 'America/Sao_Paulo',
      'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Moscow', 'Europe/Istanbul',
      'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Hong_Kong', 'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Seoul',
      'Asia/Jakarta', 'Asia/Manila', 'Asia/Bangkok', 'Asia/Karachi', 'Asia/Riyadh', 'Asia/Jerusalem',
      'Australia/Sydney', 'Australia/Melbourne', 'Australia/Perth',
      'Africa/Cairo', 'Africa/Lagos', 'Africa/Johannesburg',
      'Pacific/Auckland', 'Pacific/Fiji', 'Pacific/Honolulu'
    ];

    // Check if the input is a common abbreviation and convert it
    const abbreviations: Record<string, string> = {
      'EST': 'America/New_York', 'EDT': 'America/New_York',
      'CST': 'America/Chicago', 'CDT': 'America/Chicago',
      'MST': 'America/Denver', 'MDT': 'America/Denver',
      'PST': 'America/Los_Angeles', 'PDT': 'America/Los_Angeles',
      'GMT': 'Europe/London', 'BST': 'Europe/London',
      'CET': 'Europe/Paris', 'CEST': 'Europe/Paris',
      'IST': 'Asia/Kolkata',
      'JST': 'Asia/Tokyo',
      'SGT': 'Asia/Singapore',
      'GST': 'Asia/Dubai',
      'AEST': 'Australia/Sydney', 'AEDT': 'Australia/Sydney',
    };

    let normalizedTimezone = abbreviations[timezone.toUpperCase()] || timezone;
    
    // Check if it's valid or close to valid
    const isValid = validTimezones.includes(normalizedTimezone) || 
                    validTimezones.some(tz => tz.toLowerCase() === normalizedTimezone.toLowerCase());
    
    if (!isValid) {
      await this.sendMessage(chatId,
        `❌ Invalid timezone: "${timezone}"\n\n` +
        `<b>Common timezones:</b>\n` +
        `• Asia/Dubai, Asia/Singapore, Asia/Tokyo\n` +
        `• Europe/London, Europe/Paris, Europe/Berlin\n` +
        `• America/New_York, America/Los_Angeles\n` +
        `• Australia/Sydney\n\n` +
        `Or use abbreviations: EST, PST, GMT, IST, GST, SGT, JST`,
        { replyMarkup: this.getBackToMenuKeyboard() }
      );
      return;
    }

    // Case-correct the timezone
    const correctCase = validTimezones.find(tz => tz.toLowerCase() === normalizedTimezone.toLowerCase()) || normalizedTimezone;

    try {
      // Update or create user profile with timezone preference
      const existingProfile = await db.select()
        .from(userProfiles)
        .where(eq(userProfiles.userId, linkedAccount.userId))
        .limit(1);

      const user = await db.select({ organizationId: users.organizationId })
        .from(users)
        .where(eq(users.id, linkedAccount.userId))
        .limit(1);

      if (existingProfile.length > 0) {
        // Update existing profile
        const currentPrefs = existingProfile[0].preferences as Record<string, any> || {};
        await db.update(userProfiles)
          .set({ 
            preferences: { ...currentPrefs, timezone: correctCase },
            updatedAt: new Date()
          })
          .where(eq(userProfiles.userId, linkedAccount.userId));
      } else if (user.length > 0) {
        // Create new profile
        await db.insert(userProfiles).values({
          userId: linkedAccount.userId,
          organizationId: user[0].organizationId!,
          preferences: { timezone: correctCase }
        });
      }

      await this.sendMessage(chatId,
        `✅ Timezone set to <b>${correctCase}</b>\n\n` +
        `All meetings and tasks will now use your local time when scheduled via Telegram.`,
        { replyMarkup: this.getBackToMenuKeyboard() }
      );
    } catch (error) {
      console.error('[Telegram] Failed to set timezone:', error);
      await this.sendMessage(chatId,
        `❌ Failed to save timezone. Please try again later.`,
        { replyMarkup: this.getBackToMenuKeyboard() }
      );
    }
  }

  private async handleHelp(chatId: string, telegramUserId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    const isLinked = !!linkedAccount;

    let helpMessage = `🤖 <b>ARIA - Your Virtual Manager</b>\n\n`;
    
    if (!isLinked) {
      helpMessage += `<i>Link your account to unlock all features.</i>\n\n`;
      helpMessage += `Use <code>/link YOUR_CODE</code> to connect.`;
    } else {
      helpMessage += `<b>How to use:</b>\n`;
      helpMessage += `• Tap the menu buttons to navigate\n`;
      helpMessage += `• Or just type what you need naturally!\n\n`;
      helpMessage += `<b>Examples:</b>\n`;
      helpMessage += `• "Show my tasks"\n`;
      helpMessage += `• "What meetings do I have?"\n`;
      helpMessage += `• "How am I doing?"\n\n`;
      helpMessage += `I'm here to help you stay productive! 🚀`;
    }

    await this.sendMessage(chatId, helpMessage, { replyMarkup: this.getBackToMenuKeyboard() });
  }

  private async handleNaturalLanguage(chatId: string, telegramUserId: string, text: string, message: TelegramMessage): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    
    if (!linkedAccount) {
      await this.sendMessage(chatId, 
        `I'd love to help, but your account isn't linked yet.\n\nUse /start to get started!`
      );
      return;
    }

    const user = await db.select().from(users).where(eq(users.id, linkedAccount.userId)).limit(1);
    if (user.length === 0) return;

    const lowerText = text.toLowerCase();
    const userRole = user[0].role;

    // Quick navigation keywords - only for explicit view requests
    if (lowerText === 'menu' || lowerText === 'back' || lowerText === 'main menu') {
      await this.showMainMenu(chatId, telegramUserId);
      return;
    }
    if (lowerText === 'help') {
      await this.handleHelp(chatId, telegramUserId);
      return;
    }
    if (lowerText === 'dashboard' && isManager(userRole)) {
      await this.handleManagerDashboard(chatId, telegramUserId);
      return;
    }
    if (lowerText === 'approvals' && isManager(userRole)) {
      await this.handleManagerApprovals(chatId, telegramUserId);
      return;
    }

    // Use the full ARIA 360 service for command processing
    // This enables actual action execution: create tasks, schedule meetings, add leads, etc.
    try {
      // Fetch user's timezone preference from profile (same as web app uses browser timezone)
      let userTimezone = 'UTC';
      try {
        const profile = await db.select({ preferences: userProfiles.preferences })
          .from(userProfiles)
          .where(eq(userProfiles.userId, linkedAccount.userId))
          .limit(1);
        if (profile.length > 0 && profile[0].preferences) {
          const prefs = profile[0].preferences as Record<string, any>;
          if (prefs.timezone) {
            userTimezone = prefs.timezone;
          }
        }
      } catch (profileError) {
        console.log('[Telegram] Could not fetch user timezone, using UTC');
      }

      const ariaContext = {
        userId: linkedAccount.userId,
        organizationId: user[0].organizationId,
        userRole: userRole,
        branchId: user[0].branchId,
        departmentId: user[0].departmentId,
        timezone: userTimezone
      };

      console.log(`[Telegram ARIA] Processing: "${text.slice(0, 50)}..." for user ${user[0].name} (TZ: ${userTimezone})`);
      
      // Get conversation history for this user to maintain context
      const conversationHistory = this.getConversationHistory(linkedAccount.userId);
      const formattedHistory = this.formatConversationForAria(conversationHistory);
      
      // Add current user message to history
      this.addToConversationHistory(linkedAccount.userId, 'user', text);
      
      // Use handleAriaMessage - the full ARIA command processor with function calling
      // Pass conversation history for context awareness
      const result = await aria360Service.handleAriaMessage(ariaContext, text, formattedHistory);
      
      // Format response for Telegram (strip any remaining markdown)
      let telegramResponse = result.response
        .replace(/\*\*/g, '')
        .replace(/\*/g, '')
        .replace(/#{1,6}\s/g, '')
        .replace(/`/g, '')
        .trim();

      // Add action confirmation indicator if an action was taken
      if (result.actionTaken && result.entityCreated) {
        telegramResponse = `✅ ${telegramResponse}`;
      }
      
      // Store ARIA's response in conversation history
      this.addToConversationHistory(linkedAccount.userId, 'assistant', telegramResponse);

      // Build keyboard based on message type
      let keyboard;
      if (result.actionTaken) {
        // After an action, show relevant next steps
        keyboard = {
          inline_keyboard: [
            [
              { text: '📋 View My Tasks', callback_data: 'menu_tasks' },
              { text: '📅 View Meetings', callback_data: 'menu_meetings' }
            ],
            [{ text: '🏠 Main Menu', callback_data: 'back_to_menu' }]
          ]
        };
      } else {
        keyboard = this.getMainMenuKeyboard(userRole);
      }

      await this.sendMessage(chatId, telegramResponse, { replyMarkup: keyboard });
      
      // Log the ARIA Telegram action
      try {
        await db.insert(ariaActionLogs).values({
          organizationId: user[0].organizationId,
          initiatedBy: linkedAccount.userId,
          actionType: result.actionTaken ? 'telegram_command' : 'telegram_chat',
          actionCategory: result.actionTaken ? 'tasks' : 'conversation',
          description: `Telegram: ${text.slice(0, 100)}`,
          inputData: {
            input: text,
            channel: 'telegram'
          },
          outputData: {
            response: result.response.slice(0, 500),
            actionTaken: result.actionTaken,
            entityCreated: result.entityCreated,
            messageType: result.messageType
          }
        });
      } catch (logError) {
        console.error('[Telegram ARIA] Failed to log action:', logError);
      }

    } catch (error) {
      console.error('[Telegram ARIA] Error processing command:', error);
      await this.sendMessage(chatId,
        `I had trouble processing that request. Could you try again or tap a button below?`,
        { replyMarkup: this.getMainMenuKeyboard(userRole) }
      );
    }
  }

  private async handleCallbackQuery(callbackQuery: any): Promise<void> {
    const chatId = callbackQuery.message?.chat.id.toString();
    const telegramUserId = callbackQuery.from.id.toString();
    const data = callbackQuery.data;

    if (!chatId || !data) return;

    try {
      await fetch(`${TELEGRAM_API_BASE}/answerCallbackQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callback_query_id: callbackQuery.id }),
      });

      // Employee menu actions
      if (data === 'menu_tasks') {
        await this.handleTasks(chatId, telegramUserId);
      } else if (data === 'menu_meetings') {
        await this.handleMeetings(chatId, telegramUserId);
      } else if (data === 'menu_status') {
        await this.handleStatus(chatId, telegramUserId);
      } else if (data === 'menu_settings') {
        await this.handleSettings(chatId, telegramUserId);
      } else if (data === 'menu_help') {
        await this.handleHelp(chatId, telegramUserId);
      } else if (data === 'back_to_menu') {
        await this.showMainMenu(chatId, telegramUserId);
      }
      // Manager menu actions
      else if (data === 'mgr_dashboard') {
        await this.handleManagerDashboard(chatId, telegramUserId);
      } else if (data === 'mgr_approvals') {
        await this.handleManagerApprovals(chatId, telegramUserId);
      } else if (data === 'mgr_issues') {
        await this.handleManagerIssues(chatId, telegramUserId);
      } else if (data === 'mgr_team_stats') {
        await this.handleTeamStats(chatId, telegramUserId);
      } else if (data === 'mgr_all_tasks') {
        await this.handleAllTasks(chatId, telegramUserId);
      } else if (data === 'mgr_complaints') {
        await this.handleComplaints(chatId, telegramUserId);
      }
      // Approval actions
      else if (data.startsWith('approve_')) {
        await this.handleApprovalAction(chatId, telegramUserId, data.replace('approve_', ''), 'approved');
      } else if (data.startsWith('reject_')) {
        await this.handleApprovalAction(chatId, telegramUserId, data.replace('reject_', ''), 'rejected');
      } else if (data.startsWith('acknowledge_')) {
        await this.handleApprovalAction(chatId, telegramUserId, data.replace('acknowledge_', ''), 'acknowledged');
      } else if (data.startsWith('defer_')) {
        await this.handleApprovalAction(chatId, telegramUserId, data.replace('defer_', ''), 'deferred');
      }
      // View specific approval detail
      else if (data.startsWith('view_approval_')) {
        await this.handleViewApproval(chatId, telegramUserId, data.replace('view_approval_', ''));
      }
      // Work assignment actions
      else if (data.startsWith('work_accept_')) {
        await this.handleWorkAssignmentAction(chatId, telegramUserId, data.replace('work_accept_', ''), 'accept');
      } else if (data.startsWith('work_decline_')) {
        await this.handleWorkAssignmentAction(chatId, telegramUserId, data.replace('work_decline_', ''), 'decline');
      }
    } catch (error) {
      console.error('Error handling callback query:', error);
    }
  }

  private async handleWorkAssignmentAction(chatId: string, telegramUserId: string, engagementId: string, action: 'accept' | 'decline'): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    if (!linkedAccount) {
      await this.sendMessage(chatId, `Please link your account first using /start`);
      return;
    }

    try {
      // First, fetch the full engagement/conversation object
      const [engagement] = await db
        .select()
        .from(ariaEmployeeEngagements)
        .where(
          and(
            eq(ariaEmployeeEngagements.id, engagementId),
            eq(ariaEmployeeEngagements.employeeId, linkedAccount.userId)
          )
        )
        .limit(1);

      if (!engagement) {
        await this.sendMessage(chatId, 
          `This work assignment may have already been processed. Please check your work panel.`,
          { replyMarkup: this.getBackToMenuKeyboard() }
        );
        return;
      }

      const { AriaAutonomyService } = await import('./ariaAutonomyService');
      const ariaAutonomy = new AriaAutonomyService();

      if (action === 'accept') {
        const result = await ariaAutonomy.acceptWorkAssignment(engagement, linkedAccount.userId);
        if (result?.alreadyTaken) {
          // Task was already claimed by someone else
          await this.sendMessage(chatId, 
            `⚡ <b>Already reassigned!</b>\n\nThis task was just claimed by another colleague. No action needed from you. Thanks for your willingness to help! 🙏`,
            { replyMarkup: this.getBackToMenuKeyboard() }
          );
        } else if (result && result.nextStep !== 'error') {
          await this.sendMessage(chatId, 
            `✅ <b>Thank you!</b>\n\nI've assigned this task to you. Check your work panel to see it in your task list.\n\nGood luck! 💪`,
            { replyMarkup: this.getBackToMenuKeyboard() }
          );
        } else {
          await this.sendMessage(chatId, 
            `Sorry, I couldn't process that. The task may have already been assigned. Please check your work panel.`,
            { replyMarkup: this.getBackToMenuKeyboard() }
          );
        }
      } else {
        const result = await ariaAutonomy.declineWorkAssignment(engagement, linkedAccount.userId, 'occupied');
        if (result && result.nextStep !== 'error') {
          await this.sendMessage(chatId, 
            `👍 <b>No problem!</b>\n\nI'll let them know you're unavailable and find someone else to help.`,
            { replyMarkup: this.getBackToMenuKeyboard() }
          );
        } else {
          await this.sendMessage(chatId, 
            `I couldn't process that request. Please try again or check your work panel.`,
            { replyMarkup: this.getBackToMenuKeyboard() }
          );
        }
      }
    } catch (error) {
      console.error('[Telegram] Error handling work assignment action:', error);
      await this.sendMessage(chatId, 
        `Something went wrong. Please try again or use the web app.`,
        { replyMarkup: this.getBackToMenuKeyboard() }
      );
    }
  }

  private async showMainMenu(chatId: string, telegramUserId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    if (!linkedAccount) return;

    const user = await db.select().from(users).where(eq(users.id, linkedAccount.userId)).limit(1);
    if (user.length === 0) return;
    
    await this.sendMessage(chatId,
      `How can I help you, ${user[0].name || 'there'}?\n\n<i>Tap a button or just type what you need!</i>`,
      { replyMarkup: this.getMainMenuKeyboard(user[0].role) }
    );
  }

  // ==================== MANAGER HANDLERS ====================

  private async handleManagerDashboard(chatId: string, telegramUserId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    if (!linkedAccount) return;

    const user = await db.select().from(users).where(eq(users.id, linkedAccount.userId)).limit(1);
    if (user.length === 0 || !isManager(user[0].role)) {
      await this.sendMessage(chatId, `This view is for managers only.`);
      return;
    }

    const orgId = user[0].organizationId;
    
    // Get pending approvals count
    const pendingApprovals = await db.select({ count: count() })
      .from(ariaApprovalQueue)
      .where(and(
        eq(ariaApprovalQueue.organizationId, orgId),
        eq(ariaApprovalQueue.status, 'pending')
      ));

    // Get overdue tasks count
    const overdueTasks = await db.select({ count: count() })
      .from(tasks)
      .innerJoin(users, eq(tasks.assignerId, users.id))
      .where(and(
        eq(users.organizationId, orgId),
        lt(tasks.dueDate, new Date()),
        or(eq(tasks.status, 'Pending'), eq(tasks.status, 'In Progress'))
      ));

    // Get high workload users
    const overloadedUsers = await db.select()
      .from(ariaEmployeeProfiles)
      .where(and(
        eq(ariaEmployeeProfiles.organizationId, orgId),
        eq(ariaEmployeeProfiles.availabilityStatus, 'overloaded')
      ));

    // Pending complaints count - placeholder (complaints managed in web app)
    const pendingComplaintsCount = 0;

    // Get team size
    const teamSize = await db.select({ count: count() })
      .from(users)
      .where(eq(users.organizationId, orgId));

    // Get pending tasks
    const pendingTasksCount = await db.select({ count: count() })
      .from(tasks)
      .innerJoin(users, eq(tasks.assignerId, users.id))
      .where(and(
        eq(users.organizationId, orgId),
        eq(tasks.status, 'Pending')
      ));

    // Get upcoming meetings today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todayMeetings = await db.select({ count: count() })
      .from(meetings)
      .where(and(
        eq(meetings.organizationId, orgId),
        gte(meetings.startTime, today),
        lt(meetings.startTime, tomorrow)
      ));

    let message = `🎯 <b>Manager Dashboard</b>\n\n`;
    
    // Urgent items first
    const urgentItems: string[] = [];
    if (pendingApprovals[0].count > 0) urgentItems.push(`✋ ${pendingApprovals[0].count} approvals waiting`);
    if (overdueTasks[0].count > 0) urgentItems.push(`⚠️ ${overdueTasks[0].count} overdue tasks`);
    if (overloadedUsers.length > 0) urgentItems.push(`🔥 ${overloadedUsers.length} team members overloaded`);
    if (pendingComplaintsCount > 0) urgentItems.push(`💬 ${pendingComplaintsCount} pending complaints`);
    
    if (urgentItems.length > 0) {
      message += `<b>⚡ Needs Attention:</b>\n`;
      urgentItems.forEach(item => message += `  ${item}\n`);
      message += `\n`;
    } else {
      message += `✅ <i>All clear! No urgent issues.</i>\n\n`;
    }

    message += `<b>📊 Quick Stats:</b>\n`;
    message += `  👥 Team size: ${teamSize[0].count}\n`;
    message += `  📋 Pending tasks: ${pendingTasksCount[0].count}\n`;
    message += `  📅 Meetings today: ${todayMeetings[0].count}\n`;

    await this.sendMessage(chatId, message, { replyMarkup: this.getManagerMenuKeyboard() });
  }

  private async handleManagerApprovals(chatId: string, telegramUserId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    if (!linkedAccount) return;

    const user = await db.select().from(users).where(eq(users.id, linkedAccount.userId)).limit(1);
    if (user.length === 0) return;

    const orgId = user[0].organizationId;

    const pendingApprovals = await db.select()
      .from(ariaApprovalQueue)
      .where(and(
        eq(ariaApprovalQueue.organizationId, orgId),
        eq(ariaApprovalQueue.status, 'pending')
      ))
      .orderBy(desc(ariaApprovalQueue.createdAt))
      .limit(5);

    if (pendingApprovals.length === 0) {
      await this.sendMessage(chatId, 
        `✅ <b>No Pending Approvals</b>\n\nYou're all caught up! No actions need your approval right now.`,
        { replyMarkup: this.getBackToMenuKeyboard() }
      );
      return;
    }

    let message = `━━━━━━━━━━━━━━━━━━━━\n`;
    message += `   ✋ <b>PENDING APPROVALS</b>\n`;
    message += `━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    const buttons: any[][] = [];
    
    pendingApprovals.forEach((approval, i) => {
      const urgencyIcon = approval.urgency === 'critical' ? '🔴' : 
                          approval.urgency === 'high' ? '🟠' : '🟢';
      const typeLabel = approval.requestType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      
      message += `${urgencyIcon} <b>${approval.title}</b>\n`;
      message += `├ Type: ${typeLabel}\n`;
      if (approval.ariaReasoning) {
        const shortReason = approval.ariaReasoning.length > 50 
          ? approval.ariaReasoning.slice(0, 50) + '...' 
          : approval.ariaReasoning;
        message += `└ <i>${shortReason}</i>\n`;
      } else {
        message += `└ Awaiting your decision\n`;
      }
      message += `\n`;

      buttons.push([{ text: `${i + 1}. ${approval.title.slice(0, 25)}${approval.title.length > 25 ? '...' : ''}`, callback_data: `view_approval_${approval.id}` }]);
    });

    message += `────────────────────\n`;
    message += `<i>Tap an item to view details</i>`;

    buttons.push([{ text: '◀️ Back to Menu', callback_data: 'back_to_menu' }]);

    await this.sendMessage(chatId, message, { replyMarkup: { inline_keyboard: buttons } });
  }

  private async handleViewApproval(chatId: string, telegramUserId: string, approvalId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    if (!linkedAccount) return;

    const approval = await db.select()
      .from(ariaApprovalQueue)
      .where(eq(ariaApprovalQueue.id, approvalId))
      .limit(1);

    if (approval.length === 0) {
      await this.sendMessage(chatId, `Approval not found.`, { replyMarkup: this.getBackToMenuKeyboard() });
      return;
    }

    const a = approval[0];
    const urgencyLabel = a.urgency === 'critical' ? '🔴 Critical' : 
                        a.urgency === 'high' ? '🟠 High' : '🟢 Normal';
    const typeLabel = a.requestType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

    let message = `━━━━━━━━━━━━━━━━━━━━\n`;
    message += `   ✋ <b>APPROVAL REQUEST</b>\n`;
    message += `━━━━━━━━━━━━━━━━━━━━\n\n`;
    message += `<b>${a.title}</b>\n\n`;
    message += `┌─────────────────────\n`;
    message += `│ Type:    ${typeLabel}\n`;
    message += `│ Urgency: ${urgencyLabel}\n`;
    message += `└─────────────────────\n\n`;
    message += `<b>Details</b>\n`;
    message += `${a.description}\n\n`;
    
    if (a.ariaReasoning) {
      message += `<b>ARIA's Analysis</b>\n`;
      message += `<i>${a.ariaReasoning}</i>\n\n`;
    }
    
    message += `────────────────────\n`;
    message += `<i>Choose an action below</i>`;

    await this.sendMessage(chatId, message, { replyMarkup: this.getApprovalActionsKeyboard(approvalId) });
  }

  private async handleApprovalAction(chatId: string, telegramUserId: string, approvalId: string, action: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    if (!linkedAccount) return;

    const user = await db.select().from(users).where(eq(users.id, linkedAccount.userId)).limit(1);
    if (user.length === 0) return;

    try {
      const context = {
        userId: linkedAccount.userId,
        organizationId: user[0].organizationId,
        userRole: user[0].role,
        branchId: user[0].branchId,
        departmentId: user[0].departmentId
      };

      let resultMessage = '';
      let nextStepsMessage = '';

      if (action === 'acknowledged') {
        // Use the proper acknowledgement handler with next steps
        const result = await aria360Service.processAcknowledgement(context, approvalId, 'Acknowledged via Telegram');
        resultMessage = result.message;
        if (result.nextSteps && result.nextSteps.length > 0) {
          nextStepsMessage = '\n\n<b>Suggested Next Steps:</b>\n' + result.nextSteps.map((s, i) => `${i + 1}. ${s}`).join('\n');
        }
      } else if (action === 'approved' || action === 'rejected') {
        const approved = action === 'approved';
        const result = await aria360Service.processApproval(context, approvalId, approved, `${action} via Telegram`);
        resultMessage = result.message;
      } else {
        // Deferred - just update status back to pending
        await db.update(ariaApprovalQueue)
          .set({
            status: 'pending',
            respondedAt: new Date(),
            respondedBy: linkedAccount.userId,
            responseNote: 'Deferred via Telegram',
            updatedAt: new Date()
          })
          .where(eq(ariaApprovalQueue.id, approvalId));
        resultMessage = 'Request deferred. It will remain in your pending items.';
      }

      const actionEmoji = action === 'approved' ? '✅' : 
                          action === 'rejected' ? '❌' : 
                          action === 'acknowledged' ? '👁️' : '⏰';

      await this.sendMessage(chatId,
        `${actionEmoji} <b>Action ${action.charAt(0).toUpperCase() + action.slice(1)}</b>\n\n` +
        `${resultMessage}${nextStepsMessage}`,
        { replyMarkup: { inline_keyboard: [[{ text: '◀️ View More Approvals', callback_data: 'mgr_approvals' }], [{ text: '🏠 Main Menu', callback_data: 'back_to_menu' }]] } }
      );
    } catch (error) {
      console.error('Error handling approval action:', error);
      await this.sendMessage(chatId, `Something went wrong. Please try again.`);
    }
  }

  private async handleManagerIssues(chatId: string, telegramUserId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    if (!linkedAccount) {
      await this.sendMessage(chatId, `Please link your account first using /start <token> from Settings > Connected Apps.`);
      return;
    }

    const user = await db.select().from(users).where(eq(users.id, linkedAccount.userId)).limit(1);
    if (user.length === 0) {
      await this.sendMessage(chatId, `Could not find your user account. Please re-link your Telegram.`);
      return;
    }

    const orgId = user[0].organizationId;

    // Get overdue tasks
    const overdueTasks = await db.select({ 
      id: tasks.id, title: tasks.title, description: tasks.description, assigneeId: tasks.assigneeId,
      assignerId: tasks.assignerId, status: tasks.status, dueDate: tasks.dueDate, priority: tasks.priority
    })
      .from(tasks)
      .innerJoin(users, eq(tasks.assignerId, users.id))
      .where(and(
        eq(users.organizationId, orgId),
        lt(tasks.dueDate, new Date()),
        or(eq(tasks.status, 'Pending'), eq(tasks.status, 'In Progress'))
      ))
      .limit(5);

    // Get overloaded team members
    const overloadedUsers = await db.select()
      .from(ariaEmployeeProfiles)
      .innerJoin(users, eq(ariaEmployeeProfiles.userId, users.id))
      .where(and(
        eq(ariaEmployeeProfiles.organizationId, orgId),
        eq(ariaEmployeeProfiles.availabilityStatus, 'overloaded')
      ))
      .limit(5);

    // Get recent ARIA alerts
    const recentAlerts = await db.select()
      .from(ariaActionLogs)
      .where(and(
        eq(ariaActionLogs.organizationId, orgId),
        eq(ariaActionLogs.actionCategory, 'alerts')
      ))
      .orderBy(desc(ariaActionLogs.createdAt))
      .limit(3);

    let message = `━━━━━━━━━━━━━━━━━━━━\n`;
    message += `     ⚠️ <b>ISSUES & ALERTS</b>\n`;
    message += `━━━━━━━━━━━━━━━━━━━━\n\n`;
    let hasIssues = false;

    if (overdueTasks.length > 0) {
      hasIssues = true;
      message += `<b>📋 Overdue Tasks</b>\n`;
      message += `┌─────────────────────\n`;
      overdueTasks.forEach((task) => {
        const daysOverdue = Math.floor((Date.now() - new Date(task.dueDate!).getTime()) / (1000 * 60 * 60 * 24));
        message += `│ ${task.title.slice(0, 25)}${task.title.length > 25 ? '...' : ''}\n`;
        message += `│   <i>${daysOverdue} days overdue</i>\n`;
      });
      message += `└─────────────────────\n\n`;
    }

    if (overloadedUsers.length > 0) {
      hasIssues = true;
      message += `<b>🔥 Overloaded Members</b>\n`;
      message += `┌─────────────────────\n`;
      overloadedUsers.forEach((u) => {
        message += `│ ${u.users.name}\n`;
        message += `│   ${u.aria_employee_profiles.currentWorkload} active tasks\n`;
      });
      message += `└─────────────────────\n\n`;
    }

    if (recentAlerts.length > 0) {
      hasIssues = true;
      message += `<b>🔔 Recent Detections</b>\n`;
      recentAlerts.forEach((alert) => {
        message += `• ${alert.description.slice(0, 45)}...\n`;
      });
      message += `\n`;
    }

    if (!hasIssues) {
      message += `✅ <b>All Clear</b>\n\n`;
      message += `No issues detected. Your team is doing great!`;
    }

    await this.sendMessage(chatId, message, { replyMarkup: this.getBackToMenuKeyboard() });
  }

  private async handleTeamStats(chatId: string, telegramUserId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    if (!linkedAccount) {
      await this.sendMessage(chatId, `Please link your account first using /start <token> from Settings > Connected Apps.`);
      return;
    }

    const user = await db.select().from(users).where(eq(users.id, linkedAccount.userId)).limit(1);
    if (user.length === 0) {
      await this.sendMessage(chatId, `Could not find your user account. Please re-link your Telegram.`);
      return;
    }

    const orgId = user[0].organizationId;

    // Get team size
    const teamMembers = await db.select()
      .from(users)
      .where(eq(users.organizationId, orgId));

    // Get task stats
    const allTasks = await db.select({ 
      id: tasks.id, title: tasks.title, status: tasks.status, dueDate: tasks.dueDate, priority: tasks.priority
    })
      .from(tasks)
      .innerJoin(users, eq(tasks.assignerId, users.id))
      .where(eq(users.organizationId, orgId));

    const completedTasks = allTasks.filter(t => t.status === 'Completed');
    const pendingTasks = allTasks.filter(t => t.status === 'Pending');
    const inProgressTasks = allTasks.filter(t => t.status === 'In Progress');
    const overdueTasks = allTasks.filter(t => 
      t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'Completed'
    );

    // Get meeting stats for this week
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    weekStart.setHours(0, 0, 0, 0);
    
    const weekMeetings = await db.select({ count: count() })
      .from(meetings)
      .where(and(
        eq(meetings.organizationId, orgId),
        gte(meetings.startTime, weekStart)
      ));

    const completionRate = allTasks.length > 0 
      ? Math.round((completedTasks.length / allTasks.length) * 100) 
      : 0;

    let message = `━━━━━━━━━━━━━━━━━━━━\n`;
    message += `    📊 <b>TEAM STATISTICS</b>\n`;
    message += `━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    message += `<b>👥 Team</b>\n`;
    message += `   ${teamMembers.length} members\n\n`;
    
    message += `<b>📋 Tasks</b>\n`;
    message += `┌─────────────────────\n`;
    message += `│ Total          <b>${allTasks.length}</b>\n`;
    message += `│ ✅ Completed   ${completedTasks.length}\n`;
    message += `│ 🔄 In Progress ${inProgressTasks.length}\n`;
    message += `│ ⏳ Pending     ${pendingTasks.length}\n`;
    message += `│ ⚠️ Overdue     ${overdueTasks.length}\n`;
    message += `└─────────────────────\n\n`;
    
    message += `<b>📈 Performance</b>\n`;
    message += `   Completion: <b>${completionRate}%</b>\n\n`;
    
    message += `<b>📅 This Week</b>\n`;
    message += `   ${weekMeetings[0].count} meetings scheduled\n`;

    await this.sendMessage(chatId, message, { replyMarkup: this.getBackToMenuKeyboard() });
  }

  private async handleAllTasks(chatId: string, telegramUserId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    if (!linkedAccount) {
      await this.sendMessage(chatId, `Please link your account first using /start <token> from Settings > Connected Apps.`);
      return;
    }

    const user = await db.select().from(users).where(eq(users.id, linkedAccount.userId)).limit(1);
    if (user.length === 0) {
      await this.sendMessage(chatId, `Could not find your user account. Please re-link your Telegram.`);
      return;
    }

    const allTasks = await db.select({ 
      id: tasks.id, title: tasks.title, description: tasks.description, assigneeId: tasks.assigneeId,
      assignerId: tasks.assignerId, status: tasks.status, dueDate: tasks.dueDate, priority: tasks.priority, createdAt: tasks.createdAt
    })
      .from(tasks)
      .innerJoin(users, eq(tasks.assignerId, users.id))
      .where(and(
        eq(users.organizationId, user[0].organizationId),
        or(eq(tasks.status, 'Pending'), eq(tasks.status, 'In Progress'))
      ))
      .orderBy(desc(tasks.priority), desc(tasks.createdAt))
      .limit(10);

    if (allTasks.length === 0) {
      await this.sendMessage(chatId, `✅ <b>No active tasks</b>\n\nAll tasks are completed!`,
        { replyMarkup: this.getBackToMenuKeyboard() });
      return;
    }

    let message = `━━━━━━━━━━━━━━━━━━━━\n`;
    message += `     📋 <b>ACTIVE TASKS</b>\n`;
    message += `━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    allTasks.forEach((task, i) => {
      const priority = this.getPriorityEmoji(task.priority);
      const status = task.status === 'In Progress' ? '🔄' : '⏳';
      const dueDate = task.dueDate 
        ? new Date(task.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        : 'No date';
      
      message += `${priority} <b>${task.title}</b>\n`;
      message += `   ${status} ${task.status} · Due: ${dueDate}\n`;
      if (i < allTasks.length - 1) message += `\n`;
    });

    message += `\n────────────────────\n`;
    message += `<i>Showing ${allTasks.length} active tasks</i>`;

    await this.sendMessage(chatId, message, { replyMarkup: this.getBackToMenuKeyboard() });
  }

  private async handleComplaints(chatId: string, telegramUserId: string): Promise<void> {
    const linkedAccount = await this.getLinkedAccount(telegramUserId);
    if (!linkedAccount) return;

    const user = await db.select().from(users).where(eq(users.id, linkedAccount.userId)).limit(1);
    if (user.length === 0) return;

    const message = 
      `💬 <b>Complaints & Feedback</b>\n\n` +
      `Team feedback and complaints are available in the Al Basel Group web app for full review and response.\n\n` +
      `<i>Tip: Check the web app to review, respond to, and resolve team member concerns.</i>`;

    await this.sendMessage(chatId, message, { replyMarkup: this.getBackToMenuKeyboard() });
  }

  async generateLinkToken(userId: string): Promise<string> {
    const token = crypto.randomBytes(16).toString('hex');
    const expiry = new Date(Date.now() + 10 * 60 * 1000);

    const existing = await db.select()
      .from(telegramAccounts)
      .where(eq(telegramAccounts.userId, userId))
      .limit(1);

    if (existing.length > 0) {
      if (existing[0].status === 'active') {
        await db.update(telegramAccounts)
          .set({ status: 'disabled', updatedAt: new Date() })
          .where(eq(telegramAccounts.id, existing[0].id));
      }
      await db.update(telegramAccounts)
        .set({
          verificationToken: token,
          verificationExpiry: expiry,
          telegramUserId: 'pending_' + Date.now(),
          telegramChatId: 'pending',
          status: 'pending',
          linkedAt: null,
          updatedAt: new Date(),
        })
        .where(eq(telegramAccounts.id, existing[0].id));
    } else {
      await db.insert(telegramAccounts).values({
        userId,
        telegramUserId: 'pending_' + Date.now(),
        telegramChatId: 'pending',
        verificationToken: token,
        verificationExpiry: expiry,
        status: 'pending',
      });
    }

    return token;
  }

  async getLinkedAccount(telegramUserId: string) {
    const accounts = await db.select()
      .from(telegramAccounts)
      .where(and(
        eq(telegramAccounts.telegramUserId, telegramUserId),
        eq(telegramAccounts.status, 'active')
      ))
      .limit(1);
    
    return accounts[0] || null;
  }

  async getUserTelegramAccount(userId: string) {
    const accounts = await db.select()
      .from(telegramAccounts)
      .where(and(
        eq(telegramAccounts.userId, userId),
        eq(telegramAccounts.status, 'active')
      ))
      .limit(1);
    
    return accounts[0] || null;
  }

  async notifyUser(userId: string, message: string, type: string = 'notification'): Promise<boolean> {
    const account = await this.getUserTelegramAccount(userId);
    if (!account) return false;

    const prefs = account.notificationPrefs as any || {};
    
    const prefMap: Record<string, string> = {
      'task': 'tasks',
      'meeting': 'meetings',
      'announcement': 'announcements',
      'burnout': 'burnout',
      'approval': 'approvals',
    };

    const prefKey = prefMap[type] || type;
    if (prefs[prefKey] === false) {
      return false;
    }

    return await this.sendMessage(account.telegramChatId, message);
  }

  async broadcastToOrg(organizationId: string, message: string): Promise<number> {
    const orgUsers = await db.select({ userId: users.id })
      .from(users)
      .where(eq(users.organizationId, organizationId));

    let sentCount = 0;
    for (const user of orgUsers) {
      const success = await this.notifyUser(user.userId, message, 'announcement');
      if (success) sentCount++;
    }

    return sentCount;
  }

  // ==================== PROACTIVE NOTIFICATIONS ====================

  async notifyManagerApprovalRequest(managerId: string, approval: {
    id: string;
    title: string;
    requestType: string;
    urgency: string;
    description: string;
    ariaReasoning?: string | null;
  }): Promise<boolean> {
    const account = await this.getUserTelegramAccount(managerId);
    if (!account) return false;

    const prefs = account.notificationPrefs as any || {};
    if (prefs.approvals === false) return false;

    const urgencyIcon = approval.urgency === 'critical' ? '🔴' : 
                        approval.urgency === 'high' ? '🟠' : '🟢';

    const message = 
      `✋ <b>New Approval Request</b>\n\n` +
      `${urgencyIcon} <b>${approval.title}</b>\n\n` +
      `Type: ${approval.requestType.replace(/_/g, ' ')}\n\n` +
      `${approval.description.slice(0, 200)}${approval.description.length > 200 ? '...' : ''}\n\n` +
      (approval.ariaReasoning ? `<i>ARIA: ${approval.ariaReasoning.slice(0, 100)}...</i>` : '');

    const keyboard = this.getApprovalActionsKeyboard(approval.id);
    
    return await this.sendMessage(account.telegramChatId, message, { replyMarkup: keyboard });
  }

  async notifyEmployeeTaskAssigned(employeeId: string, task: {
    id: string;
    title: string;
    priority: string;
    dueDate?: Date | null;
    description?: string | null;
  }): Promise<boolean> {
    const account = await this.getUserTelegramAccount(employeeId);
    if (!account) return false;

    const prefs = account.notificationPrefs as any || {};
    if (prefs.tasks === false) return false;

    // Get user's timezone for proper date display
    let userTimezone = 'UTC';
    try {
      const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.userId, employeeId)).limit(1);
      const profilePrefs = profile?.preferences as any;
      if (profilePrefs?.timezone) {
        userTimezone = profilePrefs.timezone;
      }
    } catch (e) {
      // Use UTC if can't get timezone
    }

    const priority = this.getPriorityEmoji(task.priority);
    const dueDate = task.dueDate ? formatInTimeZone(new Date(task.dueDate), userTimezone, 'EEE, MMM d') : 'No due date';

    const message = 
      `📋 <b>New Task Assigned</b>\n\n` +
      `${priority} <b>${task.title}</b>\n\n` +
      `Due: ${dueDate}\n` +
      (task.description ? `\n${task.description.slice(0, 150)}${task.description.length > 150 ? '...' : ''}` : '');

    return await this.sendMessage(account.telegramChatId, message, { 
      replyMarkup: this.getBackToMenuKeyboard() 
    });
  }

  async notifyEmployeeMeetingReminder(employeeId: string, meeting: {
    id: string;
    title: string;
    startTime: Date;
    location?: string | null;
    organizerName?: string;
    description?: string;
  }): Promise<boolean> {
    const account = await this.getUserTelegramAccount(employeeId);
    if (!account) return false;

    const prefs = account.notificationPrefs as any || {};
    if (prefs.meetings === false) return false;

    // Get user's timezone for proper display
    let userTimezone = 'UTC';
    try {
      const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.userId, employeeId)).limit(1);
      const profilePrefs = profile?.preferences as any;
      if (profilePrefs?.timezone) {
        userTimezone = profilePrefs.timezone;
      }
    } catch (e) {
      // Use UTC if can't get timezone
    }

    const time = formatInTimeZone(new Date(meeting.startTime), userTimezone, 'h:mm a');
    const dateFormatted = formatInTimeZone(new Date(meeting.startTime), userTimezone, 'EEE, MMM d, yyyy');
    const tzAbbrev = userTimezone.includes('/') ? userTimezone.split('/').pop()?.replace(/_/g, ' ') : userTimezone;

    const message = 
      `📅 <b>Meeting Invitation</b>\n\n` +
      `<b>${meeting.title}</b>\n` +
      (meeting.organizerName ? `👤 From: ${meeting.organizerName}\n` : '') +
      `🕐 ${time} on ${dateFormatted} (${tzAbbrev})\n` +
      (meeting.location ? `📍 ${meeting.location}\n` : '') +
      (meeting.description ? `\n${meeting.description}` : '');

    return await this.sendMessage(account.telegramChatId, message, { 
      replyMarkup: this.getBackToMenuKeyboard() 
    });
  }

  async notifyManagerBurnoutAlert(managerId: string, alert: {
    employeeName: string;
    riskLevel: string;
    indicators: string[];
  }): Promise<boolean> {
    const account = await this.getUserTelegramAccount(managerId);
    if (!account) return false;

    const prefs = account.notificationPrefs as any || {};
    if (prefs.burnout === false) return false;

    const riskEmoji = alert.riskLevel === 'high' ? '🔴' : alert.riskLevel === 'medium' ? '🟠' : '🟡';

    const message = 
      `⚠️ <b>Burnout Risk Alert</b>\n\n` +
      `${riskEmoji} <b>${alert.employeeName}</b>\n` +
      `Risk level: ${alert.riskLevel.toUpperCase()}\n\n` +
      `<b>Indicators:</b>\n` +
      alert.indicators.map(i => `• ${i}`).join('\n');

    return await this.sendMessage(account.telegramChatId, message, { 
      replyMarkup: this.getBackToMenuKeyboard() 
    });
  }

  async notifyEmployeeAnnouncement(employeeId: string, announcement: {
    title: string;
    content: string;
    fromName: string;
  }): Promise<boolean> {
    const account = await this.getUserTelegramAccount(employeeId);
    if (!account) return false;

    const prefs = account.notificationPrefs as any || {};
    if (prefs.announcements === false) return false;

    const message = 
      `📢 <b>Announcement</b>\n\n` +
      `<b>${announcement.title}</b>\n\n` +
      `${announcement.content.slice(0, 300)}${announcement.content.length > 300 ? '...' : ''}\n\n` +
      `<i>From: ${announcement.fromName}</i>`;

    return await this.sendMessage(account.telegramChatId, message, { 
      replyMarkup: this.getBackToMenuKeyboard() 
    });
  }

  async notifyManagersFeedback(organizationId: string, feedback: {
    subject: string;
    isAnonymous: boolean;
    submitterName?: string;
  }): Promise<number> {
    const managers = await db.select()
      .from(users)
      .where(and(
        eq(users.organizationId, organizationId),
        or(
          eq(users.role, 'Organization Owner'),
          eq(users.role, 'Admin'),
          eq(users.role, 'Branch Manager')
        )
      ));

    let sentCount = 0;
    for (const manager of managers) {
      const wantsTelegram = await shouldSendTelegram(manager.id);
      if (!wantsTelegram) continue;
      
      const account = await this.getUserTelegramAccount(manager.id);
      if (!account) continue;

      const message = 
        `💬 <b>New Team Feedback</b>\n\n` +
        `<b>${feedback.subject}</b>\n\n` +
        `From: ${feedback.isAnonymous ? 'Anonymous' : feedback.submitterName || 'Team Member'}\n\n` +
        `<i>Review in Al Basel Group web app for details.</i>`;

      const success = await this.sendMessage(account.telegramChatId, message, {
        replyMarkup: { inline_keyboard: [[{ text: '🏠 Main Menu', callback_data: 'back_to_menu' }]] }
      });
      if (success) sentCount++;
    }

    return sentCount;
  }

  async notifyManagersNewLead(organizationId: string, lead: {
    companyName: string;
    contactName: string;
    createdByName: string;
    value?: number;
  }): Promise<number> {
    const managers = await db.select()
      .from(users)
      .where(and(
        eq(users.organizationId, organizationId),
        or(
          eq(users.role, 'Organization Owner'),
          eq(users.role, 'Admin'),
          eq(users.role, 'Branch Manager')
        )
      ));

    let sentCount = 0;
    for (const manager of managers) {
      const wantsTelegram = await shouldSendTelegram(manager.id);
      if (!wantsTelegram) continue;
      
      const account = await this.getUserTelegramAccount(manager.id);
      if (!account) continue;

      const valueStr = lead.value ? `\nValue: $${lead.value.toLocaleString()}` : '';
      const message = 
        `🎯 <b>New Lead Added</b>\n\n` +
        `<b>${lead.companyName}</b>\n` +
        `Contact: ${lead.contactName}${valueStr}\n\n` +
        `Added by: ${lead.createdByName}\n\n` +
        `<i>View in Al Basel Group CRM for details.</i>`;

      const success = await this.sendMessage(account.telegramChatId, message, {
        replyMarkup: { inline_keyboard: [[{ text: '🏠 Main Menu', callback_data: 'back_to_menu' }]] }
      });
      if (success) sentCount++;
    }

    return sentCount;
  }

  async notifyManagersNewComplaint(organizationId: string, complaint: {
    subject: string;
    severity: string;
    submitterName: string;
  }): Promise<number> {
    const managers = await db.select()
      .from(users)
      .where(and(
        eq(users.organizationId, organizationId),
        or(
          eq(users.role, 'Organization Owner'),
          eq(users.role, 'Admin'),
          eq(users.role, 'Branch Manager')
        )
      ));

    let sentCount = 0;
    for (const manager of managers) {
      const wantsTelegram = await shouldSendTelegram(manager.id);
      if (!wantsTelegram) continue;
      
      const account = await this.getUserTelegramAccount(manager.id);
      if (!account) continue;

      const severityEmoji = complaint.severity === 'high' ? '🔴' : complaint.severity === 'medium' ? '🟠' : '🟡';
      const message = 
        `⚠️ <b>New Team Complaint</b>\n\n` +
        `${severityEmoji} <b>${complaint.subject}</b>\n\n` +
        `Severity: ${complaint.severity.toUpperCase()}\n` +
        `From: ${complaint.submitterName}\n\n` +
        `<i>Review in Al Basel Group web app for details.</i>`;

      const success = await this.sendMessage(account.telegramChatId, message, {
        replyMarkup: { inline_keyboard: [[{ text: '🏠 Main Menu', callback_data: 'back_to_menu' }]] }
      });
      if (success) sentCount++;
    }

    return sentCount;
  }

  async notifyManagerTaskCompleted(managerId: string, data: {
    taskTitle: string;
    assigneeName: string;
  }): Promise<boolean> {
    const account = await this.getUserTelegramAccount(managerId);
    if (!account) return false;

    const message = 
      `✅ <b>Task Completed</b>\n\n` +
      `<b>${data.taskTitle}</b>\n\n` +
      `Completed by: ${data.assigneeName}`;

    return await this.sendMessage(account.telegramChatId, message, { 
      replyMarkup: this.getBackToMenuKeyboard() 
    });
  }

  async notifyUserAnnouncement(recipientId: string, data: {
    senderName: string;
    message: string;
    priority: string;
    targetDescription: string;
  }): Promise<boolean> {
    const account = await this.getUserTelegramAccount(recipientId);
    if (!account) return false;

    const priorityEmoji = data.priority === 'urgent' ? '🚨' : data.priority === 'important' ? '⚠️' : '📢';
    const priorityLabel = data.priority !== 'normal' ? ` (${data.priority.toUpperCase()})` : '';
    
    const message = 
      `${priorityEmoji} <b>Team Announcement</b>${priorityLabel}\n\n` +
      `From: <b>${data.senderName}</b>\n\n` +
      `${data.message}`;

    return await this.sendMessage(account.telegramChatId, message, { 
      replyMarkup: this.getBackToMenuKeyboard() 
    });
  }

  async sendGenericNotification(userId: string, title: string, messageText: string, type: string, metadata?: any): Promise<boolean> {
    const account = await this.getUserTelegramAccount(userId);
    if (!account) return false;

    const typeEmojis: Record<string, string> = {
      'work_assignment': '📋',
      'task_reassignment': '✅',
      'task_help_declined': '❌',
      'escalation': '⚠️',
      'overdue_reminder': '⏰',
      'default': '📢'
    };
    
    const emoji = typeEmojis[type] || typeEmojis['default'];
    
    const message = 
      `${emoji} <b>${title}</b>\n\n` +
      `${messageText}`;

    // For work assignments, add action buttons if we have the engagement ID
    if (type === 'work_assignment' && metadata?.engagementId) {
      const keyboard = {
        inline_keyboard: [
          [
            { text: '✓ Accept', callback_data: `work_accept_${metadata.engagementId}` },
            { text: 'I am occupied', callback_data: `work_decline_${metadata.engagementId}` }
          ]
        ]
      };
      return await this.sendMessage(account.telegramChatId, message, { replyMarkup: keyboard });
    }

    return await this.sendMessage(account.telegramChatId, message, { 
      replyMarkup: this.getBackToMenuKeyboard() 
    });
  }

  private async logMessage(data: {
    telegramAccountId?: string;
    telegramChatId: string;
    direction: string;
    messageType: string;
    messageText?: string;
    intentType?: string;
    payload?: any;
    status: string;
    errorMessage?: string;
  }): Promise<void> {
    try {
      await db.insert(telegramMessageLogs).values({
        telegramAccountId: data.telegramAccountId || null,
        telegramChatId: data.telegramChatId,
        direction: data.direction,
        messageType: data.messageType,
        messageText: data.messageText || null,
        intentType: data.intentType || null,
        payload: data.payload || null,
        status: data.status,
        errorMessage: data.errorMessage || null,
      });
    } catch (error) {
      console.error('Error logging Telegram message:', error);
    }
  }

  private getPriorityEmoji(priority: string): string {
    switch (priority.toLowerCase()) {
      case 'high': return '🔴';
      case 'medium': return '🟡';
      case 'low': return '🟢';
      default: return '⚪';
    }
  }

  async setWebhook(url: string): Promise<boolean> {
    try {
      const response = await fetch(`${TELEGRAM_API_BASE}/setWebhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const result = await response.json();
      console.log('Webhook set result:', result);
      return result.ok;
    } catch (error) {
      console.error('Error setting webhook:', error);
      return false;
    }
  }

  async deleteWebhook(): Promise<boolean> {
    try {
      const response = await fetch(`${TELEGRAM_API_BASE}/deleteWebhook`, {
        method: 'POST',
      });
      const result = await response.json();
      return result.ok;
    } catch (error) {
      console.error('Error deleting webhook:', error);
      return false;
    }
  }
}

export const telegramBot = TelegramBotService.getInstance();
