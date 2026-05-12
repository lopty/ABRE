import { db } from "../db";
import { clients, emailMessages, workboards, inventory } from "@shared/schema";
import { eq, and, or, ilike, desc, sql } from "drizzle-orm";
import { createBusinessEmailService } from "../businessEmailService";
import { extractLeadPreferences, extractPreferencesWithAI, findMatchingProperties, generatePropertyCatalogueHtml, type MatchedProperty, type FullLeadContext } from "../inventoryMatcher";

export interface LeadEmailContext {
  lead: {
    name: string;
    email: string;
    company?: string;
    status?: string;
    temperature?: string;
    dealDescription?: string;
    dealValue?: string;
    currency?: string;
    industry?: string;
    source?: string;
    lastContacted?: string;
    totalOutreach?: number;
    successfulContacts?: number;
    notes?: string;
    tags?: string[];
  };
  emailHistory: {
    direction: string;
    subject: string;
    snippet: string;
    date: string;
  }[];
  workboardInsights: {
    researchData: any[];
    relevantData: any;
    plan: any[];
    progressNotes: string;
  } | null;
  inventoryMatches: MatchedProperty[];
  catalogueHtml: string;
  imapSynced: boolean;
}

export async function gatherLeadEmailContext(
  organizationId: string,
  userId: string,
  leadId: string,
  leadEmail: string,
  skipImapSync: boolean = false
): Promise<LeadEmailContext> {
  const context: LeadEmailContext = {
    lead: { name: '', email: leadEmail },
    emailHistory: [],
    workboardInsights: null,
    inventoryMatches: [],
    catalogueHtml: '',
    imapSynced: false,
  };

  const [leadData, emailHistory, workboardData, imapResult] = await Promise.all([
    db.select().from(clients).where(
      and(eq(clients.id, leadId), eq(clients.organizationId, organizationId))
    ).limit(1),

    db.select({
      direction: sql<string>`CASE WHEN ${emailMessages.isInbound} THEN 'from_lead' ELSE 'to_lead' END`,
      subject: emailMessages.subject,
      bodyText: emailMessages.bodyText,
      sentAt: emailMessages.sentAt,
    })
    .from(emailMessages)
    .where(
      and(
        eq(emailMessages.organizationId, organizationId),
        or(
          ilike(emailMessages.toEmail, leadEmail),
          ilike(emailMessages.fromEmail, leadEmail),
          eq(emailMessages.linkedClientId, leadId)
        )
      )
    )
    .orderBy(desc(emailMessages.sentAt))
    .limit(10),

    db.select().from(workboards).where(
      and(
        eq(workboards.organizationId, organizationId),
        eq(workboards.crmLeadId, leadId),
        eq(workboards.status, 'active')
      )
    ).limit(3),

    skipImapSync ? Promise.resolve(false) : syncImapForUser(organizationId, userId),
  ]);

  if (leadData[0]) {
    const l = leadData[0];
    context.lead = {
      name: l.name,
      email: l.email || leadEmail,
      company: l.company || undefined,
      status: l.status || undefined,
      temperature: l.leadTemperature || undefined,
      dealDescription: l.dealDescription || undefined,
      dealValue: l.value ? String(l.value) : undefined,
      currency: l.currency || undefined,
      industry: l.industry || undefined,
      source: l.source || undefined,
      lastContacted: l.lastReachedOut ? new Date(l.lastReachedOut).toLocaleDateString() : undefined,
      totalOutreach: l.totalReachOutAttempts || 0,
      successfulContacts: l.successfulReachOuts || 0,
      notes: l.notes || undefined,
      tags: (l.tags as string[]) || [],
    };
  }

  context.emailHistory = emailHistory.map(e => ({
    direction: e.direction,
    subject: e.subject || 'No subject',
    snippet: (e.bodyText || '').substring(0, 400),
    date: e.sentAt ? new Date(e.sentAt).toLocaleDateString() : 'Unknown',
  }));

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

  try {
    const fullContext: FullLeadContext = {
      lead: leadData[0] || context.lead,
      emailHistory: context.emailHistory,
      workboardInsights: context.workboardInsights,
    };
    const preferences = await extractPreferencesWithAI(fullContext);
    console.log('[EmailContext] Extracted preferences:', {
      priceType: preferences.priceType,
      maxBudget: preferences.maxBudget,
      bedrooms: preferences.bedrooms,
      propertyType: preferences.propertyType,
      area: preferences.area,
      preferredAreas: preferences.preferredAreas,
      confidence: preferences.confidence,
    });
    const matched = await findMatchingProperties(organizationId, preferences, 6);
    context.inventoryMatches = matched;
    if (matched.length > 0) {
      context.catalogueHtml = generatePropertyCatalogueHtml(matched);
      console.log(`[EmailContext] Matched ${matched.length} properties for lead ${context.lead.name}, top score: ${matched[0]?.matchScore}`);
    }
  } catch (matchErr) {
    console.warn('[EmailContext] Inventory matching failed (non-blocking):', matchErr);
  }

  context.imapSynced = imapResult;

  return context;
}

async function syncImapForUser(organizationId: string, userId: string): Promise<boolean> {
  try {
    const emailService = await createBusinessEmailService(organizationId, userId);
    if (!emailService) return false;
    const result = await emailService.syncInbox(30);
    console.log(`[EmailContext] IMAP synced ${result.synced} new messages for user ${userId}`);
    return true;
  } catch (error) {
    console.warn(`[EmailContext] IMAP sync failed (non-blocking):`, error);
    return false;
  }
}

export function formatContextForAI(ctx: LeadEmailContext): string {
  let contextBlock = '';

  contextBlock += `== LEAD INFORMATION ==
- Name: ${ctx.lead.name}
- Email: ${ctx.lead.email}
- Company: ${ctx.lead.company || 'Unknown'}
- Status: ${ctx.lead.status || 'Unknown'} (${ctx.lead.temperature || 'Unknown'} lead)
- Deal: ${ctx.lead.dealDescription || 'Not specified'}
- Deal Value: ${ctx.lead.dealValue ? `${ctx.lead.currency || 'AED'} ${ctx.lead.dealValue}` : 'Not specified'}
- Industry: ${ctx.lead.industry || 'Unknown'}
- Source: ${ctx.lead.source || 'Unknown'}
- Last Contacted: ${ctx.lead.lastContacted || 'Never'}
- Total Outreach: ${ctx.lead.totalOutreach || 0} attempts, ${ctx.lead.successfulContacts || 0} successful
- Notes: ${ctx.lead.notes || 'None'}
- Tags: ${ctx.lead.tags?.join(', ') || 'None'}

`;

  if (ctx.emailHistory.length > 0) {
    contextBlock += `== EMAIL CONVERSATION HISTORY (most recent first) ==\n`;
    for (const e of ctx.emailHistory) {
      const dir = e.direction === 'from_lead' ? 'FROM LEAD' : 'TO LEAD';
      contextBlock += `[${dir}] Date: ${e.date} | Subject: "${e.subject}"\n${e.snippet}\n---\n`;
    }
    contextBlock += '\n';
  } else {
    contextBlock += `== EMAIL HISTORY ==\nNo previous email conversations found with this lead.\n\n`;
  }

  if (ctx.workboardInsights) {
    contextBlock += `== WORKBOARD RESEARCH & NOTES ==\n`;
    if (ctx.workboardInsights.researchData.length > 0) {
      contextBlock += `Research findings:\n${JSON.stringify(ctx.workboardInsights.researchData.slice(0, 5), null, 2)}\n`;
    }
    if (Object.keys(ctx.workboardInsights.relevantData).length > 0) {
      contextBlock += `Key insights:\n${JSON.stringify(ctx.workboardInsights.relevantData, null, 2)}\n`;
    }
    if (ctx.workboardInsights.plan.length > 0) {
      const planItems = ctx.workboardInsights.plan.slice(0, 5).map((p: any) => 
        `- ${p.title || p.description || JSON.stringify(p)} ${p.completed ? '(completed)' : '(pending)'}`
      ).join('\n');
      contextBlock += `Action plan:\n${planItems}\n`;
    }
    if (ctx.workboardInsights.progressNotes.trim()) {
      contextBlock += `Progress notes: ${ctx.workboardInsights.progressNotes.trim().substring(0, 500)}\n`;
    }
    contextBlock += '\n';
  }

  if (ctx.inventoryMatches.length > 0) {
    contextBlock += `== MATCHED PROPERTIES FOR THIS LEAD (${ctx.inventoryMatches.length} best matches, scored by relevance) ==\n`;
    contextBlock += `These properties were intelligently matched using AI analysis of the lead's budget, preferences, conversations, and deal data.\n`;
    contextBlock += `A visual catalogue with photos will be automatically appended to the email.\n\n`;
    for (const p of ctx.inventoryMatches.slice(0, 6)) {
      contextBlock += `- ${p.title} (Score: ${p.matchScore})`;
      if (p.area) contextBlock += ` | ${p.area}`;
      if (p.price) contextBlock += ` | ${p.currency || 'AED'} ${Number(p.price).toLocaleString()} (${p.priceType || 'sale'})`;
      if (p.bedrooms !== undefined) contextBlock += ` | ${p.bedrooms === 0 ? 'Studio' : p.bedrooms + 'BR'}`;
      if (p.sizeSqft) contextBlock += ` | ${Number(p.sizeSqft).toLocaleString()} sqft`;
      if (p.developer) contextBlock += ` | by ${p.developer}`;
      contextBlock += `\n  Why matched: ${p.matchReasons.join(', ')}`;
      contextBlock += '\n';
    }
    contextBlock += `\nIMPORTANT: Reference these specific properties naturally in your email. Mention the top 2-3 that best fit the lead's needs with specific details (price, area, bedrooms). The visual property cards with photos will be automatically attached below your email text.\n`;
    contextBlock += '\n';
  } else {
    contextBlock += `== INVENTORY ==\nNo matching properties found in our current inventory for this lead's criteria.\n\n`;
  }

  return contextBlock;
}
