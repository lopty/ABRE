import { db } from "../../db";
import { tasks, users } from "@shared/schema";
import { eq, and, sql, gte, lte, desc, or, isNull } from "drizzle-orm";
import { ariaCache, TeamMember } from "../cache";
import { ExtractedSlots } from "../slotExtractor";
import { formatResponse } from "../responseTemplates";
import { format, addDays, startOfDay, endOfDay, endOfWeek } from "date-fns";
import { v4 as uuidv4 } from "uuid";
import { notificationEvents, NOTIFICATION_EVENTS } from "../../notificationEvents";

interface TaskExecutorContext {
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

export async function executeCreateTask(
  context: TaskExecutorContext,
  slots: ExtractedSlots
): Promise<ExecutorResult> {
  try {
    // Extract task title
    const taskTitle = slots.taskTitle || extractTaskTitle(slots.rawMessage);
    
    if (!taskTitle || taskTitle.length < 3) {
      return {
        success: false,
        message: "What should the task be called? Please provide a task title."
      };
    }
    
    // Check permission - only managers can assign tasks to others
    const managerRoles = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'];
    const isManager = managerRoles.includes(context.userRole);
    const assigneeSlot = slots.assignee?.toLowerCase();
    const isAssigningToOthers = assigneeSlot && 
      assigneeSlot !== 'self' && 
      assigneeSlot !== 'me' && 
      assigneeSlot !== 'myself' &&
      assigneeSlot !== 'auto';
    
    if (isAssigningToOthers && !isManager) {
      return {
        success: false,
        message: formatResponse('permissionDenied', {
          additionalInfo: { action: 'assign tasks to others', requiredRole: 'manager or coordinator' }
        })
      };
    }

    // Resolve assignee (reuse assigneeSlot from permission check)
    let assigneeId = context.userId;
    let assigneeName = 'you';
    
    if (assigneeSlot && assigneeSlot !== 'self' && assigneeSlot !== 'me' && assigneeSlot !== 'myself') {
      if (assigneeSlot === 'auto') {
        // Auto-assign based on workload (simplified)
        const teamMembers = await ariaCache.getTeamMembers(context.organizationId);
        if (teamMembers.length > 0) {
          // Pick random team member for now (in full impl, would check workload)
          const randomMember = teamMembers[Math.floor(Math.random() * teamMembers.length)];
          assigneeId = randomMember.id;
          assigneeName = randomMember.name.split(' ')[0];
        }
      } else {
        // Find by name
        const member = await ariaCache.findTeamMemberByName(context.organizationId, assigneeSlot);
        if (member) {
          assigneeId = member.id;
          assigneeName = member.name.split(' ')[0];
        } else {
          const matches = await ariaCache.findMultipleByName(context.organizationId, assigneeSlot);
          if (matches.length > 1) {
            return {
              success: false,
              message: formatResponse('multipleMatches', {
                entityName: assigneeSlot,
                additionalInfo: { matches: matches.map(m => m.name) }
              })
            };
          }
          
          const allMembers = await ariaCache.getTeamMembers(context.organizationId);
          const suggestions = allMembers
            .filter(m => m.name.toLowerCase().includes(assigneeSlot.split(' ')[0]))
            .map(m => m.name)
            .slice(0, 3);
          
          return {
            success: false,
            message: formatResponse('personNotFound', {
              entityName: assigneeSlot,
              additionalInfo: { suggestions }
            })
          };
        }
      }
    }

    // Determine due date
    const dueDate = slots.date || addDays(new Date(), 7); // Default: 1 week from now

    // Determine priority
    const priority = slots.priority || 'Medium';

    // Create the task
    const taskId = uuidv4();
    
    await db.insert(tasks).values({
      id: taskId,
      organizationId: context.organizationId,
      createdById: context.userId,
      assignedToId: assigneeId,
      assignerId: context.userId,
      title: taskTitle,
      description: slots.taskDescription || '',
      status: 'Pending',
      priority: priority,
      dueDate: dueDate,
      branchId: context.branchId || null,
      departmentId: context.departmentId || null,
      type: 'operations',
    });

    // Notify assignee if not self
    if (assigneeId !== context.userId) {
      notificationEvents.emit(NOTIFICATION_EVENTS.TASK_ASSIGNED, {
        organizationId: context.organizationId,
        assigneeId,
        title: taskTitle,
        priority,
        dueDate: dueDate.toISOString(),
        assignerName: context.userName || 'Manager',
      });
    }

    return {
      success: true,
      message: formatResponse('taskCreated', {
        entityName: taskTitle,
        date: dueDate,
        additionalInfo: { assignee: assigneeName }
      }),
      entityCreated: {
        type: 'task',
        id: taskId,
        name: taskTitle
      }
    };

  } catch (error) {
    console.error('[TaskExecutor] Error:', error);
    return {
      success: false,
      message: formatResponse('generalError', {
        additionalInfo: { action: 'creating the task' }
      })
    };
  }
}

export async function executeGetMyTasks(
  context: TaskExecutorContext,
  slots: ExtractedSlots
): Promise<ExecutorResult> {
  try {
    const now = new Date();
    let conditions = [
      eq(tasks.assigneeId, context.userId),
      or(
        eq(tasks.status, 'Pending'),
        eq(tasks.status, 'In Progress')
      )
    ];

    // Apply filter
    const filter = (slots as any).filter || 'all';
    
    if (filter === 'today') {
      conditions.push(lte(tasks.dueDate, endOfDay(now)));
    } else if (filter === 'this_week') {
      conditions.push(lte(tasks.dueDate, endOfWeek(now)));
    } else if (filter === 'overdue') {
      conditions.push(sql`${tasks.dueDate} < ${startOfDay(now)}`);
    }

    const myTasks = await db.select({
      id: tasks.id,
      title: tasks.title,
      status: tasks.status,
      priority: tasks.priority,
      dueDate: tasks.dueDate,
    })
    .from(tasks)
    .where(and(...conditions))
    .orderBy(tasks.dueDate)
    .limit(15);

    if (myTasks.length === 0) {
      const filterText = filter === 'overdue' ? 'overdue' : 
                         filter === 'today' ? 'due today' :
                         filter === 'this_week' ? 'due this week' : 'pending';
      return {
        success: true,
        message: `Great news! You have no ${filterText} tasks.`
      };
    }

    // Group by priority
    const critical = myTasks.filter(t => t.priority === 'Critical');
    const high = myTasks.filter(t => t.priority === 'High');
    const medium = myTasks.filter(t => t.priority === 'Medium');
    const low = myTasks.filter(t => t.priority === 'Low');

    let taskList = '';
    
    const formatTaskGroup = (taskGroup: typeof myTasks, emoji: string) => {
      return taskGroup.map(t => {
        const dueDateStr = t.dueDate ? format(t.dueDate, 'MMM d') : 'No due date';
        const isOverdue = t.dueDate && t.dueDate < now;
        return `${emoji} ${t.title} - ${isOverdue ? '⚠️ Overdue' : dueDateStr}`;
      }).join('\n');
    };

    if (critical.length > 0) taskList += `🔴 **Critical:**\n${formatTaskGroup(critical, '•')}\n\n`;
    if (high.length > 0) taskList += `🟠 **High Priority:**\n${formatTaskGroup(high, '•')}\n\n`;
    if (medium.length > 0) taskList += `🟡 **Medium:**\n${formatTaskGroup(medium, '•')}\n\n`;
    if (low.length > 0) taskList += `🟢 **Low:**\n${formatTaskGroup(low, '•')}\n`;

    return {
      success: true,
      message: `${formatResponse('listIntro', {
        entityType: 'task',
        additionalInfo: { count: myTasks.length }
      })}\n\n${taskList.trim()}`
    };

  } catch (error) {
    console.error('[TaskExecutor] Get tasks error:', error);
    return {
      success: false,
      message: formatResponse('generalError', {
        additionalInfo: { action: 'fetching your tasks' }
      })
    };
  }
}

export async function executeReassignTask(
  context: TaskExecutorContext,
  slots: ExtractedSlots
): Promise<ExecutorResult> {
  try {
    // Check permission
    const managerRoles = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'];
    if (!managerRoles.includes(context.userRole)) {
      return {
        success: false,
        message: formatResponse('permissionDenied', {
          additionalInfo: { action: 'reassign tasks', requiredRole: 'manager or coordinator' }
        })
      };
    }

    // Find the task
    const taskTitle = slots.taskTitle || slots.rawMessage;
    const [existingTask] = await db.select()
      .from(tasks)
      .where(and(
        eq(tasks.organizationId, context.organizationId),
        sql`LOWER(${tasks.title}) LIKE ${`%${taskTitle.toLowerCase()}%`}`
      ))
      .limit(1);

    if (!existingTask) {
      return {
        success: false,
        message: formatResponse('taskNotFound', { entityName: taskTitle })
      };
    }

    // Find new assignee
    const newAssigneeName = slots.assignee || '';
    if (!newAssigneeName) {
      return {
        success: false,
        message: "Who should I reassign this task to?"
      };
    }

    const newAssignee = await ariaCache.findTeamMemberByName(context.organizationId, newAssigneeName);
    if (!newAssignee) {
      return {
        success: false,
        message: formatResponse('personNotFound', { entityName: newAssigneeName })
      };
    }

    // Update the task
    await db.update(tasks)
      .set({ assignedToId: newAssignee.id })
      .where(eq(tasks.id, existingTask.id));

    // Notify new assignee
    notificationEvents.emit(NOTIFICATION_EVENTS.TASK_ASSIGNED, {
      organizationId: context.organizationId,
      assigneeId: newAssignee.id,
      title: existingTask.title,
      priority: existingTask.priority || 'Medium',
      dueDate: existingTask.dueDate?.toISOString() || new Date().toISOString(),
      assignerName: context.userName || 'Manager',
    });

    return {
      success: true,
      message: formatResponse('taskReassigned', {
        entityName: existingTask.title,
        additionalInfo: { newAssignee: newAssignee.name.split(' ')[0] }
      })
    };

  } catch (error) {
    console.error('[TaskExecutor] Reassign error:', error);
    return {
      success: false,
      message: formatResponse('generalError', {
        additionalInfo: { action: 'reassigning the task' }
      })
    };
  }
}

function extractTaskTitle(message: string): string {
  // Remove common prefixes
  let title = message
    .replace(/^(create|add|make|new)\s*(a\s*)?(task|todo)?\s*(called|named|titled|:)?\s*/i, '')
    .replace(/\s*(due|by|before|for|to)\s+.*/i, '')
    .replace(/\s*(assigned?\s*to|assign)\s+.*/i, '')
    .replace(/\s*(priority|urgent|important|high|low|medium|critical)\s*/gi, '')
    .trim();
  
  // Capitalize first letter
  return title.charAt(0).toUpperCase() + title.slice(1);
}
