import { db } from "./db";
import { users, inventory, maintenanceTickets, userNotifications, tasks, deals } from "../shared/schema";
import { eq, and, lte, gte, ne, sql, inArray, notInArray, isNotNull } from "drizzle-orm";
import { notificationEvents, NOTIFICATION_EVENTS } from "./notificationEvents";

function daysFromNow(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  const diff = d.getTime() - Date.now();
  return Math.round(diff / 86400000);
}

async function alreadyNotifiedToday(userId: string, scheduleKey: string): Promise<boolean> {
  try {
    const cutoff = new Date(Date.now() - 22 * 60 * 60 * 1000);
    const rows = await db.select({ id: userNotifications.id })
      .from(userNotifications)
      .where(and(
        eq(userNotifications.userId, userId),
        sql`metadata->>'scheduleKey' = ${scheduleKey}`,
        gte(userNotifications.createdAt, cutoff)
      ))
      .limit(1);
    return rows.length > 0;
  } catch {
    return false;
  }
}

async function checkDocumentExpiries() {
  try {
    const WARN_DAYS = [30, 7, 1];
    const allUsers = await db.select({
      id: users.id,
      name: users.name,
      organizationId: users.organizationId,
      reraCardExpiry: users.reraCardExpiry,
      emiratesIdExpiry: users.emiratesIdExpiry,
      visaExpiry: users.visaExpiry,
    }).from(users);

    for (const u of allUsers) {
      if (!u.organizationId) continue;
      const docs = [
        { type: 'RERA Card', key: 'rera', expiry: u.reraCardExpiry, actionUrl: '/profile' },
        { type: 'Emirates ID', key: 'eid', expiry: u.emiratesIdExpiry, actionUrl: '/profile' },
        { type: 'Visa', key: 'visa', expiry: u.visaExpiry, actionUrl: '/profile' },
      ];

      for (const doc of docs) {
        const days = daysFromNow(doc.expiry);
        if (days === null || !WARN_DAYS.includes(days)) continue;

        const scheduleKey = `doc_${doc.key}_${u.id}_${days}d`;
        if (await alreadyNotifiedToday(u.id, scheduleKey)) continue;

        const label = days === 1 ? 'Tomorrow' : `in ${days} Days`;
        notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
          userId: u.id,
          organizationId: u.organizationId,
          title: `${doc.type} Expiring ${label}`,
          message: `Your ${doc.type} expires on ${new Date(doc.expiry!).toLocaleDateString('en-GB')}. Please arrange renewal immediately.`,
          type: 'hr_alert',
          actionUrl: doc.actionUrl,
          metadata: { scheduleKey, documentType: doc.type, daysUntil: days, expiryDate: doc.expiry },
        });

        // Also alert HR Managers
        const hrManagers = await db.select({ id: users.id })
          .from(users)
          .where(and(
            eq(users.organizationId, u.organizationId),
            inArray(users.role, ['HR Manager', 'Admin', 'Organization Owner'])
          ));

        for (const hr of hrManagers) {
          if (hr.id === u.id) continue;
          const hrKey = `doc_${doc.key}_hr_${hr.id}_emp_${u.id}_${days}d`;
          if (await alreadyNotifiedToday(hr.id, hrKey)) continue;
          notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
            userId: hr.id,
            organizationId: u.organizationId,
            title: `${u.name}'s ${doc.type} Expiring ${label}`,
            message: `${u.name}'s ${doc.type} expires on ${new Date(doc.expiry!).toLocaleDateString('en-GB')}.`,
            type: 'hr_alert',
            actionUrl: '/users',
            metadata: { scheduleKey: hrKey, documentType: doc.type, employeeId: u.id, employeeName: u.name, daysUntil: days },
          });
        }
      }
    }
  } catch (e) {
    console.error('[ScheduledNotifications] Document expiry check error:', e);
  }
}

async function checkPropertyContractExpiries() {
  try {
    const WARN_DAYS = [90, 30, 7];
    const props = await db.select({
      id: inventory.id,
      title: inventory.title,
      organizationId: inventory.organizationId,
      contractExpiryDate: inventory.contractExpiryDate,
    }).from(inventory)
      .where(and(
        eq(inventory.listingCategory, 'rental'),
        sql`contract_expiry_date IS NOT NULL`
      ));

    for (const p of props) {
      if (!p.organizationId || !p.contractExpiryDate) continue;
      const days = daysFromNow(p.contractExpiryDate.toString());
      if (days === null || !WARN_DAYS.includes(days)) continue;

      const label = days === 7 ? 'in 7 Days' : `in ${days} Days`;

      // Notify Finance Managers + Admins
      const financeAdmins = await db.select({ id: users.id })
        .from(users)
        .where(and(
          eq(users.organizationId, p.organizationId),
          inArray(users.role, ['Finance Manager', 'Admin', 'Organization Owner', 'Branch Manager'])
        ));

      for (const fa of financeAdmins) {
        const scheduleKey = `contract_${p.id}_${fa.id}_${days}d`;
        if (await alreadyNotifiedToday(fa.id, scheduleKey)) continue;
        notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
          userId: fa.id,
          organizationId: p.organizationId,
          title: `Rental Contract Expiring ${label}`,
          message: `The rental contract for "${p.title}" expires on ${new Date(p.contractExpiryDate!).toLocaleDateString('en-GB')}.`,
          type: 'property_alert',
          actionUrl: '/aria-knowledge',
          metadata: { scheduleKey, propertyId: p.id, propertyTitle: p.title, daysUntil: days },
        });
      }

    }
  } catch (e) {
    console.error('[ScheduledNotifications] Property contract expiry check error:', e);
  }
}

async function checkRentalCheques() {
  try {
    const WARN_DAYS = [7, 1];
    const props = await db.select({
      id: inventory.id,
      title: inventory.title,
      organizationId: inventory.organizationId,
      rentalCheques: inventory.rentalCheques,
      assignedUserId: inventory.assignedUserId,
    }).from(inventory)
      .where(sql`rental_cheques IS NOT NULL AND jsonb_array_length(rental_cheques) > 0`);

    for (const p of props) {
      if (!p.organizationId || !p.rentalCheques) continue;
      const cheques = p.rentalCheques as Array<{ chequeNumber: string; bank: string; amount: string; dueDate: string; status: string }>;

      for (const ch of cheques) {
        if (ch.status === 'cleared') continue;
        const days = daysFromNow(ch.dueDate);
        if (days === null || !WARN_DAYS.includes(days)) continue;

        const financeAdmins = await db.select({ id: users.id })
          .from(users)
          .where(and(
            eq(users.organizationId, p.organizationId),
            inArray(users.role, ['Finance Manager', 'Admin', 'Organization Owner'])
          ));

        for (const fa of financeAdmins) {
          const scheduleKey = `cheque_${p.id}_${ch.chequeNumber}_${fa.id}_${days}d`;
          if (await alreadyNotifiedToday(fa.id, scheduleKey)) continue;
          const label = days === 1 ? 'Tomorrow' : `in ${days} Days`;
          notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
            userId: fa.id,
            organizationId: p.organizationId,
            title: `Cheque Due ${label} — ${p.title}`,
            message: `Cheque #${ch.chequeNumber} (${ch.bank}) for AED ${parseFloat(ch.amount || '0').toLocaleString()} is due on ${new Date(ch.dueDate).toLocaleDateString('en-GB')}.`,
            type: 'finance_alert',
            actionUrl: '/aria-knowledge',
            metadata: { scheduleKey, propertyId: p.id, chequeNumber: ch.chequeNumber, amount: ch.amount, daysUntil: days },
          });
        }
      }
    }
  } catch (e) {
    console.error('[ScheduledNotifications] Rental cheques check error:', e);
  }
}

async function checkOverdueMaintenance() {
  try {
    const now = new Date();
    const overdue = await db.select({
      id: maintenanceTickets.id,
      title: maintenanceTickets.title,
      organizationId: maintenanceTickets.organizationId,
      priority: maintenanceTickets.priority,
      assignedUserId: maintenanceTickets.assignedUserId,
      scheduledDate: maintenanceTickets.scheduledDate,
    }).from(maintenanceTickets)
      .where(and(
        ne(maintenanceTickets.status, 'completed'),
        ne(maintenanceTickets.status, 'cancelled'),
        lte(maintenanceTickets.scheduledDate, now),
        sql`scheduled_date IS NOT NULL`
      ));

    if (overdue.length === 0) return;

    // Group by org
    const byOrg = new Map<string, typeof overdue>();
    for (const t of overdue) {
      if (!t.organizationId) continue;
      if (!byOrg.has(t.organizationId)) byOrg.set(t.organizationId, []);
      byOrg.get(t.organizationId)!.push(t);
    }

    for (const [orgId, tickets] of byOrg) {
      const managers = await db.select({ id: users.id })
        .from(users)
        .where(and(
          eq(users.organizationId, orgId),
          inArray(users.role, ['Branch Manager', 'Admin', 'Organization Owner', 'Coordinator'])
        ));

      for (const mgr of managers) {
        const scheduleKey = `overdue_maint_${orgId}_${mgr.id}_${new Date().toISOString().split('T')[0]}`;
        if (await alreadyNotifiedToday(mgr.id, scheduleKey)) continue;
        notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
          userId: mgr.id,
          organizationId: orgId,
          title: `${tickets.length} Overdue Maintenance Ticket${tickets.length > 1 ? 's' : ''}`,
          message: tickets.length === 1
            ? `"${tickets[0].title}" is overdue and needs attention.`
            : `${tickets.length} maintenance tickets are overdue. Oldest: "${tickets[0].title}".`,
          type: 'maintenance_alert',
          actionUrl: '/aria-knowledge',
          metadata: { scheduleKey, overdueCount: tickets.length },
        });
      }

      // Also notify assigned users for their own tickets
      for (const t of tickets) {
        if (!t.assignedUserId) continue;
        const scheduleKey = `overdue_ticket_${t.id}_${t.assignedUserId}_${new Date().toISOString().split('T')[0]}`;
        if (await alreadyNotifiedToday(t.assignedUserId, scheduleKey)) continue;
        notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
          userId: t.assignedUserId,
          organizationId: orgId,
          title: 'Maintenance Ticket Overdue',
          message: `"${t.title}" was scheduled but has not been completed yet.`,
          type: 'maintenance_alert',
          actionUrl: '/aria-knowledge',
          metadata: { scheduleKey, ticketId: t.id },
        });
      }
    }
  } catch (e) {
    console.error('[ScheduledNotifications] Overdue maintenance check error:', e);
  }
}

async function checkTaskDeadlines() {
  try {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const tomorrow2 = new Date(Date.now() + 48 * 60 * 60 * 1000);

    const dueTomorrow = await db.select({
      id: tasks.id,
      title: tasks.title,
      assigneeId: tasks.assigneeId,
      dueDate: tasks.dueDate,
      organizationId: users.organizationId,
    }).from(tasks)
      .innerJoin(users, eq(tasks.assigneeId, users.id))
      .where(and(
        ne(tasks.status, 'Completed'),
        gte(tasks.dueDate, tomorrow),
        lte(tasks.dueDate, tomorrow2),
        sql`${tasks.assigneeId} IS NOT NULL`
      ));

    for (const task of dueTomorrow) {
      if (!task.assigneeId || !task.organizationId) continue;
      const scheduleKey = `task_deadline_${task.id}_${task.assigneeId}`;
      if (await alreadyNotifiedToday(task.assigneeId, scheduleKey)) continue;
      notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
        userId: task.assigneeId,
        organizationId: task.organizationId,
        title: 'Task Due Tomorrow',
        message: `"${task.title}" is due tomorrow. Make sure it's completed on time.`,
        type: 'task_update',
        actionUrl: '/tasks',
        metadata: { scheduleKey, taskId: task.id, taskTitle: task.title },
      });
    }
  } catch (e) {
    console.error('[ScheduledNotifications] Task deadline check error:', e);
  }
}

async function checkDealContractExpiries() {
  try {
    // Notify at 90 days out, then every 7 days until expiry (83, 76, 69 … 6, 0)
    const START_DAYS = 90;
    const INTERVAL  = 7;

    const activeDeals = await db.select({
      id: deals.id,
      title: deals.title,
      organizationId: deals.organizationId,
      assignedUserId: deals.assignedUserId,
      contractExpiryDate: deals.contractExpiryDate,
      ejariDate: deals.ejariDate,
    }).from(deals)
      .where(and(
        isNotNull(deals.contractExpiryDate),
        notInArray(deals.stage, ['closed_lost', 'closed', 'closed_won'] as any[])
      ));

    for (const deal of activeDeals) {
      if (!deal.organizationId) continue;

      // Use Ejari date as effective expiry when available, falling back to contractExpiryDate
      const effectiveDateStr = (deal.ejariDate as string | null) || (deal.contractExpiryDate ? deal.contractExpiryDate.toString() : null);
      if (!effectiveDateStr) continue;

      const days = daysFromNow(effectiveDateStr);
      if (days === null) continue;

      // Fire at exactly 90 days, then every 7 days down to 0 (inclusive)
      const isScheduledReminder = days >= 0 && days <= START_DAYS && (START_DAYS - days) % INTERVAL === 0;
      if (!isScheduledReminder) continue;

      const expirySource = (deal.ejariDate as string | null) ? 'Ejari' : 'Contract';
      const expiryDisplay = new Date(effectiveDateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });

      const isFirstReminder = days === START_DAYS;
      const title = isFirstReminder
        ? `Contract Expiry Alert — ${days} Days`
        : `Weekly Reminder — Contract Expires in ${days} Day${days !== 1 ? 's' : ''}`;
      const message = isFirstReminder
        ? `"${deal.title}" has a ${expirySource} expiry date of ${expiryDisplay}. Weekly reminders will follow until renewal or closure.`
        : `Reminder: The ${expirySource} for "${deal.title}" expires on ${expiryDisplay}. ${days === 0 ? 'Today is the expiry date.' : `${days} day${days !== 1 ? 's' : ''} remaining.`}`;

      // Admins, finance managers, branch managers + assigned agent
      const recipients = await db.select({ id: users.id })
        .from(users)
        .where(and(
          eq(users.organizationId, deal.organizationId),
          inArray(users.role, ['Finance Manager', 'Admin', 'Organization Owner', 'Branch Manager'])
        ));

      const recipientIds = new Set(recipients.map(r => r.id));
      if (deal.assignedUserId) recipientIds.add(deal.assignedUserId);

      for (const userId of recipientIds) {
        // Key includes days so each weekly reminder fires exactly once
        const scheduleKey = `deal_contract_${deal.id}_${userId}_${days}d`;
        if (await alreadyNotifiedToday(userId, scheduleKey)) continue;
        notificationEvents.emit(NOTIFICATION_EVENTS.GENERIC, {
          userId,
          organizationId: deal.organizationId,
          title,
          message,
          type: 'finance_alert',
          actionUrl: '/deals',
          metadata: { scheduleKey, dealId: deal.id, dealTitle: deal.title, daysUntil: days, expirySource },
        });
      }
    }
  } catch (e) {
    console.error('[ScheduledNotifications] Deal contract expiry check error:', e);
  }
}

async function runAllChecks() {
  console.log('[ScheduledNotifications] Running daily notification checks...');
  await Promise.allSettled([
    checkDocumentExpiries(),
    checkPropertyContractExpiries(),
    checkRentalCheques(),
    checkOverdueMaintenance(),
    checkTaskDeadlines(),
    checkDealContractExpiries(),
  ]);
  console.log('[ScheduledNotifications] Daily checks complete.');
}

export function startScheduledNotifications() {
  // Run once after 5s startup delay, then every 24 hours
  setTimeout(() => {
    runAllChecks();
    setInterval(runAllChecks, 24 * 60 * 60 * 1000);
  }, 5000);
  console.log('[ScheduledNotifications] Scheduler started (24h interval).');
}
