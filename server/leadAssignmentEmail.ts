import { sql, and, eq } from 'drizzle-orm';
import { db } from './db';
import { clients, users, branches } from '@shared/schema';
import { sendEmail } from './mailgun';

/**
 * "This lead has been assigned to you" email, with the organization's CC list.
 * Used by both the Leads page and the CRM contacts page.
 */

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

export function parseCcList(input: unknown): { emails: string[]; invalid: string[] } {
  const parts = String(input ?? '').split(/[\s,;]+/).map(s => s.trim().toLowerCase()).filter(Boolean);
  const unique = Array.from(new Set(parts));
  return { emails: unique.filter(e => EMAIL.test(e)).slice(0, 20), invalid: unique.filter(e => !EMAIL.test(e)) };
}

let tableReady: Promise<unknown> | null = null;
export function ensureSettings() {
  if (!tableReady) {
    tableReady = (async () => {
      await db.execute(sql`CREATE TABLE IF NOT EXISTS lead_email_settings (
        organization_id text PRIMARY KEY,
        cc text NOT NULL DEFAULT '',
        updated_at timestamp NOT NULL DEFAULT now())`);
      await db.execute(sql`ALTER TABLE lead_email_settings ADD COLUMN IF NOT EXISTS auto_assign text, ADD COLUMN IF NOT EXISTS auto_since timestamp`);
      await db.execute(sql`CREATE TABLE IF NOT EXISTS lead_distribution (
        client_id text PRIMARY KEY,
        organization_id text NOT NULL,
        user_id text NOT NULL,
        assigned_at timestamp NOT NULL DEFAULT now(),
        emailed_at timestamp,
        attempts int NOT NULL DEFAULT 0)`);
    })().catch((e) => { tableReady = null; throw e; });
  }
  return tableReady;
}

export async function getLeadCc(organizationId: string): Promise<string[]> {
  await ensureSettings();
  const result: any = await db.execute(sql`SELECT cc FROM lead_email_settings WHERE organization_id = ${String(organizationId)}`);
  const row = (result.rows ?? result)[0];
  return parseCcList(row?.cc).emails;
}

export async function setLeadCc(organizationId: string, emails: string[]) {
  await ensureSettings();
  const cc = emails.join(', ');
  await db.execute(sql`INSERT INTO lead_email_settings (organization_id, cc) VALUES (${String(organizationId)}, ${cc})
    ON CONFLICT (organization_id) DO UPDATE SET cc = ${cc}, updated_at = now()`);
}

// Lead details come from public website forms, so everything is escaped before it goes into HTML.
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export interface AssignmentEmailResult { sent: boolean; cc: string[]; reason?: string }

/** Sends the email. Never throws: a mail problem must not undo the assignment. */
export async function sendLeadAssignedEmail(opts: {
  organizationId: string; clientId: string; assigneeId: string; assignerName: string; baseUrl: string;
}): Promise<AssignmentEmailResult> {
  try {
    const [assignee] = await db.select({ name: users.name, email: users.email }).from(users)
      .where(and(eq(users.id, opts.assigneeId), eq(users.organizationId, opts.organizationId))).limit(1);
    if (!assignee?.email) return { sent: false, cc: [], reason: 'The person has no email address in the CRM' };

    const [client] = await db.select().from(clients)
      .where(and(eq(clients.id, opts.clientId), eq(clients.organizationId, opts.organizationId))).limit(1);
    if (!client) return { sent: false, cc: [], reason: 'Contact not found' };

    const [branch] = client.branchId
      ? await db.select({ name: branches.name }).from(branches).where(eq(branches.id, client.branchId)).limit(1)
      : [undefined];

    const cc = (await getLeadCc(opts.organizationId).catch(() => [] as string[]))
      .filter(e => e !== assignee.email.toLowerCase());

    const phone = String(client.phone || '').trim();
    const digits = phone.replace(/\D/g, '');
    const link = `${opts.baseUrl.replace(/\/+$/, '')}/leads`;
    const rows: [string, string][] = ([
      ['Customer', client.name || ''],
      ['Phone', phone],
      ['Email', client.email || ''],
      ['Business', branch?.name || client.company || ''],
      ['Wants', client.dealDescription || ''],
      ['Details', String(client.notes || '').slice(-1500)],
      ['Assigned by', opts.assignerName],
    ] as [string, string][]).filter(([, v]) => v.trim());

    const wants = String(client.dealDescription || '').split(' | ')[0].trim();
    const service = wants && !wants.startsWith('via ') ? wants : (branch?.name || 'our services');
    // One subject and one thread reference for every assignment, so they collect in a single conversation
    // in each inbox. The customer's name is therefore in the body, not the subject.
    const domain = process.env.MAILGUN_DOMAIN || '';
    const subject = `Customer assignments: ${branch?.name || 'CRM'}`.replace(/[\r\n]+/g, ' ').slice(0, 180);
    const thread = `<lead-assignments.${opts.organizationId}.${client.branchId || 'all'}@${domain || 'crm'}>`;
    const intro = `A new customer has been assigned to you via the CRM for ${service}. Please call the customer as soon as possible, then update the lead's stage in the CRM.`;
    const text = `Hello ${assignee.name},\n\n${intro}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nOpen the CRM: ${link}`;

    const value = (k: string, v: string) => {
      if (k === 'Phone') return `<a href="tel:${esc(v.replace(/[^\d+]/g, ''))}">${esc(v)}</a>${digits.length >= 10 ? ` &nbsp; <a href="https://wa.me/${digits}">WhatsApp</a>` : ''}`;
      return esc(v).replace(/\n/g, '<br>');
    };
    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden">
<div style="background:#0f172a;color:#fff;padding:18px 24px;font-size:17px;font-weight:700">New customer for ${esc(assignee.name)}: ${esc(client.name)}</div>
<div style="padding:24px;color:#111827;font-size:14px;line-height:1.6">
<p style="margin:0 0 12px">Hello ${esc(assignee.name)},</p>
<p style="margin:0 0 18px"><strong>${esc(intro)}</strong></p>
<table style="width:100%;border-collapse:collapse">${rows.map(([k, v]) =>
      `<tr><td style="padding:8px 10px 8px 0;color:#6b7280;vertical-align:top;width:100px;border-top:1px solid #f0f1f3">${k}</td><td style="padding:8px 0;border-top:1px solid #f0f1f3">${value(k, v)}</td></tr>`).join('')}</table>
<p style="margin:22px 0 0"><a href="${esc(link)}" style="background:#2563eb;color:#fff;padding:11px 22px;border-radius:6px;text-decoration:none">Open the CRM</a></p>
</div></div>`;

    const sent = await sendEmail({ to: assignee.email, cc, from: `CRM <crm@${domain}>`, subject, text, html, inReplyTo: thread, references: thread });
    return sent ? { sent, cc } : { sent, cc, reason: 'The mail service did not accept it. Check the Mailgun settings on the server' };
  } catch (error) {
    console.error('Lead assignment email failed:', error);
    return { sent: false, cc: [], reason: 'The email could not be prepared' };
  }
}

/** The address of this CRM, for the button in the email. */
export function crmBaseUrl(req: any): string {
  return process.env.PLATFORM_URL || `https://${req.get('host')}`;
}
