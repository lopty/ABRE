import { Router } from 'express';
import { db } from './db';
import { eq, and, isNull, inArray } from 'drizzle-orm';
import { leads, clients, users, insertLeadSchema, LOST_REASON_VALUES } from '@shared/schema';
import { sendLeadAssignedEmail, getLeadCc, setLeadCc, parseCcList, crmBaseUrl } from './leadAssignmentEmail';

const LEAD_FULL_ACCESS = ['Admin', 'Organization Owner', 'Administrator', 'Finance Manager', 'HR Manager', 'Super Admin'];

async function getLeadScopedUserIds(user: any): Promise<string[] | null> {
  if (LEAD_FULL_ACCESS.includes(user.role)) return null;
  const orgUsers = await db.select({ id: users.id, branchId: users.branchId, departmentId: users.departmentId })
    .from(users).where(eq(users.organizationId, user.organizationId));
  if (user.role === 'Branch Manager')
    return orgUsers.filter((u: any) => u.branchId === user.branchId).map((u: any) => u.id);
  if (user.role === 'Coordinator')
    return orgUsers.filter((u: any) => u.departmentId === user.departmentId).map((u: any) => u.id);
  return [user.id];
}

const router = Router();

function normalizeAreaPreferenceIds(input: any): string[] | undefined {
  if (input === undefined) return undefined;
  if (input === null) return [];
  let arr: string[];
  if (typeof input === 'string') {
    arr = input.split(',').map((s: string) => s.trim()).filter(Boolean);
  } else if (Array.isArray(input)) {
    arr = input.map((s: any) => String(s).trim()).filter(Boolean);
  } else {
    return undefined;
  }
  return [...new Set(arr)];
}

const CC_EDITORS = ['Admin', 'Organization Owner', 'Administrator', 'Super Admin', 'Branch Manager'];

router.get('/email-settings', async (req: any, res) => {
  try {
    res.json({ cc: (await getLeadCc(req.user.organizationId)).join(', '), canEdit: CC_EDITORS.includes(req.user.role) });
  } catch (error: any) {
    console.error('Error reading lead email settings:', error);
    res.status(500).json({ message: 'Failed to read the email settings' });
  }
});

router.put('/email-settings', async (req: any, res) => {
  try {
    if (!CC_EDITORS.includes(req.user.role)) return res.status(403).json({ message: 'Only an admin or branch manager can change the CC list' });
    const { emails, invalid } = parseCcList(req.body?.cc);
    if (invalid.length) return res.status(400).json({ message: 'Not an email address: ' + invalid.join(', ') });
    await setLeadCc(req.user.organizationId, emails);
    res.json({ cc: emails.join(', ') });
  } catch (error: any) {
    console.error('Error saving lead email settings:', error);
    res.status(500).json({ message: 'Failed to save the email settings' });
  }
});

// Keeps the contact in step with the lead, then tells the new owner by email.
async function onAssigned(req: any, clientId: string, assigneeId: string) {
  await db.update(clients)
    .set({ assignedUserId: assigneeId, assignedByUserId: req.user.id, assignedAt: new Date(), updatedAt: new Date() } as any)
    .where(and(eq(clients.id, clientId), eq(clients.organizationId, req.user.organizationId)));
  return sendLeadAssignedEmail({
    organizationId: req.user.organizationId, clientId, assigneeId,
    assignerName: req.user.name || 'your manager', baseUrl: crmBaseUrl(req),
  });
}

router.get('/', async (req: any, res) => {
  try {
    const orgId = req.user.organizationId;
    const { clientId } = req.query;

    let conditions = [
      eq(leads.organizationId, orgId),
      isNull(leads.deletedAt),
    ];

    if (clientId) {
      conditions.push(eq(leads.clientId, clientId as string));
    }

    const scopedIds = await getLeadScopedUserIds(req.user);
    if (scopedIds !== null) {
      if (scopedIds.length === 0) return res.json([]);
      conditions.push(inArray(leads.assignedUserId, scopedIds));
    }

    const results = await db
      .select({
        id: leads.id,
        organizationId: leads.organizationId,
        clientId: leads.clientId,
        dealType: leads.dealType,
        stage: leads.stage,
        temperature: leads.temperature,
        lostReason: leads.lostReason,
        lostNotes: leads.lostNotes,
        budget: leads.budget,
        budgetMin: leads.budgetMin,
        budgetMax: leads.budgetMax,
        areaPreference: leads.areaPreference,
        areaPreferenceIds: leads.areaPreferenceIds,
        propertyType: leads.propertyType,
        bedsRequired: leads.bedsRequired,
        bedsMin: leads.bedsMin,
        bedsMax: leads.bedsMax,
        purpose: leads.purpose,
        timeline: leads.timeline,
        financeType: leads.financeType,
        assignedUserId: leads.assignedUserId,
        createdAt: leads.createdAt,
        updatedAt: leads.updatedAt,
        deletedAt: leads.deletedAt,
        clientName: clients.name,
        clientPhone: clients.phone,
        clientValue: clients.value,
        clientCurrency: clients.currency,
        assignedUserName: users.name,
      })
      .from(leads)
      .leftJoin(clients, eq(leads.clientId, clients.id))
      .leftJoin(users, eq(leads.assignedUserId, users.id))
      .where(and(...conditions));

    res.json(results);
  } catch (error: any) {
    console.error('Error fetching leads:', error);
    res.status(500).json({ message: 'Failed to fetch leads' });
  }
});

router.post('/', async (req: any, res) => {
  try {
    const orgId = req.user.organizationId;
    const data = insertLeadSchema.parse({
      ...req.body,
      organizationId: orgId,
    });

    if (data.stage === 'not_interested') {
      if (!data.lostReason || !LOST_REASON_VALUES.includes(data.lostReason as any)) {
        return res.status(400).json({
          message: 'lostReason is required when stage is "Not Interested" and must be one of: ' + LOST_REASON_VALUES.join(', ')
        });
      }
    }

    if (data.stage === 'qualified') {
      const errors = validateQualifiedFields(data);
      if (errors.length > 0) {
        return res.status(400).json({
          message: 'Qualified stage requires: ' + errors.join(', ')
        });
      }
    }

    const existing = await db
      .select({ id: leads.id })
      .from(leads)
      .where(
        and(
          eq(leads.organizationId, orgId),
          eq(leads.clientId, data.clientId),
        )
      );

    if (existing.length > 0) {
      return res.status(409).json({ message: 'A lead already exists for this contact in your organization' });
    }

    let result;
    try {
      [result] = await db.insert(leads).values({
        ...data,
        ...(req.body.industry ? { industry: req.body.industry } : {}),
      } as any).returning();
    } catch (dbError: any) {
      if (dbError?.code === '23505' && dbError?.constraint?.includes('unique_org_client_lead')) {
        return res.status(409).json({ message: 'A lead already exists for this contact in your organization' });
      }
      throw dbError;
    }

    const assignmentEmail = (result as any).assignedUserId
      ? await onAssigned(req, (result as any).clientId, (result as any).assignedUserId) : undefined;
    res.status(201).json({ ...(result as any), assignmentEmail });
  } catch (error: any) {
    console.error('Error creating lead:', error);
    if (error?.code === '23505' && error?.constraint?.includes('unique_org_client_lead')) {
      return res.status(409).json({ message: 'A lead already exists for this contact in your organization' });
    }
    res.status(500).json({ message: error.message || 'Failed to create lead' });
  }
});

router.patch('/:id', async (req: any, res) => {
  try {
    const orgId = req.user.organizationId;
    const { id } = req.params;

    const [existing] = await db
      .select()
      .from(leads)
      .where(and(eq(leads.id, id), eq(leads.organizationId, orgId)));

    if (!existing) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    const {
      dealType, stage, temperature, assignedUserId,
      budget, budgetMin, budgetMax,
      bedsRequired, bedsMin, bedsMax,
      areaPreference, areaPreferenceIds: rawAreaPreferenceIds,
      propertyType, purpose, timeline,
      financeType, lostReason, lostNotes,
    } = req.body;

    const updates: any = { updatedAt: new Date() };
    if (dealType !== undefined) updates.dealType = dealType;
    if (stage !== undefined) updates.stage = stage;
    if (temperature !== undefined) updates.temperature = temperature;
    if (assignedUserId !== undefined) updates.assignedUserId = assignedUserId || null;
    if (budget !== undefined) updates.budget = budget;
    if (budgetMin !== undefined) updates.budgetMin = budgetMin;
    if (budgetMax !== undefined) updates.budgetMax = budgetMax;
    if (bedsRequired !== undefined) updates.bedsRequired = bedsRequired;
    if (bedsMin !== undefined) updates.bedsMin = bedsMin;
    if (bedsMax !== undefined) updates.bedsMax = bedsMax;
    if (areaPreference !== undefined) updates.areaPreference = areaPreference;
    const normalizedAreaIds = normalizeAreaPreferenceIds(rawAreaPreferenceIds);
    if (normalizedAreaIds !== undefined) updates.areaPreferenceIds = normalizedAreaIds;
    if (propertyType !== undefined) updates.propertyType = propertyType;
    if (purpose !== undefined) updates.purpose = purpose;
    if (timeline !== undefined) updates.timeline = timeline;
    if (financeType !== undefined) updates.financeType = financeType;
    if (lostReason !== undefined) updates.lostReason = lostReason;
    if (lostNotes !== undefined) updates.lostNotes = lostNotes;

    const targetStage = updates.stage ?? existing.stage;
    const stageChanged = updates.stage !== undefined && updates.stage !== existing.stage;

    if (stageChanged && existing.stage === 'not_interested' && targetStage !== 'not_interested') {
      updates.lostReason = null;
      updates.lostNotes = null;
    }

    const merged = { ...existing, ...updates };

    if (targetStage === 'not_interested') {
      const effectiveLostReason = merged.lostReason;
      if (!effectiveLostReason || !LOST_REASON_VALUES.includes(effectiveLostReason as any)) {
        return res.status(400).json({
          message: 'lostReason is required when stage is "Not Interested" and must be one of: ' + LOST_REASON_VALUES.join(', ')
        });
      }
    }

    if (targetStage === 'qualified') {
      const errors = validateQualifiedFields(merged);
      if (errors.length > 0) {
        return res.status(400).json({
          message: 'Qualified stage requires: ' + errors.join(', ')
        });
      }
    }

    const [result] = await db
      .update(leads)
      .set(updates)
      .where(and(eq(leads.id, id), eq(leads.organizationId, orgId)))
      .returning();

    const newOwner = updates.assignedUserId && updates.assignedUserId !== existing.assignedUserId ? updates.assignedUserId : null;
    const assignmentEmail = newOwner ? await onAssigned(req, existing.clientId, newOwner) : undefined;
    res.json({ ...result, assignmentEmail });
  } catch (error: any) {
    console.error('Error updating lead:', error);
    res.status(500).json({ message: 'Failed to update lead' });
  }
});

function validateQualifiedFields(data: any): string[] {
  const missing: string[] = [];

  const hasBudget = data.budgetMin || data.budgetMax || data.budget;
  if (!hasBudget) missing.push('budget range (budgetMin or budgetMax, or legacy budget)');

  const hasArea = (data.areaPreferenceIds && data.areaPreferenceIds.length > 0) || data.areaPreference;
  if (!hasArea) missing.push('at least one area preference');

  if (!data.propertyType) missing.push('propertyType');

  const hasBeds = data.bedsMin != null || data.bedsMax != null || data.bedsRequired != null;
  if (!hasBeds) missing.push('beds (bedsMin, bedsMax, or legacy bedsRequired)');

  if (!data.financeType) missing.push('financeType');
  if (!data.timeline) missing.push('timeline');
  if (!data.purpose) missing.push('purpose');

  return missing;
}

export default router;
