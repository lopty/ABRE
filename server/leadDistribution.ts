import { sql } from 'drizzle-orm';
import { db } from './db';
import { ensureSettings, sendLeadAssignedEmail } from './leadAssignmentEmail';

/**
 * Shares new Tuwaiq Travel website leads evenly between the people in lead_email_settings.auto_assign,
 * then emails each one (with the CC list). Only contacts created from auto_since onwards are touched,
 * and never one that somebody assigned by hand in the CRM.
 */

// First setup, as requested on 11 December 2026. After that the values live in the database.
const FIRST_SETUP = {
  assignees: 'holidays@tuwaiq.ae, omar@albaselgroup.com', // order matters: the first takes the first lead
  since: '2026-12-10 20:00:00', // midnight 11 December in Dubai, stored times are UTC
  cc: 'walid@albaselgroup.com, g.gernade@albaselgroup.com, basel@albaselgroup.com, asad@albaselgroup.com, lopty@najdrentacar.com',
};

const rows = (r: any): any[] => r.rows ?? r;
const list = (v: unknown) => String(v ?? '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

/** Next person: whoever has had the fewest so far; on a tie, the one listed first. */
export function nextAssignee<T extends { id: string }>(people: T[], counts: Record<string, number>): T {
  return people.reduce((best, p) => ((counts[p.id] || 0) < (counts[best.id] || 0) ? p : best), people[0]);
}

async function distributeFor(org: string) {
  await db.execute(sql`INSERT INTO lead_email_settings (organization_id, cc) VALUES (${org}, ${FIRST_SETUP.cc}) ON CONFLICT (organization_id) DO NOTHING`);
  await db.execute(sql`UPDATE lead_email_settings SET auto_assign = ${FIRST_SETUP.assignees}, auto_since = ${FIRST_SETUP.since}::timestamp,
    cc = CASE WHEN cc = '' THEN ${FIRST_SETUP.cc} ELSE cc END WHERE organization_id = ${org} AND auto_assign IS NULL`);
  const [settings] = rows(await db.execute(sql`SELECT auto_assign FROM lead_email_settings WHERE organization_id = ${org}`));
  const emails = list(settings?.auto_assign);
  if (!emails.length) return;

  const found = rows(await db.execute(sql`SELECT id::text AS id, lower(email) AS email FROM users WHERE organization_id::text = ${org} AND is_active IS NOT FALSE`));
  const people = emails.map(e => found.find(u => u.email === e)).filter(Boolean) as { id: string; email: string }[];
  if (!people.length) return;
  const [admin] = rows(await db.execute(sql`SELECT id::text AS id FROM users WHERE organization_id::text = ${org} AND role IN ('Organization Owner','Admin','Super Admin') AND is_active IS NOT FALSE LIMIT 1`));

  const waiting = rows(await db.execute(sql`
    SELECT c.id::text AS id FROM clients c
    JOIN branches b ON b.id = c.branch_id
    JOIN lead_email_settings s ON s.organization_id = ${org}
    WHERE c.organization_id::text = ${org} AND c.source = 'website' AND c.assigned_by_user_id IS NULL
      AND lower(replace(b.name, ' ', '')) LIKE '%tuwaiq%' AND c.created_at >= s.auto_since
      AND NOT EXISTS (SELECT 1 FROM lead_distribution d WHERE d.client_id = c.id::text)
    ORDER BY c.created_at`));

  for (const { id: clientId } of waiting) {
    const counts: Record<string, number> = {};
    for (const r of rows(await db.execute(sql`SELECT user_id, count(*)::int AS n FROM lead_distribution WHERE organization_id = ${org} GROUP BY user_id`))) counts[r.user_id] = r.n;
    const person = nextAssignee(people, counts);
    const claimed = rows(await db.execute(sql`INSERT INTO lead_distribution (client_id, organization_id, user_id) VALUES (${clientId}, ${org}, ${person.id}) ON CONFLICT (client_id) DO NOTHING RETURNING client_id`));
    if (!claimed.length) continue;
    await db.execute(sql`UPDATE clients SET assigned_user_id = ${person.id}, assigned_by_user_id = ${admin?.id ?? null}, assigned_at = now(), updated_at = now() WHERE id::text = ${clientId}`);
    await db.execute(sql`UPDATE leads SET assigned_user_id = ${person.id}, updated_at = now() WHERE client_id::text = ${clientId}`);
  }

  // Send what has not gone out yet. A failed email is tried again on later runs, for about a day.
  const unsent = rows(await db.execute(sql`SELECT client_id, user_id FROM lead_distribution WHERE organization_id = ${org} AND emailed_at IS NULL AND attempts < 300 ORDER BY assigned_at`));
  for (const u of unsent) {
    const result = await sendLeadAssignedEmail({
      organizationId: org, clientId: u.client_id, assigneeId: u.user_id,
      assignerName: 'Automatic distribution', baseUrl: process.env.PLATFORM_URL || `https://${process.env.WEBSITE_HOSTNAME || ''}`,
    });
    await db.execute(sql`UPDATE lead_distribution SET attempts = attempts + 1, emailed_at = CASE WHEN ${result.sent}::boolean THEN now() END WHERE client_id = ${u.client_id}`);
    if (!result.sent) console.error('Lead email not sent:', result.reason);
  }
}

let running: Promise<void> = Promise.resolve();
/** One run at a time, so two leads arriving together cannot both go to the same person. Never throws. */
export function distributeLeads(): Promise<void> {
  running = running.then(async () => {
    try {
      await ensureSettings();
      for (const o of rows(await db.execute(sql`SELECT id::text AS id FROM organizations LIMIT 1`))) await distributeFor(o.id);
    } catch (error) {
      console.error('Lead distribution failed:', error);
    }
  });
  return running;
}
