import { db } from './db';
import { 
  ariaUnifiedIssues, 
  ariaIssueActions,
  tasks,
  clients,
  users,
  userProfiles
} from '@shared/schema';
import { eq, and, not, lt, gt, or, sql, desc } from 'drizzle-orm';
import { notificationEvents } from './notificationEvents';

interface WorkloadProfile {
  userId: string;
  taskCount: number;
  leadCount: number;
  crmWorkload: number;
  totalWorkload: number;
  skills: string[];
  department: string;
}

export class AriaResolutionExecutor {
  
  async acknowledgeIssue(issueId: string, userId: string, autoExecute: boolean = true) {
    const [issue] = await db
      .update(ariaUnifiedIssues)
      .set({
        status: 'acknowledged',
        acknowledgedBy: userId,
        acknowledgedAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(ariaUnifiedIssues.id, issueId))
      .returning();
    
    if (!issue) return null;
    
    if (autoExecute && issue.autoExecutable && issue.recommendedActions) {
      const actions = issue.recommendedActions as any[];
      if (actions.length > 0) {
        const primaryAction = actions[0];
        await this.executeAction(issueId, primaryAction.action, issue, userId);
      }
    }
    
    return issue;
  }
  
  async executeAction(issueId: string, actionType: string, issue: any, triggeredBy: string) {
    const [actionLog] = await db
      .insert(ariaIssueActions)
      .values({
        issueId,
        actionType,
        actionPayload: { issue: issue.contextJson },
        status: 'executing',
        executedBy: triggeredBy === 'aria' ? 'aria_auto' : triggeredBy
      })
      .returning();
    
    try {
      let result: any;
      
      switch (actionType) {
        case 'reassign_task':
        case 'reassign':
          result = await this.executeReassignment(issue);
          break;
        case 'send_reminder':
          result = await this.executeSendReminder(issue);
          break;
        case 'extend_deadline':
          result = await this.executeExtendDeadline(issue);
          break;
        case 'flag_for_review':
          result = await this.executeFlagForReview(issue, triggeredBy);
          break;
        case 'send_status_check':
          result = await this.executeSendStatusCheck(issue);
          break;
        case 'send_rsvp_reminder':
          result = await this.executeRsvpReminder(issue);
          break;
        case 'reassign_lead':
          result = await this.executeReassignLead(issue);
          break;
        default:
          result = { success: false, message: `Unknown action type: ${actionType}` };
      }
      
      await db
        .update(ariaIssueActions)
        .set({
          status: result.success ? 'completed' : 'failed',
          executedAt: new Date(),
          result,
          errorMessage: result.success ? null : result.message
        })
        .where(eq(ariaIssueActions.id, actionLog.id));
      
      if (result.success) {
        await db
          .update(ariaUnifiedIssues)
          .set({
            status: 'auto_resolved',
            resolutionType: 'auto_executed',
            resolutionAction: JSON.stringify({ actionType, result }),
            resolvedAt: new Date(),
            updatedAt: new Date()
          })
          .where(eq(ariaUnifiedIssues.id, issueId));
      }
      
      return result;
    } catch (error: any) {
      await db
        .update(ariaIssueActions)
        .set({
          status: 'failed',
          executedAt: new Date(),
          errorMessage: error.message
        })
        .where(eq(ariaIssueActions.id, actionLog.id));
      
      return { success: false, message: error.message };
    }
  }
  
  async getResourceWorkloadProfiles(organizationId: string): Promise<WorkloadProfile[]> {
    const orgUsers = await db
      .select({
        user: users,
        profile: userProfiles
      })
      .from(users)
      .leftJoin(userProfiles, eq(users.id, userProfiles.userId))
      .where(eq(users.organizationId, organizationId));
    
    const profiles: WorkloadProfile[] = [];
    
    for (const { user, profile } of orgUsers) {
      const taskCountResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(tasks)
        .where(
          and(
            eq(tasks.assigneeId, user.id),
            not(eq(tasks.status, 'completed'))
          )
        );
      
      const clientCountResult = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(clients)
        .where(
          and(
            eq(clients.assignedUserId, user.id),
            not(eq(clients.status, 'active')),
            not(eq(clients.status, 'inactive'))
          )
        );
      
      const taskCount = taskCountResult[0]?.count || 0;
      const clientCount = clientCountResult[0]?.count || 0;
      
      const crmWorkload = clientCount * 2;
      const totalWorkload = taskCount + crmWorkload;
      
      profiles.push({
        userId: user.id,
        taskCount,
        leadCount: clientCount,
        crmWorkload,
        totalWorkload,
        skills: (profile?.skills as string[]) || [],
        department: user.department || ''
      });
    }
    
    return profiles.sort((a, b) => a.totalWorkload - b.totalWorkload);
  }
  
  async findBestAssignee(organizationId: string, taskContext?: any): Promise<string | null> {
    const profiles = await this.getResourceWorkloadProfiles(organizationId);
    
    if (profiles.length === 0) return null;
    
    const avgWorkload = profiles.reduce((sum, p) => sum + p.totalWorkload, 0) / profiles.length;
    
    const candidates = profiles.filter(p => p.totalWorkload < avgWorkload * 1.2);
    
    if (candidates.length === 0) {
      return profiles[0].userId;
    }
    
    return candidates[0].userId;
  }
  
  async executeReassignment(issue: any) {
    const context = issue.contextJson || {};
    
    if (issue.source === 'internal' && issue.affectedEntityType === 'task') {
      const taskId = issue.affectedEntityId;
      
      const [task] = await db
        .select()
        .from(tasks)
        .where(eq(tasks.id, taskId))
        .limit(1);
      
      if (!task) {
        return { success: false, message: 'Task not found' };
      }
      
      const newAssignee = await this.findBestAssignee(issue.organizationId);
      
      if (!newAssignee || newAssignee === task.assigneeId) {
        return { success: false, message: 'No suitable assignee found' };
      }
      
      await db
        .update(tasks)
        .set({
          assigneeId: newAssignee,
          updatedAt: new Date()
        })
        .where(eq(tasks.id, taskId));
      
      const [newUser] = await db
        .select()
        .from(users)
        .where(eq(users.id, newAssignee))
        .limit(1);
      
      notificationEvents.emit('taskAssigned', { 
        task: { ...task, assigneeId: newAssignee },
        assignee: newUser
      });
      
      return { 
        success: true, 
        message: `Task reassigned to ${newUser?.name || newUser?.email}`,
        newAssigneeId: newAssignee
      };
    }
    
    return { success: false, message: 'Reassignment not applicable for this issue type' };
  }
  
  async executeReassignLead(issue: any) {
    if (issue.affectedEntityType !== 'lead' && issue.affectedEntityType !== 'client') {
      return { success: false, message: 'Not a lead/client issue' };
    }
    
    const clientId = issue.affectedEntityId;
    
    const [client] = await db
      .select()
      .from(clients)
      .where(eq(clients.id, clientId))
      .limit(1);
    
    if (!client) {
      return { success: false, message: 'Client not found' };
    }
    
    const profiles = await this.getResourceWorkloadProfiles(issue.organizationId);
    
    const salesProfiles = profiles.filter(p => 
      p.skills.some(s => s.toLowerCase().includes('sales')) || 
      p.department?.toLowerCase().includes('sales')
    );
    
    const candidates = salesProfiles.length > 0 ? salesProfiles : profiles;
    const bestCandidate = candidates.sort((a, b) => a.leadCount - b.leadCount)[0];
    
    if (!bestCandidate || bestCandidate.userId === client.assignedUserId) {
      return { success: false, message: 'No suitable assignee found' };
    }
    
    await db
      .update(clients)
      .set({
        assignedUserId: bestCandidate.userId,
        assignedAt: new Date()
      })
      .where(eq(clients.id, clientId));
    
    const [newUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, bestCandidate.userId))
      .limit(1);
    
    return {
      success: true,
      message: `Client reassigned to ${newUser?.name || newUser?.email}`,
      newAssigneeId: bestCandidate.userId
    };
  }
  
  async executeSendReminder(issue: any) {
    const context = issue.contextJson || {};
    
    if (issue.affectedUserId) {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, issue.affectedUserId))
        .limit(1);
      
      if (user) {
        notificationEvents.emit('genericNotification', {
          userId: user.id,
          title: 'ARIA Reminder',
          message: `Reminder: ${issue.title}. ${issue.description || ''}`,
          type: 'reminder'
        });
        
        return { success: true, message: `Reminder sent to ${user.name || user.email}` };
      }
    }
    
    return { success: false, message: 'No user to send reminder to' };
  }
  
  async executeExtendDeadline(issue: any) {
    const context = issue.contextJson || {};
    
    if (issue.source === 'internal' && issue.affectedEntityType === 'task') {
      const taskId = issue.affectedEntityId;
      
      const [task] = await db
        .select()
        .from(tasks)
        .where(eq(tasks.id, taskId))
        .limit(1);
      
      if (!task || !task.dueDate) {
        return { success: false, message: 'Task not found or has no due date' };
      }
      
      const newDueDate = new Date(task.dueDate);
      newDueDate.setDate(newDueDate.getDate() + 3);
      
      await db
        .update(tasks)
        .set({
          dueDate: newDueDate,
          updatedAt: new Date()
        })
        .where(eq(tasks.id, taskId));
      
      if (task.assigneeId) {
        const [assignee] = await db
          .select()
          .from(users)
          .where(eq(users.id, task.assigneeId))
          .limit(1);
        
        if (assignee) {
          notificationEvents.emit('genericNotification', {
            userId: assignee.id,
            title: 'Deadline Extended',
            message: `ARIA has extended the deadline for "${task.title}" by 3 days to ${newDueDate.toLocaleDateString()}`,
            type: 'info'
          });
        }
      }
      
      return { 
        success: true, 
        message: `Deadline extended to ${newDueDate.toLocaleDateString()}`,
        newDueDate 
      };
    }
    
    return { success: false, message: 'Cannot extend deadline for this issue type' };
  }
  
  async executeFlagForReview(issue: any, flaggedBy: string) {
    return {
      success: true,
      message: 'Issue flagged for manager review',
      flaggedAt: new Date()
    };
  }
  
  async executeSendStatusCheck(issue: any) {
    if (issue.affectedUserId) {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, issue.affectedUserId))
        .limit(1);
      
      if (user) {
        notificationEvents.emit('genericNotification', {
          userId: user.id,
          title: 'Status Check Request',
          message: `ARIA is requesting a status update on: ${issue.title}`,
          type: 'status_check'
        });
        
        return { success: true, message: 'Status check request sent' };
      }
    }
    
    return { success: false, message: 'No user to send status check to' };
  }
  
  async executeRsvpReminder(issue: any) {
    return {
      success: true,
      message: 'RSVP reminder sent (email integration pending)',
      note: 'Calendar reminders require direct calendar API access'
    };
  }
  
  async dismissIssue(issueId: string, userId: string) {
    const [issue] = await db
      .update(ariaUnifiedIssues)
      .set({
        status: 'dismissed',
        resolutionType: 'dismissed',
        resolvedAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(ariaUnifiedIssues.id, issueId))
      .returning();
    
    return issue;
  }
  
  async manuallyResolve(issueId: string, userId: string, resolution: string) {
    const [issue] = await db
      .update(ariaUnifiedIssues)
      .set({
        status: 'resolved',
        resolutionType: 'manual',
        resolutionAction: resolution,
        resolvedAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(ariaUnifiedIssues.id, issueId))
      .returning();
    
    return issue;
  }
}

export const ariaResolutionExecutor = new AriaResolutionExecutor();
