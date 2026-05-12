import { db } from './db';
import { organizations, emailMessages, clients, businessEmailConfigs, users, workboards, inventory } from '@shared/schema';
import { eq, and, desc, ilike, isNull, or, sql, gte, lte } from 'drizzle-orm';
import { createBusinessEmailService } from './businessEmailService';
import { getOrgSignatureConfig, generateEmailSignatureHtml, generateEmailSignatureText, getCompanyDisplayName } from './emailSignature';
import { extractPreferencesWithAI, findMatchingProperties, generatePropertyCatalogueHtml, type FullLeadContext, type LeadPreferences } from './inventoryMatcher';
import OpenAI from 'openai';

let openaiClient: OpenAI | null = null;
function getOpenAIClient(): OpenAI | null {
  if (!process.env.OPENAI_API_KEY) return null;
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openaiClient;
}

interface AutoReplyResult {
  processed: number;
  replied: number;
  skipped: number;
  errors: number;
}

interface DeepLeadContext {
  lead: any | null;
  recentEmails: {
    subject: string | null;
    bodyText: string | null;
    isInbound: boolean | null;
    sentAt: Date | null;
    fromEmail: string;
    toEmail: string;
  }[];
  hasContext: boolean;
  workboardInsights: {
    researchData: any[];
    relevantData: any;
    plan: any[];
    progressNotes: string;
  } | null;
  inventoryMatches: any[];
  catalogueHtml: string;
}

function isOutsideBusinessHours(org: any): boolean {
  if (!org.ariaAutoReplyEnabled) return false;

  const tz = org.businessTimezone || 'Asia/Dubai';
  const now = new Date();
  
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
    weekday: 'long',
  });
  
  const parts = formatter.formatToParts(now);
  const hour = parseInt(parts.find(p => p.type === 'hour')?.value || '0');
  const minute = parseInt(parts.find(p => p.type === 'minute')?.value || '0');
  const weekday = (parts.find(p => p.type === 'weekday')?.value || 'Monday').toLowerCase();
  
  const currentMinutes = hour * 60 + minute;
  
  const businessDays = (org.businessDays as string[] | null) || ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
  if (!businessDays.includes(weekday)) return true;
  
  const [startH, startM] = (org.businessHoursStart || '09:00').split(':').map(Number);
  const [endH, endM] = (org.businessHoursEnd || '18:00').split(':').map(Number);
  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;
  
  return currentMinutes < startMinutes || currentMinutes > endMinutes;
}

async function getDeepLeadContext(
  organizationId: string,
  fromEmail: string,
  currentEmailBody: string
): Promise<DeepLeadContext> {
  const context: DeepLeadContext = {
    lead: null,
    recentEmails: [],
    hasContext: false,
    workboardInsights: null,
    inventoryMatches: [],
    catalogueHtml: '',
  };

  const [leadResults, recentEmails] = await Promise.all([
    db.select().from(clients)
      .where(and(
        eq(clients.organizationId, organizationId),
        ilike(clients.email, fromEmail)
      ))
      .limit(1),
    
    db.select({
      subject: emailMessages.subject,
      bodyText: emailMessages.bodyText,
      isInbound: emailMessages.isInbound,
      sentAt: emailMessages.sentAt,
      fromEmail: emailMessages.fromEmail,
      toEmail: emailMessages.toEmail,
    })
    .from(emailMessages)
    .where(and(
      eq(emailMessages.organizationId, organizationId),
      or(
        ilike(emailMessages.fromEmail, fromEmail),
        ilike(emailMessages.toEmail, fromEmail)
      )
    ))
    .orderBy(desc(emailMessages.sentAt))
    .limit(15),
  ]);

  const lead = leadResults[0] || null;
  context.lead = lead;
  context.recentEmails = recentEmails;
  context.hasContext = lead !== null || recentEmails.length > 1;

  if (lead) {
    try {
      const workboardData = await db.select().from(workboards).where(
        and(
          eq(workboards.organizationId, organizationId),
          eq(workboards.crmLeadId, lead.id),
          eq(workboards.status, 'active')
        )
      ).limit(3);

      if (workboardData.length > 0) {
        const combined = {
          researchData: [] as any[],
          relevantData: {} as any,
          plan: [] as any[],
          progressNotes: '',
        };
        for (const wb of workboardData) {
          if (Array.isArray(wb.researchData)) combined.researchData.push(...(wb.researchData as any[]));
          if (wb.relevantData && typeof wb.relevantData === 'object') {
            Object.assign(combined.relevantData, wb.relevantData);
          }
          if (Array.isArray(wb.plan)) combined.plan.push(...(wb.plan as any[]));
          if (wb.progressNotes) combined.progressNotes += wb.progressNotes + '\n';
        }
        context.workboardInsights = combined;
      }
    } catch (err) {
      console.warn('[AriaAutoReply] Workboard fetch failed (non-blocking):', err);
    }

    try {
      const fullContext: FullLeadContext = {
        lead,
        emailHistory: recentEmails.map(e => ({
          direction: e.isInbound ? 'from_lead' : 'to_lead',
          subject: e.subject || 'No subject',
          snippet: (e.bodyText || '').substring(0, 400),
          date: e.sentAt ? new Date(e.sentAt).toLocaleDateString() : 'Unknown',
        })),
        workboardInsights: context.workboardInsights,
      };

      const preferences = await extractPreferencesWithAI(fullContext);

      const customerReplyPrefs = await analyzeCustomerReplyForPreferences(currentEmailBody, lead);
      const mergedPrefs = mergePreferences(preferences, customerReplyPrefs);

      const matched = await findMatchingProperties(organizationId, mergedPrefs, 6);
      context.inventoryMatches = matched;
      if (matched.length > 0) {
        context.catalogueHtml = generatePropertyCatalogueHtml(matched);
        console.log(`[AriaAutoReply] Matched ${matched.length} properties for ${fromEmail}, top score: ${matched[0]?.matchScore}`);
      }
    } catch (matchErr) {
      console.warn('[AriaAutoReply] Inventory matching failed (non-blocking):', matchErr);
    }
  } else {
    try {
      const customerReplyPrefs = await analyzeCustomerReplyForPreferences(currentEmailBody, null);
      if (customerReplyPrefs.confidence > 0.2) {
        const matched = await findMatchingProperties(organizationId, customerReplyPrefs, 6);
        context.inventoryMatches = matched;
        if (matched.length > 0) {
          context.catalogueHtml = generatePropertyCatalogueHtml(matched);
          console.log(`[AriaAutoReply] Matched ${matched.length} properties from email content for unknown contact ${fromEmail}`);
        }
      }
    } catch (err) {
      console.warn('[AriaAutoReply] Unknown contact inventory matching failed (non-blocking):', err);
    }
  }

  return context;
}

async function analyzeCustomerReplyForPreferences(
  emailBody: string,
  lead: any | null
): Promise<LeadPreferences> {
  const openai = getOpenAIClient();
  if (!openai || !emailBody || emailBody.trim().length < 10) {
    return { confidence: 0 };
  }

  try {
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.1,
      max_tokens: 500,
      messages: [
        {
          role: 'system',
          content: `You are a real estate preference analyzer. Analyze the customer's email reply to extract what they are looking for.
The customer may be:
- Confirming interest in what was previously discussed
- Changing their requirements (different area, budget, property type, etc.)
- Asking about something completely new
- Expressing disinterest in current offerings and wanting alternatives

Extract any property preferences mentioned. Return ONLY valid JSON:
{
  "priceType": "rent" or "sale" (if mentioned),
  "maxBudget": number (if mentioned),
  "minBudget": number (if mentioned),
  "currency": "AED",
  "bedrooms": number (if mentioned),
  "propertyType": "apartment"|"villa"|"townhouse"|etc (if mentioned),
  "propertyTypes": ["type1", "type2"] (if multiple mentioned),
  "area": "main area" (if mentioned),
  "preferredAreas": ["area1", "area2"] (if mentioned),
  "lifestyle": ["feature1", "feature2"] (if mentioned),
  "customerIntent": "interested"|"changed_requirements"|"new_request"|"not_interested"|"question"|"general",
  "customerSentiment": "positive"|"neutral"|"negative"|"urgent",
  "specificRequest": "brief description of what customer is specifically asking for",
  "confidence": 0.0 to 1.0
}
Only include fields you can actually determine from the email. If the email doesn't mention property preferences, still analyze the intent and sentiment.`
        },
        {
          role: 'user',
          content: `Customer email:\n${emailBody.substring(0, 1500)}\n\n${lead ? `CRM context: ${lead.name}, ${lead.dealDescription || 'no deal info'}, tags: ${(lead.tags || []).join(', ')}` : 'No CRM record for this contact.'}`
        }
      ],
    });

    const content = response.choices?.[0]?.message?.content?.trim() || '';
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return { confidence: 0 };

    const parsed = JSON.parse(jsonMatch[0]);
    return {
      priceType: parsed.priceType,
      maxBudget: parsed.maxBudget,
      minBudget: parsed.minBudget,
      currency: parsed.currency || 'AED',
      bedrooms: parsed.bedrooms,
      propertyType: parsed.propertyType,
      propertyTypes: parsed.propertyTypes,
      area: parsed.area,
      preferredAreas: parsed.preferredAreas,
      lifestyle: parsed.lifestyle,
      mustHaveFeatures: parsed.mustHaveFeatures,
      urgency: parsed.urgency,
      confidence: parsed.confidence || 0.3,
      ...(parsed.customerIntent && { customerIntent: parsed.customerIntent }),
      ...(parsed.customerSentiment && { customerSentiment: parsed.customerSentiment }),
      ...(parsed.specificRequest && { specificRequest: parsed.specificRequest }),
    } as LeadPreferences & { customerIntent?: string; customerSentiment?: string; specificRequest?: string };
  } catch (err) {
    console.warn('[AriaAutoReply] Customer reply preference analysis failed:', err);
    return { confidence: 0 };
  }
}

function mergePreferences(existing: LeadPreferences, fromReply: LeadPreferences & { customerIntent?: string }): LeadPreferences {
  if (fromReply.confidence < 0.2) return existing;

  const intent = (fromReply as any).customerIntent;
  if (intent === 'changed_requirements' || intent === 'new_request') {
    return {
      ...existing,
      ...(fromReply.priceType && { priceType: fromReply.priceType }),
      ...(fromReply.maxBudget && { maxBudget: fromReply.maxBudget }),
      ...(fromReply.minBudget && { minBudget: fromReply.minBudget }),
      ...(fromReply.bedrooms !== undefined && { bedrooms: fromReply.bedrooms }),
      ...(fromReply.propertyType && { propertyType: fromReply.propertyType }),
      ...(fromReply.propertyTypes && { propertyTypes: fromReply.propertyTypes }),
      ...(fromReply.area && { area: fromReply.area }),
      ...(fromReply.preferredAreas && { preferredAreas: fromReply.preferredAreas }),
      ...(fromReply.lifestyle && { lifestyle: fromReply.lifestyle }),
      ...(fromReply.mustHaveFeatures && { mustHaveFeatures: fromReply.mustHaveFeatures }),
      confidence: Math.max(existing.confidence, fromReply.confidence),
    };
  }

  return {
    ...existing,
    ...(fromReply.area && !existing.area && { area: fromReply.area }),
    ...(fromReply.preferredAreas && !existing.preferredAreas && { preferredAreas: fromReply.preferredAreas }),
    ...(fromReply.bedrooms !== undefined && existing.bedrooms === undefined && { bedrooms: fromReply.bedrooms }),
    ...(fromReply.propertyType && !existing.propertyType && { propertyType: fromReply.propertyType }),
    ...(fromReply.lifestyle && { lifestyle: [...(existing.lifestyle || []), ...(fromReply.lifestyle || [])].filter((v, i, a) => a.indexOf(v) === i) }),
    confidence: Math.max(existing.confidence, fromReply.confidence),
  };
}

async function generateContextAwareReply(
  inboundEmail: { subject: string; bodyText: string; fromName: string; fromEmail: string },
  leadContext: DeepLeadContext,
  companyName: string,
  senderName: string,
): Promise<{ replyText: string; replyHtml: string; confidence: 'high' | 'medium' | 'low'; catalogueHtml: string }> {
  const openai = getOpenAIClient();
  if (!openai) {
    return { ...getPoliteHoldReply(inboundEmail.fromName, companyName, senderName), catalogueHtml: '' };
  }

  const conversationHistory = leadContext.recentEmails
    .slice(0, 8)
    .reverse()
    .map(e => {
      const dir = e.isInbound ? 'CUSTOMER' : 'OUR TEAM';
      return `[${dir}] Subject: "${e.subject || 'No subject'}"\n${(e.bodyText || '').substring(0, 500)}`;
    })
    .join('\n---\n');

  let leadInfo = '';
  if (leadContext.lead) {
    const l = leadContext.lead;
    leadInfo = `
== CRM LEAD DATA ==
- Name: ${l.name || 'Unknown'}
- Company: ${l.company || 'Unknown'}
- Status: ${l.status || 'Unknown'}
- Temperature: ${l.leadTemperature || l.temperature || 'Unknown'}
- Deal: ${l.dealDescription || 'No deal info'}
- Deal Value: ${l.value ? `${l.currency || 'AED'} ${l.value}` : 'Not specified'}
- Notes: ${(l.notes || '').substring(0, 400)}
- Tags: ${(l.tags || []).join(', ')}
- Industry: ${l.industry || 'Unknown'}
- Source: ${l.source || 'Unknown'}
- Last Contacted: ${l.lastReachedOut ? new Date(l.lastReachedOut).toLocaleDateString() : 'Never'}
- Total Outreach: ${l.totalReachOutAttempts || 0} attempts`;
  } else {
    leadInfo = '== CRM DATA ==\nNo CRM record found for this contact. This may be a new inquiry.';
  }

  let workboardInfo = '';
  if (leadContext.workboardInsights) {
    const wb = leadContext.workboardInsights;
    workboardInfo = '\n== WORKBOARD RESEARCH & NOTES ==\n';
    if (wb.researchData.length > 0) {
      workboardInfo += `Research findings: ${JSON.stringify(wb.researchData.slice(0, 3))}\n`;
    }
    if (Object.keys(wb.relevantData).length > 0) {
      workboardInfo += `Key insights: ${JSON.stringify(wb.relevantData)}\n`;
    }
    if (wb.progressNotes.trim()) {
      workboardInfo += `Progress notes: ${wb.progressNotes.trim().substring(0, 500)}\n`;
    }
  }

  let inventoryInfo = '';
  if (leadContext.inventoryMatches.length > 0) {
    inventoryInfo = `\n== MATCHING PROPERTIES FROM OUR INVENTORY (${leadContext.inventoryMatches.length} matches) ==\n`;
    inventoryInfo += `These properties match the customer's needs. A visual catalogue with photos will be AUTOMATICALLY appended after your reply.\n\n`;
    for (const p of leadContext.inventoryMatches.slice(0, 6)) {
      inventoryInfo += `- ${p.title}`;
      if (p.area) inventoryInfo += ` | ${p.area}`;
      if (p.price) inventoryInfo += ` | ${p.currency || 'AED'} ${Number(p.price).toLocaleString()} (${p.priceType || 'sale'})`;
      if (p.bedrooms !== undefined) inventoryInfo += ` | ${p.bedrooms === 0 ? 'Studio' : p.bedrooms + 'BR'}`;
      if (p.sizeSqft) inventoryInfo += ` | ${Number(p.sizeSqft).toLocaleString()} sqft`;
      inventoryInfo += `\n  Match reasons: ${p.matchReasons.join(', ')}`;
      inventoryInfo += '\n';
    }
  }

  try {
    const hasInventory = leadContext.inventoryMatches.length > 0;
    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.4,
      max_tokens: 800,
      messages: [
        {
          role: 'system',
          content: `You are a highly intelligent, context-sensitive AI assistant for ${companyName}, a real estate company. You are replying to a customer's email.

YOUR CORE BEHAVIOR - BE DEEPLY CONTEXTUAL:
1. READ the customer's message CAREFULLY. Understand exactly what they are saying, asking, or feeling.
2. If they are responding to a previous conversation, reference that conversation naturally.
3. If they express disinterest in what was previously offered and ask for something else, acknowledge their change of direction warmly and pivot.
4. If they ask about specific properties, areas, budgets, or features - respond specifically to THOSE.
5. NEVER send a generic "we received your message" reply when you have context to give a meaningful response.

INVENTORY HANDLING:
${hasInventory ? `- You have ${leadContext.inventoryMatches.length} matching properties from our inventory. Reference the top 2-3 specifically in your reply with real details (price, area, bedrooms, features).
- A visual property catalogue with photos will be AUTOMATICALLY appended below your reply text, so mention "I've included some options below for you to review" or similar.
- Be enthusiastic but not pushy about the properties.` : `- No matching properties were found in our current inventory for what the customer is looking for.
- In this case, warmly acknowledge their request and tell them: "I'd like to find the best options for you. Let me check with our team and we'll get back to you shortly with some suitable properties" or "Our team will reach out to you via call to discuss your specific requirements."
- Do NOT pretend you have properties to show.`}

CONFIDENCE LEVELS:
- HIGH: You have rich context (CRM data + conversation history + inventory matches) and can give a specific, helpful reply
- MEDIUM: You have some context, can address their question partially, and mention team follow-up for details
- LOW: Complex/sensitive topic (pricing negotiations, complaints, legal, contracts) - acknowledge and defer to team

CRITICAL RULES:
1. Be warm, personal, and show you LISTENED to what they said
2. Reference their specific words/requests - don't be vague
3. If they mentioned a preference change, say "I understand you're now looking for [X] instead" 
4. NEVER fabricate property details, prices, or features not in the data
5. NEVER discuss discounts, negotiation, or make financial commitments
6. Sign off as "${senderName}" - NOT as an AI
7. Keep replies focused: 2-3 paragraphs for medium, 3-4 for high confidence
8. Always include next steps: either "check out the properties below" or "our team will reach out"

Reply in JSON format: { "replyText": "plain text reply", "replyHtml": "HTML formatted reply with <p> tags", "confidence": "high|medium|low" }`
        },
        {
          role: 'user',
          content: `CUSTOMER'S NEW EMAIL (this is what we're replying to):
From: ${inboundEmail.fromName} <${inboundEmail.fromEmail}>
Subject: ${inboundEmail.subject || '(No subject)'}
Body:
${(inboundEmail.bodyText || '').substring(0, 1500)}

${leadInfo}
${workboardInfo}

== FULL CONVERSATION HISTORY (oldest to newest) ==
${conversationHistory || 'No previous conversation history - this is a first contact.'}

${inventoryInfo || '== INVENTORY ==\nNo matching properties found for this customer\'s criteria.'}

Generate a deeply contextual, specific reply that directly addresses what the customer said.`
        }
      ],
    });

    const content = response.choices[0]?.message?.content || '';
    
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          replyText: parsed.replyText || '',
          replyHtml: parsed.replyHtml || parsed.replyText?.split('\n').map((l: string) => `<p>${l || '&nbsp;'}</p>`).join('') || '',
          confidence: parsed.confidence || 'low',
          catalogueHtml: leadContext.catalogueHtml || '',
        };
      }
    } catch {
    }

    return { ...getPoliteHoldReply(inboundEmail.fromName, companyName, senderName), catalogueHtml: '' };
  } catch (error) {
    console.error('[AriaAutoReply] OpenAI error:', error);
    return { ...getPoliteHoldReply(inboundEmail.fromName, companyName, senderName), catalogueHtml: '' };
  }
}

function getPoliteHoldReply(
  recipientName: string,
  companyName: string,
  senderName: string,
): { replyText: string; replyHtml: string; confidence: 'high' | 'medium' | 'low' } {
  const greeting = recipientName && recipientName !== 'unknown' ? `Hi ${recipientName.split(' ')[0]}` : 'Hello';
  
  const replyText = `${greeting},\n\nThank you for reaching out to ${companyName}. We've received your message and a member of our team will get back to you shortly during our business hours.\n\nBest regards,\n${senderName}`;
  const replyHtml = `<p>${greeting},</p><p>Thank you for reaching out to ${companyName}. We've received your message and a member of our team will get back to you shortly during our business hours.</p><p>Best regards,<br>${senderName}</p>`;
  
  return { replyText, replyHtml, confidence: 'low' };
}

export async function runAriaAutoReplyCheck(): Promise<AutoReplyResult> {
  const result: AutoReplyResult = { processed: 0, replied: 0, skipped: 0, errors: 0 };

  try {
    const allOrgs = await db.select()
      .from(organizations)
      .where(eq(organizations.ariaAutoReplyEnabled, true));

    if (allOrgs.length === 0) return result;

    for (const org of allOrgs) {
      try {
        const orgResult = await processOrgAutoReplies(org);
        result.processed += orgResult.processed;
        result.replied += orgResult.replied;
        result.skipped += orgResult.skipped;
        result.errors += orgResult.errors;
      } catch (error) {
        console.error(`[AriaAutoReply] Error processing org ${org.id}:`, error);
        result.errors++;
      }
    }

    if (result.replied > 0) {
      console.log(`[AriaAutoReply] Auto-reply summary: ${result.replied} replies sent, ${result.skipped} skipped, ${result.errors} errors`);
    }
  } catch (error) {
    console.error('[AriaAutoReply] Fatal error:', error);
  }

  return result;
}

async function processOrgAutoReplies(org: any): Promise<AutoReplyResult> {
  const result: AutoReplyResult = { processed: 0, replied: 0, skipped: 0, errors: 0 };

  if (!isOutsideBusinessHours(org)) {
    return result;
  }

  console.log(`[AriaAutoReply] Outside business hours for org ${org.id}, checking for unanswered emails...`);

  const waitMinutes = org.ariaAutoReplyAfterMinutes || 30;
  const cutoffTime = new Date(Date.now() - waitMinutes * 60 * 1000);
  const maxAgeHours = 4;
  const oldestTime = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000);

  const configs = await db.select()
    .from(businessEmailConfigs)
    .where(and(
      eq(businessEmailConfigs.organizationId, org.id),
      eq(businessEmailConfigs.isActive, true)
    ));

  if (configs.length === 0) return result;

  for (const config of configs) {
    try {
      if (!config.userId) continue;
      const configUserId = config.userId;

      try {
        const emailService = await createBusinessEmailService(org.id, configUserId);
        if (emailService) {
          const syncResult = await emailService.syncInbox(30);
          console.log(`[AriaAutoReply] Synced inbox for config ${config.id}: ${syncResult.synced} new messages`);
        }
      } catch (syncError: any) {
        console.warn(`[AriaAutoReply] Inbox sync failed for config ${config.id} (continuing):`, syncError.message);
      }
      const configUser = await db.select({ id: users.id, name: users.name, jobTitle: users.jobTitle })
        .from(users)
        .where(eq(users.id, configUserId))
        .limit(1);

      const senderUser = configUser[0];
      if (!senderUser) continue;

      const unansweredEmails = await db.select()
        .from(emailMessages)
        .where(and(
          eq(emailMessages.configId, config.id),
          eq(emailMessages.isInbound, true),
          eq(emailMessages.ariaAutoReplied, false),
          lte(emailMessages.sentAt, cutoffTime),
          gte(emailMessages.sentAt, oldestTime),
        ))
        .orderBy(desc(emailMessages.sentAt))
        .limit(20);

      for (const email of unansweredEmails) {
        result.processed++;
        
        try {
          const hasReply = await db.select({ id: emailMessages.id })
            .from(emailMessages)
            .where(and(
              eq(emailMessages.configId, config.id),
              eq(emailMessages.isInbound, false),
              ilike(emailMessages.toEmail, email.fromEmail),
              gte(emailMessages.sentAt, email.sentAt || new Date()),
            ))
            .limit(1);

          if (hasReply.length > 0) {
            await db.update(emailMessages)
              .set({ ariaAutoReplied: true })
              .where(eq(emailMessages.id, email.id));
            result.skipped++;
            continue;
          }

          const ownEmail = config.emailAddress.toLowerCase();
          if (email.fromEmail.toLowerCase() === ownEmail) {
            result.skipped++;
            continue;
          }

          if (email.fromEmail.toLowerCase().includes('noreply') || 
              email.fromEmail.toLowerCase().includes('no-reply') ||
              email.fromEmail.toLowerCase().includes('mailer-daemon') ||
              email.fromEmail.toLowerCase().includes('postmaster')) {
            await db.update(emailMessages)
              .set({ ariaAutoReplied: true })
              .where(eq(emailMessages.id, email.id));
            result.skipped++;
            continue;
          }

          const companyName = await getCompanyDisplayName(org.id);

          const leadContext = await getDeepLeadContext(org.id, email.fromEmail, email.bodyText || '');
          
          const reply = await generateContextAwareReply(
            {
              subject: email.subject || '',
              bodyText: email.bodyText || '',
              fromName: email.fromName || email.fromEmail,
              fromEmail: email.fromEmail,
            },
            leadContext,
            companyName,
            senderUser.name,
          );

          let finalHtml = reply.replyHtml;
          let finalText = reply.replyText;

          if (reply.catalogueHtml) {
            finalHtml = `${reply.replyHtml}${reply.catalogueHtml}`;
          }

          const sigConfig = await getOrgSignatureConfig(org.id);
          if (sigConfig?.emailSignatureEnabled) {
            const sigHtml = generateEmailSignatureHtml(senderUser.name, senderUser.jobTitle || '', sigConfig);
            const sigText = generateEmailSignatureText(senderUser.name, senderUser.jobTitle || '', sigConfig);
            finalHtml = `${finalHtml}${sigHtml}`;
            finalText = `${finalText}\n\n${sigText}`;
          }

          const emailService = await createBusinessEmailService(org.id, senderUser.id);
          if (!emailService) {
            result.skipped++;
            continue;
          }

          const replySubject = (email.subject || '').startsWith('Re:') 
            ? email.subject! 
            : `Re: ${email.subject || 'Your message'}`;

          const threadingHeaders: { inReplyTo?: string; references?: string } = {};
          if (email.messageId) {
            threadingHeaders.inReplyTo = email.messageId;
            const existingRefs = email.references || '';
            threadingHeaders.references = existingRefs 
              ? `${existingRefs} ${email.messageId}`
              : email.messageId;
          }

          const sendResult = await emailService.sendEmail({
            to: email.fromEmail,
            subject: replySubject,
            text: finalText,
            html: finalHtml,
            ...threadingHeaders,
          });

          if (sendResult.success) {
            await db.update(emailMessages)
              .set({ ariaAutoReplied: true })
              .where(eq(emailMessages.id, email.id));
            result.replied++;
            
            const contextSummary = [
              leadContext.lead ? 'CRM data' : null,
              leadContext.recentEmails.length > 1 ? `${leadContext.recentEmails.length} conversation emails` : null,
              leadContext.workboardInsights ? 'workboard research' : null,
              leadContext.inventoryMatches.length > 0 ? `${leadContext.inventoryMatches.length} properties` : null,
            ].filter(Boolean).join(', ');
            
            console.log(`[AriaAutoReply] Sent context-aware reply to ${email.fromEmail} (confidence: ${reply.confidence}, context: ${contextSummary || 'basic'}, threaded: ${!!threadingHeaders.inReplyTo})`);
          } else {
            result.errors++;
            console.error(`[AriaAutoReply] Failed to send to ${email.fromEmail}:`, sendResult.error);
          }
        } catch (emailError) {
          console.error(`[AriaAutoReply] Error processing email ${email.id}:`, emailError);
          result.errors++;
        }
      }
    } catch (configError) {
      console.error(`[AriaAutoReply] Error with config ${config.id}:`, configError);
      result.errors++;
    }
  }

  return result;
}
