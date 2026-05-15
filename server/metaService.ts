import { db } from './db';
import { clients, leads, organizations, users } from '../shared/schema';
import { eq, and } from 'drizzle-orm';

// ── Fetch lead details from Meta Graph API (Lead Gen Forms) ──────────────────
export async function fetchMetaLeadData(leadgenId: string, accessToken: string) {
  const url = `https://graph.facebook.com/v18.0/${leadgenId}?access_token=${accessToken}&fields=field_data,created_time,ad_id,ad_name,form_id`;
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Meta Graph API error ${res.status}: ${body}`);
  }
  return res.json() as Promise<{
    id: string;
    field_data: Array<{ name: string; values: string[] }>;
    created_time?: string;
    ad_id?: string;
    ad_name?: string;
    form_id?: string;
  }>;
}

// ── Parse field_data array from Meta lead form ────────────────────────────────
export function parseMetaLeadFields(fieldData: Array<{ name: string; values: string[] }>) {
  const get = (keys: string[]) => {
    for (const k of keys) {
      const match = fieldData.find(f => f.name.toLowerCase().replace(/\s/g, '_') === k);
      if (match?.values?.[0]) return match.values[0];
    }
    return '';
  };

  const firstName = get(['first_name', 'fname']);
  const lastName  = get(['last_name', 'lname']);
  const fullName  = get(['full_name', 'name', 'contact_name']) ||
    [firstName, lastName].filter(Boolean).join(' ') || 'Meta Lead';

  return {
    name:    fullName.trim(),
    email:   get(['email', 'email_address', 'work_email']),
    phone:   get(['phone_number', 'phone', 'mobile', 'mobile_phone', 'whatsapp_number']),
    city:    get(['city', 'location', 'area', 'emirate']),
    message: get(['message', 'comments', 'notes', 'inquiry', 'description']),
  };
}

// ── Create or update a client + lead from any Meta source ──────────────────────
export interface MetaLeadInput {
  name:    string;
  phone:   string;
  email?:  string;
  city?:   string;
  message?: string;
  source:  'Meta - Lead Form' | 'Meta - WhatsApp';
  adName?:  string;
  formId?:  string;
}

export async function upsertMetaLead(
  organizationId: string,
  data:            MetaLeadInput,
  defaultAssigneeId?: string | null,
): Promise<{ clientId: string; leadId: string; isDuplicate: boolean }> {

  // Get any admin user to act as the system creator
  const [admin] = await db.select({ id: users.id })
    .from(users)
    .where(and(
      eq(users.organizationId, organizationId),
      eq(users.role, 'Admin'),
    ))
    .limit(1);

  const creatorId = admin?.id;
  if (!creatorId) throw new Error(`No Admin user found for org ${organizationId}`);

  // ── 1. Find or create client (deduplicate by phone) ────────────────────────
  let clientId: string;
  const phone = data.phone?.trim() || null;

  const existingClients = phone
    ? await db.select().from(clients).where(and(
        eq(clients.organizationId, organizationId),
        eq(clients.phone, phone),
      )).limit(1)
    : [];

  if (existingClients.length > 0) {
    clientId = existingClients[0].id;
    // Fill in email if we now have it
    if (data.email && !existingClients[0].email) {
      await db.update(clients)
        .set({ email: data.email, updatedAt: new Date() })
        .where(eq(clients.id, clientId));
    }
  } else {
    const notes = [
      data.message ? `Inquiry: ${data.message}` : '',
      data.city    ? `City: ${data.city}` : '',
      data.adName  ? `Ad: ${data.adName}` : '',
    ].filter(Boolean).join('\n') || undefined;

    const [newClient] = await db.insert(clients).values({
      name:              data.name || 'Unknown',
      company:           'Individual',
      email:             data.email || null,
      phone:             phone || null,
      organizationId,
      createdByUserId:   creatorId,
      assignedUserId:    defaultAssigneeId || null,
      status:            'lead',
      source:            'user_created',
      contactType:       'client',
      leadTemperature:   'hot',
      notes,
    }).returning({ id: clients.id });

    clientId = newClient.id;
  }

  // ── 2. Check for existing lead (one lead per client per org) ────────────────
  const existingLeads = await db.select({ id: leads.id })
    .from(leads)
    .where(and(
      eq(leads.organizationId, organizationId),
      eq(leads.clientId, clientId),
    ))
    .limit(1);

  if (existingLeads.length > 0) {
    return { clientId, leadId: existingLeads[0].id, isDuplicate: true };
  }

  // ── 3. Create the lead ──────────────────────────────────────────────────────
  const [newLead] = await db.insert(leads).values({
    organizationId,
    clientId,
    dealType:        'buy',
    stage:           'new',
    temperature:     'hot',
    source:          data.source,
    assignedUserId:  defaultAssigneeId || null,
  }).returning({ id: leads.id });

  return { clientId, leadId: newLead.id, isDuplicate: false };
}

// ── Get Meta settings for an org ─────────────────────────────────────────────
export async function getMetaSettings(organizationId: string) {
  const [org] = await db.select({
    metaPageAccessToken:      organizations.metaPageAccessToken,
    metaWebhookVerifyToken:   organizations.metaWebhookVerifyToken,
    metaWhatsappPhoneNumberId: organizations.metaWhatsappPhoneNumberId,
    metaPageId:               organizations.metaPageId,
    metaDefaultAssigneeId:    organizations.metaDefaultAssigneeId,
    metaLeadgenEnabled:       organizations.metaLeadgenEnabled,
    metaWhatsappEnabled:      organizations.metaWhatsappEnabled,
  }).from(organizations).where(eq(organizations.id, organizationId));
  return org || null;
}
