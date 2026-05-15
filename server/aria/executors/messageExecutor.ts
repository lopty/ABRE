import { db } from "../../db";
import { users, clients, emailMessages } from "@shared/schema";
import { eq, and, ilike, desc, isNotNull, or } from "drizzle-orm";
import { ExtractedSlots } from "../slotExtractor";
import { formatResponse } from "../responseTemplates";
import { ariaCache } from "../cache";
import { notificationEvents, NOTIFICATION_EVENTS } from "../../notificationEvents";
import { sendEmail } from "../../mailgun";
import { createBusinessEmailService } from "../../businessEmailService";
import { gatherLeadEmailContext, formatContextForAI } from "../emailContextGatherer";
import { getOrgSignatureConfig, generateEmailSignatureHtml, generateEmailSignatureText, getCompanyDisplayName } from "../../emailSignature";
import OpenAI from "openai";

function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i-1] === b[j-1] ? dp[i-1][j-1] : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);
    }
  }
  return dp[m][n];
}

let openaiClient: OpenAI | null = null;

function getOpenAI(): OpenAI | null {
  if (!process.env.OPENAI_API_KEY) return null;
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openaiClient;
}

interface MessageExecutorContext {
  userId: string;
  organizationId: string;
  userRole: string;
  userName?: string;
  branchId?: string;
  departmentId?: string;
  timezone?: string;
}

interface ExecutorResult {
  success: boolean;
  message: string;
  entityCreated?: { type: string; id: string; name?: string };
  visualData?: any;
}

function stripPlaceholders(text: string, senderName: string, companyName: string = 'Al Basel Group'): string {
  return text
    .replace(/\[Your Name\]/gi, senderName)
    .replace(/\[your name\]/gi, senderName)
    .replace(/\[Sender Name\]/gi, senderName)
    .replace(/\[Agent Name\]/gi, senderName)
    .replace(/\[Your Company\]/gi, companyName)
    .replace(/\[Company Name\]/gi, companyName)
    .replace(/\[Property Name\]/gi, 'our available properties')
    .replace(/\[Property Address\]/gi, 'our available listings')
    .replace(/\[Phone Number\]/gi, '')
    .replace(/\[Email\]/gi, '')
    .replace(/\[Date\]/gi, new Date().toLocaleDateString())
    .replace(/\[Time\]/gi, '');
}

async function getConversationThreadingHeaders(
  organizationId: string,
  recipientEmail: string
): Promise<{ inReplyTo?: string; references?: string; existingSubject?: string }> {
  try {
    const latestMessage = await db.select({
      messageId: emailMessages.messageId,
      references: emailMessages.references,
      subject: emailMessages.subject,
    })
    .from(emailMessages)
    .where(and(
      eq(emailMessages.organizationId, organizationId),
      or(
        ilike(emailMessages.fromEmail, recipientEmail),
        ilike(emailMessages.toEmail, recipientEmail)
      )
    ))
    .orderBy(desc(emailMessages.sentAt))
    .limit(1);

    if (latestMessage.length > 0 && latestMessage[0].messageId) {
      const msg = latestMessage[0];
      const refs = msg.references ? `${msg.references} ${msg.messageId}` : msg.messageId;
      return {
        inReplyTo: msg.messageId,
        references: refs,
        existingSubject: msg.subject || undefined,
      };
    }
  } catch (err) {
    console.warn('[MessageExecutor] Threading header lookup failed (non-blocking):', err);
  }
  return {};
}

async function sendViaBusinessOrMailgun(
  organizationId: string,
  userId: string,
  senderName: string,
  to: string,
  subject: string,
  body: string,
  catalogueHtml?: string
): Promise<{ success: boolean; method: string; error?: string }> {
  const sigConfig = await getOrgSignatureConfig(organizationId);
  const [senderUser] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const jobTitle = senderUser?.jobTitle || '';
  const signatureHtml = sigConfig ? generateEmailSignatureHtml(senderName, jobTitle, sigConfig) : '';
  const signatureText = sigConfig ? generateEmailSignatureText(senderName, jobTitle, sigConfig) : '';
  const companyName = await getCompanyDisplayName(organizationId);

  const bodyWithSig = signatureText ? body + signatureText : body;

  const bodyHtml = body.split('\n').map(line => `<p style="margin:0 0 8px 0;font-size:15px;color:#333;line-height:1.6;">${line || '&nbsp;'}</p>`).join('');
  let htmlBody = `<div style="max-width:640px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">${bodyHtml}${catalogueHtml || ''}${signatureHtml}</div>`;

  const threading = await getConversationThreadingHeaders(organizationId, to);
  
  let threadedSubject = subject;
  if (threading.existingSubject && !subject.startsWith('Re:')) {
    const baseSubject = threading.existingSubject.replace(/^(Re:\s*)+/i, '').trim();
    if (baseSubject && subject.toLowerCase().includes(baseSubject.toLowerCase().substring(0, 20))) {
      threadedSubject = threading.existingSubject.startsWith('Re:') ? threading.existingSubject : `Re: ${threading.existingSubject}`;
    }
  }

  const bizService = await createBusinessEmailService(organizationId, userId);
  if (bizService) {
    const result = await bizService.sendEmail({
      to,
      subject: threadedSubject,
      text: bodyWithSig,
      html: htmlBody,
      inReplyTo: threading.inReplyTo,
      references: threading.references,
    });
    if (result.success) {
      console.log(`[MessageExecutor] Email sent via business email${threading.inReplyTo ? ' (threaded)' : ' (new thread)'}`);
      return { success: true, method: 'business_email' };
    }
    console.warn(`[MessageExecutor] Business email failed, falling back to Mailgun: ${result.error}`);
  }

  try {
    const sent = await sendEmail({
      to,
      from: `${senderName} via ${companyName} <noreply@${process.env.MAILGUN_DOMAIN || 'albaselrealestate.ae'}>`,
      subject: threadedSubject,
      text: bodyWithSig,
      html: htmlBody,
      inReplyTo: threading.inReplyTo,
      references: threading.references,
    });
    if (!sent) {
      return { success: false, method: 'mailgun', error: 'Mailgun rejected the email — check API key and domain configuration' };
    }
    return { success: true, method: 'mailgun' };
  } catch (err) {
    return { success: false, method: 'mailgun', error: String(err) };
  }
}

export async function executeSendStaffEmail(
  context: MessageExecutorContext,
  slots: ExtractedSlots
): Promise<ExecutorResult> {
  try {
    const recipientName = slots.recipient || (slots as any).staff_name || (slots as any).person_name;
    const roleTarget = (slots as any).role || (slots as any).department;
    const subject = (slots as any).subject;
    const body = (slots as any).body || (slots as any).content;

    if (!recipientName && !roleTarget) {
      return { success: false, message: "Who would you like to email? You can specify a name (e.g. 'Sarah') or a role (e.g. 'HR', 'Finance')." };
    }
    if (!body) {
      return { success: false, message: "What should the email say?" };
    }

    // Hierarchy check: only Admin / Branch Manager / HR / Finance can email by role
    const allowedRoles = ['Admin', 'Branch Manager', 'HR', 'Finance', 'Director'];
    const canEmailByRole = allowedRoles.some(r => context.userRole?.toLowerCase().includes(r.toLowerCase()));

    let targetUsers: any[] = [];

    if (recipientName) {
      // Fuzzy name search within the same org
      targetUsers = await db.select()
        .from(users)
        .where(and(
          eq(users.organizationId, context.organizationId),
          ilike(users.name, `%${recipientName}%`)
        ))
        .limit(5);

      if (targetUsers.length === 0) {
        const parts = recipientName.trim().split(/\s+/).filter((p: string) => p.length >= 2);
        if (parts.length > 0) {
          const conditions = parts.map((p: string) => ilike(users.name, `%${p}%`));
          targetUsers = await db.select().from(users).where(and(eq(users.organizationId, context.organizationId), or(...conditions))).limit(5);
        }
      }
    } else if (roleTarget && canEmailByRole) {
      // Email all users with matching role
      targetUsers = await db.select()
        .from(users)
        .where(and(
          eq(users.organizationId, context.organizationId),
          ilike(users.role, `%${roleTarget}%`)
        ))
        .limit(20);
    } else if (roleTarget && !canEmailByRole) {
      return {
        success: false,
        message: `You need Admin or Manager-level access to send emails to an entire department. Please specify a specific person's name instead.`
      };
    }

    if (targetUsers.length === 0) {
      return { success: false, message: `I couldn't find any staff member matching "${recipientName || roleTarget}". Check the name or role and try again.` };
    }

    const senderName = context.userName || 'The Team';
    const companyName = await getCompanyDisplayName(context.organizationId);
    const emailSubject = subject || `Message from ${senderName}`;
    const cleanBody = stripPlaceholders(body, senderName, companyName);

    let sentCount = 0;
    const results: string[] = [];

    for (const staff of targetUsers) {
      if (!staff.email) { results.push(`✗ ${staff.name} (no email on file)`); continue; }
      const sendResult = await sendViaBusinessOrMailgun(
        context.organizationId, context.userId, senderName,
        staff.email, emailSubject, cleanBody
      );
      if (sendResult.success) {
        sentCount++;
        results.push(`✓ ${staff.name} (${staff.email})`);
      } else {
        results.push(`✗ ${staff.name} — ${sendResult.error || 'failed'}`);
      }
    }

    if (sentCount === 0) {
      return { success: false, message: `Failed to send email to any staff member.\n${results.join('\n')}` };
    }

    return {
      success: true,
      message: `Email sent to ${sentCount} staff member${sentCount > 1 ? 's' : ''}:\n${results.join('\n')}`
    };
  } catch (error) {
    console.error('[MessageExecutor] Staff email error:', error);
    return { success: false, message: "Something went wrong sending the staff email. Please try again." };
  }
}

export async function executeSendCrmEmail(
  context: MessageExecutorContext,
  slots: ExtractedSlots
): Promise<ExecutorResult> {
  try {
    const clientName = slots.recipient || (slots as any).client_name;
    const subject = (slots as any).subject;
    const body = (slots as any).body || (slots as any).content;
    
    if (!clientName) {
      return {
        success: false,
        message: "Which lead or client would you like me to email?"
      };
    }

    let matchingClients = await db.select()
      .from(clients)
      .where(and(
        eq(clients.organizationId, context.organizationId),
        ilike(clients.name, `%${clientName}%`)
      ))
      .limit(5);

    if (matchingClients.length === 0) {
      const nameParts = clientName.trim().split(/\s+/).filter((p: string) => p.length >= 2);
      if (nameParts.length > 0) {
        const allOrgClients = await db.select()
          .from(clients)
          .where(eq(clients.organizationId, context.organizationId));
        
        matchingClients = allOrgClients.filter(c => {
          const cName = (c.name || '').toLowerCase();
          return nameParts.every((part: string) => {
            const p = part.toLowerCase();
            return cName.includes(p) || cName.split(/\s+/).some(w => 
              w.startsWith(p) || p.startsWith(w) || 
              (w.length >= 3 && p.length >= 3 && (
                levenshtein(w, p) <= Math.max(1, Math.floor(Math.min(w.length, p.length) / 3))
              ))
            );
          });
        }).slice(0, 5);
      }
    }

    if (matchingClients.length === 0) {
      return {
        success: false,
        message: formatResponse('personNotFound', { entityName: clientName })
      };
    }

    if (matchingClients.length > 1) {
      const clientList = matchingClients.map((c, i) => 
        `${i + 1}. ${c.name}${c.company ? ` (${c.company})` : ''}`
      ).join('\n');
      return {
        success: false,
        message: `I found ${matchingClients.length} leads matching "${clientName}". Which one?\n${clientList}`
      };
    }

    const client = matchingClients[0];
    
    if (!client.email) {
      return {
        success: false,
        message: `${client.name} doesn't have an email address on file. Could you add their email first?`
      };
    }

    console.log(`[MessageExecutor] Gathering full context for ${client.name} before email...`);
    const leadContext = await gatherLeadEmailContext(
      context.organizationId,
      context.userId,
      client.id,
      client.email
    );
    const contextBlock = formatContextForAI(leadContext);

    if (!subject || !body) {
      const openai = getOpenAI();
      if (!openai) {
        let contextSummary = `I'll email ${client.name} at ${client.email}. What should the subject and message be?`;
        if (leadContext.emailHistory.length > 0) {
          contextSummary += `\n\nI found ${leadContext.emailHistory.length} past email exchanges with this lead.`;
          contextSummary += `\nMost recent: "${leadContext.emailHistory[0].subject}" (${leadContext.emailHistory[0].date})`;
        }
        if (leadContext.workboardInsights) {
          contextSummary += `\nI also found workboard research and notes about this lead.`;
        }
        if (leadContext.inventoryMatches.length > 0) {
          contextSummary += `\nWe have ${leadContext.inventoryMatches.length} available properties in inventory.`;
        }
        return { success: false, message: contextSummary };
      }

      const userPurpose = slots.rawMessage || 'follow up with this lead';

      const aiResponse = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `You are a professional real estate email writer for Al Basel Group of Companies. Write personalized, professional emails based on all available context about the lead.

Rules:
- Keep emails concise (3-5 paragraphs max)
- Reference previous email conversations if they exist - maintain continuity
- Use workboard research notes and insights to personalize
- If relevant properties from inventory match the lead's needs, mention them naturally
- Be warm but professional
- Include a clear call-to-action
- Don't be pushy or salesy
- If they haven't been contacted before, write an introduction email
- If there's conversation history, write a natural follow-up referencing past discussions
- End with "Best regards," followed by the sender's actual name (provided below). Do NOT add company name, job title, or contact info after the name - the email signature is added automatically.
- CRITICAL: Never use bracket placeholders like "[Your Name]", "[Property Name]", "[Company Name]", etc. You have all the real information - use it directly.
- The sender's name is provided - always use it exactly as given for the sign-off

Return JSON: {"subject": "email subject", "body": "email body text"}`
          },
          {
            role: 'user',
            content: `Write a personalized email for this lead. Purpose: ${userPurpose}

${contextBlock}

IMPORTANT - Sender's actual name is: ${context.userName || 'The Team'}
Sign off the email as: ${context.userName || 'The Team'}
Do NOT write [Your Name] - write "${context.userName || 'The Team'}" instead.`
          }
        ],
        response_format: { type: 'json_object' },
        temperature: 0.7,
        max_tokens: 600
      });

      let emailContent: { subject?: string; body?: string } = {};
      try {
        emailContent = JSON.parse(aiResponse.choices[0].message.content || '{}');
      } catch {
        console.error('[MessageExecutor] Failed to parse AI email response');
        return { success: false, message: "I had trouble generating the email. Could you provide the subject and message you'd like to send?" };
      }
      const senderName = context.userName || 'The Team';
      const aiSubject = emailContent.subject || `Follow-up from ${senderName}`;
      let aiBody = emailContent.body || '';

      if (!aiBody) {
        return { success: false, message: "I couldn't generate the email content. Could you provide the subject and message you'd like to send?" };
      }

      const companyDisplayName = await getCompanyDisplayName(context.organizationId);
      aiBody = stripPlaceholders(aiBody, senderName, companyDisplayName);

      const sendResult = await sendViaBusinessOrMailgun(
        context.organizationId,
        context.userId,
        senderName,
        client.email,
        aiSubject,
        aiBody,
        leadContext.catalogueHtml || undefined
      );

      if (!sendResult.success) {
        return { success: false, message: `I couldn't send the email. Please check your email settings and try again.` };
      }

      await db.update(clients)
        .set({
          lastReachedOut: new Date(),
          totalReachOutAttempts: (client.totalReachOutAttempts || 0) + 1
        })
        .where(eq(clients.id, client.id));

      let contextNote = '';
      if (leadContext.emailHistory.length > 0) {
        contextNote += ` I reviewed ${leadContext.emailHistory.length} past email exchanges.`;
      }
      if (leadContext.workboardInsights) {
        contextNote += ` I used workboard research to personalize.`;
      }
      if (leadContext.inventoryMatches.length > 0) {
        contextNote += ` I referenced ${leadContext.inventoryMatches.length} available properties.`;
      }
      if (leadContext.imapSynced) {
        contextNote += ` Inbox was synced for latest replies.`;
      }

      return {
        success: true,
        message: `Email sent to ${client.name} at ${client.email} via ${sendResult.method === 'business_email' ? 'your business email' : 'company email'}.\n\nSubject: "${aiSubject}"\n\nContext used:${contextNote || ' Basic lead information.'}`
      };
    }

    const senderNameDirect = context.userName || 'The Team';
    const companyNameDirect = await getCompanyDisplayName(context.organizationId);
    const cleanSubject = stripPlaceholders(subject, senderNameDirect, companyNameDirect);
    const cleanBody = stripPlaceholders(body, senderNameDirect, companyNameDirect);

    const sendResult = await sendViaBusinessOrMailgun(
      context.organizationId,
      context.userId,
      senderNameDirect,
      client.email,
      cleanSubject,
      cleanBody,
      leadContext.catalogueHtml || undefined
    );

    if (!sendResult.success) {
      return { success: false, message: `I couldn't send the email. There might be an issue with the email configuration.` };
    }

    await db.update(clients)
      .set({
        lastReachedOut: new Date(),
        totalReachOutAttempts: (client.totalReachOutAttempts || 0) + 1
      })
      .where(eq(clients.id, client.id));

    let contextNoteDirect = '';
    if (leadContext.inventoryMatches.length > 0) {
      contextNoteDirect += ` I included ${leadContext.inventoryMatches.length} matching properties.`;
    }
    if (leadContext.imapSynced) {
      contextNoteDirect += ` Inbox was synced for latest replies.`;
    }

    return {
      success: true,
      message: `Email sent to ${client.name} at ${client.email}. Subject: "${cleanSubject}"${contextNoteDirect}`
    };

  } catch (error) {
    console.error('[MessageExecutor] CRM email error:', error);
    return {
      success: false,
      message: formatResponse('generalError', {
        additionalInfo: { action: 'sending the email' }
      })
    };
  }
}

export async function executeBroadcastMessage(
  context: MessageExecutorContext,
  slots: ExtractedSlots
): Promise<ExecutorResult> {
  try {
    const managerRoles = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'];
    if (!managerRoles.includes(context.userRole)) {
      return {
        success: false,
        message: formatResponse('permissionDenied', {
          additionalInfo: { action: 'broadcast messages', requiredRole: 'manager or above' }
        })
      };
    }

    const messageContent = (slots as any).message || (slots as any).messageContent || (slots as any).content || slots.rawMessage;
    const target = (slots as any).target || 'everyone';
    const priority = (slots as any).priority || 'normal';

    if (!messageContent) {
      return {
        success: false,
        message: "What message would you like me to broadcast to the team?"
      };
    }

    let recipients: { id: string; name: string; email?: string | null; role?: string }[] = [];
    const managerRolesList = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'];

    switch (target) {
      case 'everyone':
        recipients = await db.select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
        })
        .from(users)
        .where(and(
          eq(users.organizationId, context.organizationId),
          eq(users.isActive, true)
        ));
        break;

      case 'managers':
        const allUsersForManagers = await db.select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
        })
        .from(users)
        .where(and(
          eq(users.organizationId, context.organizationId),
          eq(users.isActive, true)
        ));
        recipients = allUsersForManagers.filter(u => 
          managerRolesList.includes(u.role || '')
        );
        break;

      case 'employees':
        recipients = await db.select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
        })
        .from(users)
        .where(and(
          eq(users.organizationId, context.organizationId),
          eq(users.isActive, true),
          eq(users.role, 'Employee')
        ));
        break;

      default:
        recipients = await db.select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
        })
        .from(users)
        .where(and(
          eq(users.organizationId, context.organizationId),
          eq(users.isActive, true)
        ));
    }

    recipients = recipients.filter(r => r.id !== context.userId);

    if (recipients.length === 0) {
      return {
        success: false,
        message: "I couldn't find any team members to send this message to."
      };
    }

    for (const recipient of recipients) {
      notificationEvents.emit(NOTIFICATION_EVENTS.ANNOUNCEMENT, {
        organizationId: context.organizationId,
        recipientId: recipient.id,
        senderName: context.userName || 'Manager',
        message: messageContent,
        priority: priority,
        targetDescription: target === 'everyone' ? 'all team members' : target,
      });
    }

    const priorityLabel = priority === 'urgent' ? 'URGENT' : priority === 'important' ? 'IMPORTANT' : '';
    const targetLabel = target === 'everyone' ? 'all team members' : 
                        target === 'managers' ? 'all managers' : 
                        target === 'employees' ? 'all employees' : target;

    return {
      success: true,
      message: `Done! I've sent your ${priorityLabel} announcement to ${recipients.length} ${targetLabel}. They'll receive it via Telegram and in-app notifications.`
    };

  } catch (error) {
    console.error('[MessageExecutor] Broadcast error:', error);
    return {
      success: false,
      message: formatResponse('generalError', {
        additionalInfo: { action: 'broadcasting the message' }
      })
    };
  }
}

interface OutreachProgress {
  total: number;
  sent: number;
  failed: number;
  currentLead?: string;
}

export async function executeSequentialCrmOutreach(
  context: MessageExecutorContext,
  slots: ExtractedSlots,
  progressCallback?: (progress: OutreachProgress) => void
): Promise<ExecutorResult> {
  try {
    const managerRoles = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'];
    if (!managerRoles.includes(context.userRole)) {
      return {
        success: false,
        message: "Only managers can send bulk outreach emails to leads."
      };
    }

    const filter = (slots as any).filter || (slots as any).target || 'all';
    const purpose = (slots as any).purpose || (slots as any).goal || (slots as any).rawMessage || 'follow up';
    const emailInterval = 20000;

    let leadQuery = db.select().from(clients).where(
      and(
        eq(clients.organizationId, context.organizationId),
        isNotNull(clients.email)
      )
    );

    let leadsToEmail = await leadQuery;

    if (filter === 'cold' || filter === 'cold leads') {
      leadsToEmail = leadsToEmail.filter(l => l.leadTemperature === 'cold');
    } else if (filter === 'hot' || filter === 'hot leads') {
      leadsToEmail = leadsToEmail.filter(l => l.leadTemperature === 'hot');
    } else if (filter === 'my leads' || filter === 'assigned') {
      leadsToEmail = leadsToEmail.filter(l => 
        l.assignedUserId === context.userId || l.createdByUserId === context.userId
      );
    } else if (filter === 'inactive' || filter === 'stale') {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      leadsToEmail = leadsToEmail.filter(l => 
        !l.lastReachedOut || new Date(l.lastReachedOut) < thirtyDaysAgo
      );
    }

    if (leadsToEmail.length === 0) {
      return {
        success: false,
        message: "I couldn't find any leads with email addresses matching your criteria. Try adjusting the filter (e.g., 'all leads', 'cold leads', 'my leads')."
      };
    }

    if (leadsToEmail.length > 20) {
      return {
        success: false,
        message: `Found ${leadsToEmail.length} leads. To prevent spam issues, I can send to a maximum of 20 leads at once. Would you like me to start with the first 20, or narrow down with a filter like "cold leads" or "my leads"?`
      };
    }

    const openai = getOpenAI();
    if (!openai) {
      return {
        success: false,
        message: "AI personalization requires an OpenAI API key. Please configure it in your settings."
      };
    }
    
    const progress: OutreachProgress = {
      total: leadsToEmail.length,
      sent: 0,
      failed: 0
    };

    const results: { lead: string; status: 'sent' | 'failed'; error?: string; contextUsed?: string }[] = [];

    console.log(`[CrmOutreach] Pre-syncing IMAP inbox before bulk outreach...`);
    try {
      const { createBusinessEmailService: createBizEmail } = await import("../../businessEmailService");
      const bizService = await createBizEmail(context.organizationId, context.userId);
      if (bizService) {
        await bizService.syncInbox(50);
        console.log(`[CrmOutreach] IMAP pre-sync completed`);
      }
    } catch (err) {
      console.warn(`[CrmOutreach] IMAP pre-sync failed (non-blocking):`, err);
    }

    for (let i = 0; i < leadsToEmail.length; i++) {
      const lead = leadsToEmail[i];
      progress.currentLead = lead.name;
      
      if (progressCallback) {
        progressCallback({ ...progress });
      }

      console.log(`[CrmOutreach] Processing lead ${i + 1}/${leadsToEmail.length}: ${lead.name} - gathering full context...`);

      try {
        const leadContext = await gatherLeadEmailContext(
          context.organizationId,
          context.userId,
          lead.id,
          lead.email!,
          true
        );
        const contextBlock = formatContextForAI(leadContext);

        let contextUsed = '';
        if (leadContext.emailHistory.length > 0) contextUsed += `${leadContext.emailHistory.length} emails`;
        if (leadContext.workboardInsights) contextUsed += (contextUsed ? ', ' : '') + 'workboard';
        if (leadContext.inventoryMatches.length > 0) contextUsed += (contextUsed ? ', ' : '') + `${leadContext.inventoryMatches.length} properties`;
        if (leadContext.imapSynced) contextUsed += (contextUsed ? ', ' : '') + 'inbox synced';

        const aiResponse = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: `You are a professional real estate email writer for Al Basel Group of Companies. Write personalized, professional emails using ALL available context about each lead.

Rules:
- Keep emails concise (3-5 paragraphs max)
- Reference previous email conversations if they exist - maintain conversation continuity
- Use workboard research notes and insights to deeply personalize the email
- If relevant properties from inventory match the lead's needs/interests, mention 1-2 specifically
- Be warm but professional
- Include a clear call-to-action
- Don't be pushy or salesy
- If they haven't been contacted before, write an introduction email
- If there's conversation history, write a natural follow-up referencing the last discussion
- End with "Best regards," followed by the sender's actual name (provided below). Do NOT add company name, job title, or contact info after the name - the email signature is added automatically.
- CRITICAL: Never use bracket placeholders like "[Your Name]", "[Property Name]", "[Company Name]", etc. You have all the real information - use it directly.
- The sender's name is provided - always use it exactly as given for the sign-off

Return JSON: {"subject": "email subject", "body": "email body text"}`
            },
            {
              role: 'user',
              content: `Write a personalized email for this lead. Purpose: ${purpose}

${contextBlock}

IMPORTANT - Sender's actual name is: ${context.userName || 'The Team'}
Sign off the email as: ${context.userName || 'The Team'}
Do NOT write [Your Name] - write "${context.userName || 'The Team'}" instead.`
            }
          ],
          response_format: { type: 'json_object' },
          temperature: 0.7,
          max_tokens: 600
        });

        let emailContent: { subject?: string; body?: string } = {};
        try {
          emailContent = JSON.parse(aiResponse.choices[0].message.content || '{}');
        } catch {
          throw new Error('AI returned invalid response format');
        }
        const bulkSenderName = context.userName || 'The Team';
        const subject = emailContent.subject || `Follow-up from ${bulkSenderName}`;
        let body = emailContent.body || '';

        if (!body) {
          throw new Error('AI failed to generate email content');
        }

        const bulkCompanyName = await getCompanyDisplayName(context.organizationId);
        body = stripPlaceholders(body, bulkSenderName, bulkCompanyName);

        const sendResult = await sendViaBusinessOrMailgun(
          context.organizationId,
          context.userId,
          bulkSenderName,
          lead.email!,
          subject,
          body,
          leadContext.catalogueHtml || undefined
        );

        if (!sendResult.success) {
          throw new Error(sendResult.error || 'Email send failed');
        }

        await db.update(clients)
          .set({
            lastReachedOut: new Date(),
            totalReachOutAttempts: (lead.totalReachOutAttempts || 0) + 1
          })
          .where(eq(clients.id, lead.id));

        progress.sent++;
        results.push({ lead: lead.name, status: 'sent', contextUsed: contextUsed || 'basic' });
        console.log(`[CrmOutreach] ✓ Email sent to ${lead.name} (context: ${contextUsed || 'basic'})`);

      } catch (error) {
        progress.failed++;
        results.push({ lead: lead.name, status: 'failed', error: String(error) });
        console.error(`[CrmOutreach] ✗ Failed to email ${lead.name}:`, error);
      }

      if (i < leadsToEmail.length - 1) {
        console.log(`[CrmOutreach] Waiting ${emailInterval / 1000} seconds before next email...`);
        await new Promise(resolve => setTimeout(resolve, emailInterval));
      }
    }

    const successList = results.filter(r => r.status === 'sent').map(r => 
      `✓ ${r.lead}${r.contextUsed ? ` (used: ${r.contextUsed})` : ''}`
    ).join('\n');
    const failList = results.filter(r => r.status === 'failed').map(r => `✗ ${r.lead}`).join('\n');

    let resultMessage = `Outreach complete! Each email was personalized using inbox history, workboard research, CRM data, and available inventory.\n\n`;
    resultMessage += `Sent: ${progress.sent} | Failed: ${progress.failed}\n\n`;
    
    if (successList) {
      resultMessage += `Successfully emailed:\n${successList}\n\n`;
    }
    if (failList) {
      resultMessage += `Failed to email:\n${failList}`;
    }

    return {
      success: progress.sent > 0,
      message: resultMessage,
      visualData: {
        type: 'outreach_summary',
        sent: progress.sent,
        failed: progress.failed,
        total: progress.total,
        results
      }
    };

  } catch (error) {
    console.error('[MessageExecutor] Sequential outreach error:', error);
    return {
      success: false,
      message: "Something went wrong while sending the outreach emails. Please try again."
    };
  }
}
