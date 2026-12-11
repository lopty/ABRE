import { Router } from 'express';
import crypto from 'crypto';
import { db } from './db';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { branches, clients, leads, organizations, users } from '@shared/schema';
import { distributeLeads } from './leadDistribution';

/**
 * Website leads -> ABRE.
 * The Google Sheet script (tuwaiq-travel/docs/leads-apps-script.gs) posts every new enquiry here.
 * Each website is a branch. The branch is created the first time its site sends a lead.
 * Protected by a shared secret (WEBSITE_LEADS_SECRET), sent in the x-website-leads-secret header.
 * Safe to send the same enquiry twice: a person is matched by phone number, never duplicated.
 */

type SiteConfig = { branchName: string; match: string; industry: string; website: string; dealType: string };
const SITES: Record<string, SiteConfig> = {
  tuwaiq: { branchName: 'Tuwaiq Travel', match: 'tuwaiq', industry: 'travel_tour', website: 'https://tuwaiq.ae', dealType: 'travel' },
  najd: { branchName: 'Najd Rent a Car', match: 'najd', industry: 'car_rental', website: 'https://najdrentacar.com', dealType: 'rental' },
  albasel: { branchName: 'Al Basel Real Estate', match: 'basel', industry: 'real_estate', website: 'https://albaselrealestate.ae', dealType: 'secondary' },
};

// Sheet status <-> CRM stage. "Spam" and "Booked / Closed" have no CRM stage of their own.
const STATUS_TO_STAGE: Record<string, string> = {
  'New': 'new', 'Contacted': 'contacted', 'Follow up': 'follow_up',
  'Booked / Closed': 'qualified', 'Not interested': 'not_interested', 'Spam': 'not_interested',
};

const clip = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
const digits = (v: string) => v.replace(/\D/g, '');

function secretOk(provided: unknown): boolean {
  const expected = process.env.WEBSITE_LEADS_SECRET || '';
  if (expected.length < 16) return false; // never run open if the secret is missing or weak
  const a = Buffer.from(String(provided || ''));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function organizationId(): Promise<string> {
  const [org] = await db.select({ id: organizations.id }).from(organizations).limit(1);
  if (!org) throw new Error('No organization');
  return org.id;
}

/** The branch for a site: an existing branch whose name contains the site keyword (any spelling or case), otherwise a new one. */
export async function ensureBranch(orgId: string, site: string) {
  const cfg = SITES[site];
  const [found] = await db.select().from(branches)
    .where(and(eq(branches.organizationId, orgId), sql`lower(replace(${branches.name}, ' ', '')) like ${'%' + cfg.match + '%'}`)).limit(1);
  if (found) return found;
  const [created] = await db.insert(branches).values({
    name: cfg.branchName, organizationId: orgId, industry: cfg.industry, website: cfg.website,
    companyDisplayName: cfg.branchName,
  } as any).returning();
  return created;
}

/** Who owns new leads: the branch manager if there is one, otherwise nobody (admins still see them). */
async function defaultOwner(orgId: string, branchId: string): Promise<string | null> {
  const [manager] = await db.select({ id: users.id }).from(users)
    .where(and(eq(users.organizationId, orgId), eq(users.branchId, branchId), eq(users.role, 'Branch Manager'))).limit(1);
  return manager?.id ?? null;
}

async function creatorId(orgId: string): Promise<string> {
  const [owner] = await db.select({ id: users.id }).from(users)
    .where(and(eq(users.organizationId, orgId), sql`${users.role} in ('Organization Owner','Admin','Super Admin')`)).limit(1);
  if (!owner) throw new Error('No admin user to own imported contacts');
  return owner.id;
}

function enquiryNote(l: Record<string, any>, when: string): string {
  const parts = [
    clip(l.subject, 300) && `Wants: ${clip(l.subject, 300)}`,
    clip(l.source, 60) && `Button: ${clip(l.source, 60)}`,
    clip(l.interest, 100) && `Looking to: ${clip(l.interest, 100)}`,
    clip(l.timeframe, 120) && `Dates: ${clip(l.timeframe, 120)}`,
    clip(l.travellers, 100) && `Travellers: ${clip(l.travellers, 100)}`,
    clip(l.budget, 100) && `Budget: ${clip(l.budget, 100)}`,
    clip(l.notes, 2000) && `Visitor said: ${clip(l.notes, 2000)}`,
    clip(l.page_url, 500) && `Page: ${clip(l.page_url, 500)}`,
    clip(l.channel, 200) && `Came from: ${clip(l.channel, 200)}`,
  ].filter(Boolean);
  return `[Website enquiry ${when}] ${parts.join(' | ')}`;
}

/** The package price in AED when the enquiry names one ("From AED 1,499", "AED 3,449"); 0 when it does not. */
export function priceFrom(l: Record<string, any>): number {
  for (const text of [l.subject, l.page_title, l.budget]) {
    const m = /AED\s*([\d,]+(?:\.\d+)?)/i.exec(String(text || ''));
    if (m) { const n = parseFloat(m[1].replace(/,/g, '')); if (Number.isFinite(n) && n > 0) return n; }
  }
  return 0;
}

/** One line on what the visitor wants: service, dates, party, budget and where they came from. */
export function describeEnquiry(l: Record<string, any>): string {
  const service = clip(l.subject, 300).replace(/\s*\((?:from\s+)?AED[^)]*\)/i, '');
  const channel = clip(l.channel, 200);
  return [service, clip(l.timeframe, 120), clip(l.travellers, 100), clip(l.budget, 100) && `Budget ${clip(l.budget, 100)}`,
    channel && `via ${channel}`].filter(Boolean).join(' | ').slice(0, 300);
}

export async function importWebsiteLead(site: string, l: Record<string, any>) {
  const cfg = SITES[site];
  if (!cfg) throw new Error('Unknown site');
  const name = clip(l.name, 100);
  const phone = clip(l.phone, 30);
  const d = digits(phone);
  if (name.length < 2 || d.length < 7) throw new Error('Name and phone required');

  const orgId = await organizationId();
  const branch = await ensureBranch(orgId, site);
  const when = l.created_at ? new Date(l.created_at).toISOString().slice(0, 16).replace('T', ' ') : new Date().toISOString().slice(0, 16).replace('T', ' ');
  const note = enquiryNote(l, when);

  // Same person = same last 9 digits of the phone number (handles +971 / 05 / 5 variants).
  const tail = d.slice(-9);
  const [existing] = await db.select().from(clients)
    .where(and(eq(clients.organizationId, orgId), sql`right(regexp_replace(coalesce(${clients.phone}, ''), '\\D', '', 'g'), 9) = ${tail}`)).limit(1);

  let clientId: string; let created = false;
  if (existing) {
    clientId = existing.id;
    const price = priceFrom(l);
    const fromWebsite = existing.source === 'website';
    const patch: Record<string, any> = {};
    if (!(existing.notes || '').includes(note)) {
      patch.notes = [existing.notes, note].filter(Boolean).join('\n');
      patch.email = existing.email || clip(l.email, 200) || null;
    }
    // Website contacts: keep the description current, and fill the value once a price is known (never overwrite one a salesperson set).
    if (fromWebsite) {
      const desc = describeEnquiry(l);
      if (desc && desc !== existing.dealDescription) patch.dealDescription = desc;
      if (price > 0 && !(parseFloat(String(existing.value || '0')) > 0)) { patch.value = String(price); patch.currency = 'AED'; }
    }
    if (Object.keys(patch).length) await db.update(clients).set({ ...patch, updatedAt: new Date() }).where(eq(clients.id, existing.id));
  } else {
    const ownerId = await defaultOwner(orgId, branch.id);
    const [client] = await db.insert(clients).values({
      name, company: cfg.branchName, email: clip(l.email, 200) || null, phone,
      industry: cfg.industry, status: 'lead', source: 'website', notes: note,
      dealDescription: describeEnquiry(l) || null, branchId: branch.id,
      value: String(priceFrom(l)), currency: 'AED',
      assignedUserId: ownerId, createdByUserId: await creatorId(orgId), organizationId: orgId,
    } as any).returning();
    clientId = client.id; created = true;
  }

  const [lead] = await db.select({ id: leads.id }).from(leads)
    .where(and(eq(leads.organizationId, orgId), eq(leads.clientId, clientId))).limit(1);
  let leadId = lead?.id; let leadCreated = false;
  if (!leadId) {
    const ownerId = existing?.assignedUserId ?? await defaultOwner(orgId, branch.id);
    const stage = STATUS_TO_STAGE[clip(l.status, 40)] || 'new';
    const [row] = await db.insert(leads).values({
      organizationId: orgId, clientId, dealType: cfg.dealType, stage,
      timeline: clip(l.timeframe, 120) || null, assignedUserId: ownerId,
      source: `website:${site}`,
    } as any).returning({ id: leads.id });
    leadId = row.id; leadCreated = true;
  } else if (!existing || created === false) {
    // A returning visitor: surface the lead again if it had been closed out as not interested.
    await db.update(leads).set({ updatedAt: new Date() }).where(eq(leads.id, leadId));
  }
  await applySheetOwnership(orgId, clientId, leadId!, l);
  return { branchId: branch.id, branch: branch.name, clientId, leadId, newPerson: created, newLead: leadCreated };
}

/**
 * Salesperson and team notes typed in the Google Sheet.
 * Team notes are added to the contact's notes. The salesperson is matched to an ABRE user by name and assigned only
 * when nobody is assigned yet (an assignment made in ABRE is never overwritten); an unmatched name is kept in the notes.
 */
async function applySheetOwnership(orgId: string, clientId: string, leadId: string, l: Record<string, any>) {
  const sp = clip(l.assigned_to, 100);
  const tn = clip(l.admin_notes, 2000);
  if (!sp && !tn) return;
  const [client] = await db.select({ notes: clients.notes, assignedUserId: clients.assignedUserId }).from(clients).where(eq(clients.id, clientId)).limit(1);
  if (!client) return;
  let matched: string | null = null;
  if (sp) {
    const people = await db.select({ id: users.id, name: users.name }).from(users)
      .where(and(eq(users.organizationId, orgId), sql`lower(${users.name}) like ${sp.toLowerCase() + '%'}`)).limit(2);
    const exact = people.find(p => (p.name || '').toLowerCase() === sp.toLowerCase());
    matched = exact?.id ?? (people.length === 1 ? people[0].id : null);
  }
  const extra: string[] = [];
  if (tn) extra.push(`[Team notes from sheet] ${tn}`);
  if (sp && !matched) extra.push(`[Salesperson in sheet] ${sp}`);
  const notes = (client.notes || '');
  const add = extra.filter(line => !notes.includes(line));
  const patch: Record<string, any> = {};
  if (add.length) patch.notes = [notes, ...add].filter(Boolean).join('\n');
  if (matched && !client.assignedUserId) { patch.assignedUserId = matched; patch.assignedAt = new Date(); }
  if (Object.keys(patch).length) await db.update(clients).set({ ...patch, updatedAt: new Date() }).where(eq(clients.id, clientId));
  if (matched) await db.update(leads).set({ assignedUserId: matched, updatedAt: new Date() }).where(and(eq(leads.id, leadId), isNull(leads.assignedUserId)));
}

const router = Router();

router.post('/intake', async (req, res) => {
  if (!secretOk(req.headers['x-website-leads-secret'])) return res.status(401).json({ ok: false, error: 'Unauthorized' });
  try {
    const body = req.body || {};
    const result = await importWebsiteLead(String(body.site || ''), body.lead || {});
    res.json({ ok: true, ...result });
    void distributeLeads(); // share the new lead out and email its owner
  } catch (e: any) {
    res.status(400).json({ ok: false, error: String(e.message || e).slice(0, 200) });
  }
});

// Also at start-up and every five minutes: picks up leads that arrived while deploying and retries unsent emails.
if (process.env.NODE_ENV === 'production') {
  setTimeout(() => void distributeLeads(), 20_000).unref();
  setInterval(() => void distributeLeads(), 5 * 60_000).unref();
}

export default router;
