import { db } from "../../db";
import { users, clients, emailMessages, workboards } from "@shared/schema";
import { eq, and, ilike, desc, or, sql } from "drizzle-orm";
import { ExtractedSlots } from "../slotExtractor";
import OpenAI from "openai";

interface QueryExecutorContext {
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

let openaiClient: OpenAI | null = null;

function getOpenAI(): OpenAI | null {
  if (!process.env.OPENAI_API_KEY) return null;
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openaiClient;
}

interface ResolvedEntity {
  type: 'lead' | 'team_member' | 'unknown';
  id: string;
  name: string;
  email?: string;
  details?: Record<string, any>;
}

async function resolvePersonByName(organizationId: string, name: string): Promise<ResolvedEntity[]> {
  const results: ResolvedEntity[] = [];

  const matchingLeads = await db.select({
    id: clients.id,
    name: clients.name,
    email: clients.email,
    company: clients.company,
    status: clients.status,
    leadTemperature: clients.leadTemperature,
    dealValue: clients.dealValue,
    source: clients.source,
    lastContactedAt: clients.lastContactedAt,
    notes: clients.notes,
  })
  .from(clients)
  .where(and(
    eq(clients.organizationId, organizationId),
    ilike(clients.name, `%${name}%`)
  ))
  .limit(5);

  for (const lead of matchingLeads) {
    results.push({
      type: 'lead',
      id: lead.id,
      name: lead.name,
      email: lead.email || undefined,
      details: {
        company: lead.company,
        status: lead.status,
        leadTemperature: lead.leadTemperature,
        dealValue: lead.dealValue,
        source: lead.source,
        lastContactedAt: lead.lastContactedAt,
        notes: lead.notes,
      }
    });
  }

  const matchingMembers = await db.select({
    id: users.id,
    name: users.name,
    email: users.email,
    role: users.role,
    jobTitle: users.jobTitle,
  })
  .from(users)
  .where(and(
    eq(users.organizationId, organizationId),
    ilike(users.name, `%${name}%`)
  ))
  .limit(5);

  for (const member of matchingMembers) {
    results.push({
      type: 'team_member',
      id: member.id,
      name: member.name,
      email: member.email,
      details: {
        role: member.role,
        jobTitle: member.jobTitle,
      }
    });
  }

  return results;
}

async function findEmailsForPerson(organizationId: string, person: ResolvedEntity): Promise<any[]> {
  const nameLC = person.name.toLowerCase();
  const emailLC = (person.email || '').toLowerCase();

  const allEmails = await db.select({
    id: emailMessages.id,
    fromEmail: emailMessages.fromEmail,
    fromName: emailMessages.fromName,
    toEmail: emailMessages.toEmail,
    subject: emailMessages.subject,
    bodyText: emailMessages.bodyText,
    sentAt: emailMessages.sentAt,
    isInbound: emailMessages.isInbound,
  })
  .from(emailMessages)
  .where(eq(emailMessages.organizationId, organizationId))
  .orderBy(desc(emailMessages.sentAt))
  .limit(50);

  return allEmails.filter(e => {
    const fromMatch = (e.fromName || '').toLowerCase().includes(nameLC) ||
                      (e.fromEmail || '').toLowerCase().includes(nameLC) ||
                      (emailLC && (e.fromEmail || '').toLowerCase().includes(emailLC));
    const toMatch = (e.toEmail || '').toLowerCase().includes(nameLC) ||
                    (emailLC && (e.toEmail || '').toLowerCase().includes(emailLC));
    return fromMatch || toMatch;
  });
}

export async function executeQueryEmailHistory(
  context: QueryExecutorContext,
  slots: ExtractedSlots
): Promise<ExecutorResult> {
  try {
    const personName = (slots as any).personName || slots.recipient || '';
    const rawMessage = slots.rawMessage || '';

    if (!personName) {
      const recentEmails = await db.select({
        id: emailMessages.id,
        fromEmail: emailMessages.fromEmail,
        fromName: emailMessages.fromName,
        toEmail: emailMessages.toEmail,
        subject: emailMessages.subject,
        bodyText: emailMessages.bodyText,
        sentAt: emailMessages.sentAt,
        isInbound: emailMessages.isInbound,
      })
      .from(emailMessages)
      .where(eq(emailMessages.organizationId, context.organizationId))
      .orderBy(desc(emailMessages.sentAt))
      .limit(15);

      if (recentEmails.length === 0) {
        return { success: true, message: "There aren't any email conversations in the system yet." };
      }

      const openai = getOpenAI();
      if (openai) {
        const emailSummary = recentEmails.map(e => {
          const dir = e.isInbound ? 'FROM CLIENT' : 'SENT BY US';
          return `[${dir}] ${e.sentAt?.toISOString().split('T')[0] || '?'} | From: ${e.fromName || e.fromEmail} | To: ${e.toEmail} | Subject: ${e.subject}\n${(e.bodyText || '').substring(0, 400)}`;
        }).join('\n---\n');

        const resp = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: `You are Amani, a warm and knowledgeable virtual manager. The user asked: "${rawMessage}". Below are recent email conversations. Answer their question naturally and specifically, referencing actual email content. No markdown formatting. Speak like a real person who knows everything about these conversations.` },
            { role: "user", content: emailSummary }
          ],
          temperature: 0.3,
          max_tokens: 600,
        });

        return { success: true, message: resp.choices[0].message.content || "Let me look into that." };
      }

      const lines = recentEmails.map(e => {
        const dir = e.isInbound ? 'FROM CLIENT' : 'SENT BY US';
        return `[${dir}] ${e.sentAt?.toISOString().split('T')[0] || '?'} | ${e.fromName || e.fromEmail} -> ${e.toEmail} | ${e.subject}`;
      });
      return { success: true, message: `Here are the recent email conversations:\n\n${lines.join('\n')}` };
    }

    const entities = await resolvePersonByName(context.organizationId, personName);

    if (entities.length === 0) {
      return {
        success: true,
        message: `I looked for "${personName}" in both our CRM leads and team members, but couldn't find anyone by that name. Could you double-check the spelling or give me a bit more detail about who you mean?`
      };
    }

    let allEmails: any[] = [];
    let resolvedPerson: ResolvedEntity | null = null;

    for (const entity of entities) {
      const emails = await findEmailsForPerson(context.organizationId, entity);
      if (emails.length > 0) {
        allEmails = emails;
        resolvedPerson = entity;
        break;
      }
    }

    if (!resolvedPerson) {
      resolvedPerson = entities[0];
    }

    const personContext = resolvedPerson.type === 'lead'
      ? `${resolvedPerson.name} is a CRM lead${resolvedPerson.details?.company ? ` from ${resolvedPerson.details.company}` : ''}${resolvedPerson.details?.status ? ` (${resolvedPerson.details.status})` : ''}`
      : `${resolvedPerson.name} is a team member${resolvedPerson.details?.jobTitle ? ` (${resolvedPerson.details.jobTitle})` : ''}`;

    if (allEmails.length === 0) {
      return {
        success: true,
        message: `I found ${personContext}, but there are no email conversations with them in the system yet. If you'd like, I can help you draft one.`
      };
    }

    const sorted = allEmails.sort((a, b) => (a.sentAt?.getTime() || 0) - (b.sentAt?.getTime() || 0));

    const openai = getOpenAI();
    if (openai) {
      const emailContent = sorted.map(e => {
        const dir = e.isInbound ? 'CLIENT SENT' : 'WE SENT';
        return `[${dir}] ${e.sentAt?.toISOString().split('T')[0] || '?'} | From: ${e.fromName || e.fromEmail} | To: ${e.toEmail} | Subject: ${e.subject}\n${(e.bodyText || '').substring(0, 600)}`;
      }).join('\n---\n');

      const resp = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: `You are Amani, a warm and knowledgeable virtual manager. The user asked: "${rawMessage}". ${personContext}. Below is the email conversation history with this person. Answer the user's question naturally and specifically, referencing actual content from the emails. Be detailed about what was sent, proposed, discussed, and what the person replied. No markdown formatting. Speak conversationally.` },
          { role: "user", content: emailContent }
        ],
        temperature: 0.3,
        max_tokens: 800,
      });

      return { success: true, message: resp.choices[0].message.content || "Let me check on that." };
    }

    const lines: string[] = [];
    lines.push(`${personContext}. Here's the email history:`);
    lines.push('');
    for (const email of sorted.slice(-10)) {
      const direction = email.isInbound ? 'FROM THEM' : 'SENT BY US';
      const date = email.sentAt ? email.sentAt.toISOString().split('T')[0] : '?';
      lines.push(`[${direction}] ${date} - ${email.subject || '(no subject)'}`);
      if (email.bodyText) lines.push(`  ${(email.bodyText).substring(0, 300).trim()}`);
    }

    return { success: true, message: lines.join('\n') };
  } catch (error) {
    console.error('[QueryExecutor] Email history error:', error);
    return { success: false, message: "I had trouble pulling up those email conversations. Let me try again in a moment." };
  }
}

export async function executeQueryLeadInfo(
  context: QueryExecutorContext,
  slots: ExtractedSlots
): Promise<ExecutorResult> {
  try {
    const personName = (slots as any).personName || slots.recipient || '';
    const rawMessage = slots.rawMessage || '';

    if (!personName) {
      return {
        success: true,
        message: "Who would you like me to look up? Just give me a name and I'll find everything we have on them."
      };
    }

    const entities = await resolvePersonByName(context.organizationId, personName);

    if (entities.length === 0) {
      return {
        success: true,
        message: `I searched for "${personName}" across our CRM and team, but didn't find anyone by that name. Could you check the spelling or tell me a bit more about who you mean?`
      };
    }

    const infoSections: string[] = [];

    for (const entity of entities) {
      if (entity.type === 'lead') {
        const d = entity.details || {};
        let section = `${entity.name} is a CRM lead`;
        if (d.company) section += ` from ${d.company}`;
        section += '.';
        if (d.status) section += ` Status: ${d.status}.`;
        if (d.leadTemperature) section += ` Temperature: ${d.leadTemperature}.`;
        if (d.dealValue) section += ` Deal value: $${d.dealValue}.`;
        if (d.source) section += ` Source: ${d.source}.`;
        if (d.lastContactedAt) {
          const daysAgo = Math.floor((Date.now() - new Date(d.lastContactedAt).getTime()) / (1000 * 60 * 60 * 24));
          section += ` Last contacted: ${daysAgo} days ago.`;
        }
        if (d.notes) section += ` Notes: ${d.notes.substring(0, 500)}`;

        const workboard = await db.select({
          research: workboards.research,
          plan: workboards.plan,
          progress: workboards.progress,
          notes: workboards.notes,
        })
        .from(workboards)
        .where(eq(workboards.clientId, entity.id))
        .limit(1);

        if (workboard.length > 0) {
          const wb = workboard[0];
          if (wb.research) section += `\n\nResearch: ${wb.research.substring(0, 600)}`;
          if (wb.plan) section += `\nAction Plan: ${wb.plan.substring(0, 400)}`;
          if (wb.progress) section += `\nProgress: ${wb.progress.substring(0, 400)}`;
          if (wb.notes) section += `\nNotes: ${wb.notes.substring(0, 400)}`;
        }

        const emails = await findEmailsForPerson(context.organizationId, entity);
        if (emails.length > 0) {
          section += `\n\n${emails.length} email(s) on file.`;
          const latest = emails[0];
          const dir = latest.isInbound ? 'from them' : 'from us';
          section += ` Most recent (${dir}): "${latest.subject}" on ${latest.sentAt?.toISOString().split('T')[0] || '?'}.`;
        }

        infoSections.push(section);
      } else {
        const d = entity.details || {};
        let section = `${entity.name} is a team member`;
        if (d.role) section += ` with role: ${d.role}`;
        if (d.jobTitle) section += ` (${d.jobTitle})`;
        section += '.';
        if (entity.email) section += ` Email: ${entity.email}.`;
        infoSections.push(section);
      }
    }

    const combinedInfo = infoSections.join('\n\n');

    const openai = getOpenAI();
    if (openai) {
      const resp = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: `You are Amani, a warm and knowledgeable virtual manager. The user asked: "${rawMessage}". Below is all the information we have about the person(s) they're asking about. Present this information naturally and conversationally, like a manager briefing someone. Highlight the most important details first. No markdown formatting. If there are issues or action items, proactively suggest what to do next.` },
          { role: "user", content: combinedInfo }
        ],
        temperature: 0.3,
        max_tokens: 600,
      });

      return { success: true, message: resp.choices[0].message.content || combinedInfo };
    }

    return { success: true, message: combinedInfo };
  } catch (error) {
    console.error('[QueryExecutor] Lead info error:', error);
    return { success: false, message: "I had trouble looking up that information. Please try again." };
  }
}
