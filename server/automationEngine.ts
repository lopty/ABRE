import { db } from "./db";
import { leads, deals, clients, tasks, clientTasks, clientInteractions } from "../shared/schema";
import { eq, and, isNull, lt, sql, desc } from "drizzle-orm";

const AUTOMATION_ASSIGNER_ID_KEY = 'AUTOMATION_SYSTEM';

async function getSystemUserId(organizationId: string): Promise<string | null> {
  const { users } = await import("../shared/schema");
  const [admin] = await db.select({ id: users.id }).from(users)
    .where(and(eq(users.organizationId, organizationId), eq(users.role, 'Admin')))
    .limit(1);
  return admin?.id || null;
}

async function taskExists(title: string, clientId: string): Promise<boolean> {
  const existing = await db.select({ id: tasks.id }).from(tasks)
    .innerJoin(clientTasks, eq(clientTasks.taskId, tasks.id))
    .where(and(
      eq(clientTasks.clientId, clientId),
      eq(tasks.title, title),
      eq(tasks.status, 'Pending')
    ))
    .limit(1);
  return existing.length > 0;
}

async function createAutomatedTask(params: {
  title: string;
  description: string;
  clientId: string;
  assigneeId: string;
  assignerId: string;
  priority: string;
  dueDate: Date;
}) {
  const exists = await taskExists(params.title, params.clientId);
  if (exists) return;

  const [task] = await db.insert(tasks).values({
    title: params.title,
    description: params.description,
    assigneeId: params.assigneeId,
    assignerId: params.assignerId,
    type: 'CRM',
    priority: params.priority,
    status: 'Pending',
    dueDate: params.dueDate,
  }).returning();

  await db.insert(clientTasks).values({
    taskId: task.id,
    clientId: params.clientId,
  });

  return task;
}

async function runLeadAutomations() {
  const now = new Date();
  const fiveMinAgo = new Date(now.getTime() - 5 * 60 * 1000);
  const fortyEightHrsAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000);

  const allLeads = await db.select().from(leads).where(isNull(leads.deletedAt));

  for (const lead of allLeads) {
    const systemUserId = await getSystemUserId(lead.organizationId);
    if (!systemUserId) continue;
    const assignee = lead.assignedUserId || systemUserId;

    if (lead.stage === 'new' && lead.createdAt && new Date(lead.createdAt) < fiveMinAgo) {
      const interactions = await db.select({ id: clientInteractions.id }).from(clientInteractions)
        .where(eq(clientInteractions.clientId, lead.clientId))
        .limit(1);
      if (interactions.length === 0) {
        await createAutomatedTask({
          title: `Call now - New lead requires immediate contact`,
          description: `New lead has not been contacted within 5 minutes. Please reach out immediately.`,
          clientId: lead.clientId,
          assigneeId: assignee,
          assignerId: systemUserId,
          priority: 'High',
          dueDate: new Date(now.getTime() + 15 * 60 * 1000),
        });
      }
    }

    if (lead.stage === 'contacted' && lead.updatedAt && new Date(lead.updatedAt) < fortyEightHrsAgo) {
      await createAutomatedTask({
        title: `Follow-up required - No update in 48 hours`,
        description: `Lead was contacted but no update has been logged in 48 hours. Please follow up.`,
        clientId: lead.clientId,
        assigneeId: assignee,
        assignerId: systemUserId,
        priority: 'Medium',
        dueDate: new Date(now.getTime() + 2 * 60 * 60 * 1000),
      });
    }
  }
}

async function runDealAutomations() {
  const now = new Date();
  const twentyFourHrsAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);

  const allDeals = await db.select().from(deals).where(
    and(
      sql`${deals.stage} NOT IN ('closed_won', 'closed_lost', 'closed')`,
    )
  );

  for (const deal of allDeals) {
    const systemUserId = await getSystemUserId(deal.organizationId);
    if (!systemUserId) continue;
    const assignee = deal.assignedUserId || systemUserId;

    if (deal.stage === 'viewing_scheduled' && deal.stageChangedAt && new Date(deal.stageChangedAt) < twentyFourHrsAgo) {
      await createAutomatedTask({
        title: `Feedback required - Viewing done, no feedback logged`,
        description: `A viewing was scheduled but no feedback has been logged within 24 hours.`,
        clientId: deal.clientId,
        assigneeId: assignee,
        assignerId: systemUserId,
        priority: 'Medium',
        dueDate: new Date(now.getTime() + 4 * 60 * 60 * 1000),
      });
    }

    if (deal.stage === 'offer_made' && deal.stageChangedAt && new Date(deal.stageChangedAt) < threeDaysAgo) {
      await createAutomatedTask({
        title: `Negotiation reminder - Offer idle for 3 days`,
        description: `An offer was made but no progress in 3 days. Follow up on negotiation.`,
        clientId: deal.clientId,
        assigneeId: assignee,
        assignerId: systemUserId,
        priority: 'High',
        dueDate: new Date(now.getTime() + 2 * 60 * 60 * 1000),
      });
    }

    if ((deal.stage === 'closed_won' || deal.stage === 'closed') && deal.closedAt) {
      const sevenDaysAfterClose = new Date(new Date(deal.closedAt).getTime() + 7 * 24 * 60 * 60 * 1000);
      if (now >= sevenDaysAfterClose) {
        await createAutomatedTask({
          title: `Post-sale check-in - Thank you & referral`,
          description: `Deal closed 7 days ago. Send thank you message and ask for referrals.`,
          clientId: deal.clientId,
          assigneeId: assignee,
          assignerId: systemUserId,
          priority: 'Low',
          dueDate: new Date(now.getTime() + 24 * 60 * 60 * 1000),
        });
      }

      const ninetyDaysAfterClose = new Date(new Date(deal.closedAt).getTime() + 90 * 24 * 60 * 60 * 1000);
      if (now >= ninetyDaysAfterClose) {
        await createAutomatedTask({
          title: `90-day check-in - Market update`,
          description: `Deal closed 90 days ago. Share market update and check investment interest.`,
          clientId: deal.clientId,
          assigneeId: assignee,
          assignerId: systemUserId,
          priority: 'Low',
          dueDate: new Date(now.getTime() + 48 * 60 * 60 * 1000),
        });
      }
    }
  }
}

export async function runAllAutomations() {
  try {
    console.log('[AutomationEngine] Running lead automations...');
    await runLeadAutomations();
    console.log('[AutomationEngine] Running deal automations...');
    await runDealAutomations();
    console.log('[AutomationEngine] Automation cycle complete.');
  } catch (error) {
    console.error('[AutomationEngine] Error running automations:', error);
  }
}

let automationInterval: NodeJS.Timeout | null = null;

export function startAutomationEngine() {
  if (automationInterval) return;
  console.log('[AutomationEngine] Starting automation engine (5 min interval)...');
  runAllAutomations();
  automationInterval = setInterval(runAllAutomations, 5 * 60 * 1000);
}

export function stopAutomationEngine() {
  if (automationInterval) {
    clearInterval(automationInterval);
    automationInterval = null;
    console.log('[AutomationEngine] Stopped.');
  }
}
