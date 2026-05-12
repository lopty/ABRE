import { db } from './db';
import { 
  userIntegrations, 
  ariaUnifiedIssues, 
  ariaExternalSyncStatus,
  ariaIssueActions,
  users,
  type InsertAriaUnifiedIssue
} from '@shared/schema';
import { eq, and, lt, isNull, or } from 'drizzle-orm';
import { google } from 'googleapis';
import asana from 'asana';
import { Client as MicrosoftClient } from '@microsoft/microsoft-graph-client';

interface CrawledIssue {
  source: string;
  externalId: string;
  issueType: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  contextJson: any;
  affectedEntityType: string;
  affectedEntityId: string;
  recommendedActions: any[];
  autoExecutable: boolean;
}

export class AriaExternalCrawler {
  
  async crawlAllIntegrationsForOrg(organizationId: string) {
    const integrations = await db
      .select()
      .from(userIntegrations)
      .innerJoin(users, eq(users.id, userIntegrations.userId))
      .where(
        and(
          eq(users.organizationId, organizationId),
          eq(userIntegrations.isConnected, true)
        )
      );
    
    const results: CrawledIssue[] = [];
    
    for (const { user_integrations: integration, users: user } of integrations) {
      try {
        const issues = await this.crawlIntegration(integration, user, organizationId);
        results.push(...issues);
      } catch (error) {
        console.error(`Error crawling ${integration.provider} for user ${user.id}:`, error);
      }
    }
    
    return results;
  }
  
  async crawlIntegration(integration: any, user: any, organizationId: string): Promise<CrawledIssue[]> {
    switch (integration.provider) {
      case 'asana':
        return this.crawlAsana(integration, user, organizationId);
      case 'google-calendar':
        return this.crawlGoogleCalendar(integration, user, organizationId);
      case 'outlook':
        return this.crawlOutlook(integration, user, organizationId);
      default:
        return [];
    }
  }
  
  async crawlAsana(integration: any, user: any, organizationId: string): Promise<CrawledIssue[]> {
    const issues: CrawledIssue[] = [];
    
    try {
      const client = asana.Client.create().useAccessToken(integration.accessToken);
      
      const me = await client.users.me();
      const workspaces = me.workspaces || [];
      
      for (const workspace of workspaces) {
        const tasks = await client.tasks.findAll({
          workspace: workspace.gid,
          assignee: 'me',
          completed_since: 'now',
          opt_fields: 'name,due_on,due_at,notes,completed,modified_at,projects.name'
        });
        
        const taskList = tasks.data || [];
        const now = new Date();
        
        for (const task of taskList) {
          if (task.completed) continue;
          
          if (task.due_on) {
            const dueDate = new Date(task.due_on);
            const daysDiff = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
            
            if (daysDiff > 0) {
              issues.push({
                source: 'asana',
                externalId: task.gid,
                issueType: 'overdue_task',
                severity: daysDiff > 7 ? 'critical' : daysDiff > 3 ? 'high' : 'medium',
                title: `Overdue Asana Task: ${task.name}`,
                description: `Task "${task.name}" is ${daysDiff} days overdue in Asana`,
                contextJson: {
                  taskId: task.gid,
                  taskName: task.name,
                  dueDate: task.due_on,
                  daysOverdue: daysDiff,
                  notes: task.notes,
                  projects: task.projects
                },
                affectedEntityType: 'asana_task',
                affectedEntityId: task.gid,
                recommendedActions: [
                  { action: 'send_reminder', label: 'Send reminder to complete' },
                  { action: 'extend_deadline', label: 'Extend deadline by 3 days' },
                  { action: 'reassign', label: 'Reassign to available team member' }
                ],
                autoExecutable: true
              });
            }
          }
          
          if (task.modified_at) {
            const modifiedDate = new Date(task.modified_at);
            const staleDays = Math.floor((now.getTime() - modifiedDate.getTime()) / (1000 * 60 * 60 * 24));
            
            if (staleDays > 7 && !task.due_on) {
              issues.push({
                source: 'asana',
                externalId: `stale-${task.gid}`,
                issueType: 'stalled_project',
                severity: staleDays > 14 ? 'high' : 'medium',
                title: `Stalled Asana Task: ${task.name}`,
                description: `Task "${task.name}" has had no activity for ${staleDays} days`,
                contextJson: {
                  taskId: task.gid,
                  taskName: task.name,
                  lastModified: task.modified_at,
                  staleDays
                },
                affectedEntityType: 'asana_task',
                affectedEntityId: task.gid,
                recommendedActions: [
                  { action: 'send_status_check', label: 'Request status update' },
                  { action: 'flag_for_review', label: 'Flag for manager review' }
                ],
                autoExecutable: false
              });
            }
          }
        }
      }
    } catch (error) {
      console.error('Asana crawl error:', error);
    }
    
    return issues;
  }
  
  async crawlGoogleCalendar(integration: any, user: any, organizationId: string): Promise<CrawledIssue[]> {
    const issues: CrawledIssue[] = [];
    
    try {
      const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET
      );
      
      oauth2Client.setCredentials({
        access_token: integration.accessToken,
        refresh_token: integration.refreshToken
      });
      
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
      
      const now = new Date();
      const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      
      const response = await calendar.events.list({
        calendarId: 'primary',
        timeMin: now.toISOString(),
        timeMax: nextWeek.toISOString(),
        singleEvents: true,
        orderBy: 'startTime'
      });
      
      const events = response.data.items || [];
      
      for (let i = 0; i < events.length; i++) {
        const event = events[i];
        const eventStart = new Date(event.start?.dateTime || event.start?.date || '');
        const eventEnd = new Date(event.end?.dateTime || event.end?.date || '');
        
        for (let j = i + 1; j < events.length; j++) {
          const otherEvent = events[j];
          const otherStart = new Date(otherEvent.start?.dateTime || otherEvent.start?.date || '');
          const otherEnd = new Date(otherEvent.end?.dateTime || otherEvent.end?.date || '');
          
          if (eventStart < otherEnd && eventEnd > otherStart) {
            const existingIssue = issues.find(
              issue => issue.externalId === `conflict-${event.id}-${otherEvent.id}` ||
                       issue.externalId === `conflict-${otherEvent.id}-${event.id}`
            );
            
            if (!existingIssue) {
              issues.push({
                source: 'google-calendar',
                externalId: `conflict-${event.id}-${otherEvent.id}`,
                issueType: 'meeting_conflict',
                severity: 'high',
                title: `Calendar Conflict: ${event.summary} vs ${otherEvent.summary}`,
                description: `Meeting conflict detected between "${event.summary}" and "${otherEvent.summary}"`,
                contextJson: {
                  event1: {
                    id: event.id,
                    title: event.summary,
                    start: event.start,
                    end: event.end
                  },
                  event2: {
                    id: otherEvent.id,
                    title: otherEvent.summary,
                    start: otherEvent.start,
                    end: otherEvent.end
                  }
                },
                affectedEntityType: 'calendar_event',
                affectedEntityId: event.id!,
                recommendedActions: [
                  { action: 'reschedule_meeting', label: 'Reschedule one meeting' },
                  { action: 'decline_meeting', label: 'Decline one meeting' }
                ],
                autoExecutable: false
              });
            }
          }
        }
        
        const attendees = event.attendees || [];
        const hasDeclined = attendees.some(a => a.responseStatus === 'declined' && a.self !== true);
        const pendingResponses = attendees.filter(a => a.responseStatus === 'needsAction').length;
        
        if (event.organizer?.self && pendingResponses > attendees.length / 2 && attendees.length > 1) {
          const hoursUntil = (eventStart.getTime() - now.getTime()) / (1000 * 60 * 60);
          if (hoursUntil < 24) {
            issues.push({
              source: 'google-calendar',
              externalId: `pending-${event.id}`,
              issueType: 'meeting_pending_responses',
              severity: hoursUntil < 4 ? 'high' : 'medium',
              title: `Meeting Needs RSVPs: ${event.summary}`,
              description: `${pendingResponses} attendees haven't responded to "${event.summary}" happening in ${Math.round(hoursUntil)} hours`,
              contextJson: {
                eventId: event.id,
                eventTitle: event.summary,
                pendingCount: pendingResponses,
                totalAttendees: attendees.length,
                hoursUntilStart: hoursUntil
              },
              affectedEntityType: 'calendar_event',
              affectedEntityId: event.id!,
              recommendedActions: [
                { action: 'send_rsvp_reminder', label: 'Send RSVP reminder' }
              ],
              autoExecutable: true
            });
          }
        }
      }
    } catch (error) {
      console.error('Google Calendar crawl error:', error);
    }
    
    return issues;
  }
  
  async crawlOutlook(integration: any, user: any, organizationId: string): Promise<CrawledIssue[]> {
    const issues: CrawledIssue[] = [];
    
    try {
      const client = MicrosoftClient.init({
        authProvider: (done) => {
          done(null, integration.accessToken);
        }
      });
      
      const messages = await client
        .api('/me/mailFolders/inbox/messages')
        .filter('isRead eq false and importance eq \'high\'')
        .top(20)
        .select('id,subject,from,receivedDateTime,bodyPreview,importance')
        .get();
      
      for (const msg of messages.value || []) {
        const receivedDate = new Date(msg.receivedDateTime);
        const hoursSince = (Date.now() - receivedDate.getTime()) / (1000 * 60 * 60);
        
        const isUrgent = msg.subject?.toLowerCase().includes('urgent') || 
                        msg.subject?.toLowerCase().includes('asap');
        
        if (hoursSince > 4) {
          issues.push({
            source: 'outlook',
            externalId: msg.id,
            issueType: 'urgent_email',
            severity: isUrgent ? 'high' : 'medium',
            title: `Unread Important Email: ${msg.subject?.substring(0, 50)}`,
            description: `High importance email from ${msg.from?.emailAddress?.name || msg.from?.emailAddress?.address} waiting for ${Math.round(hoursSince)} hours`,
            contextJson: {
              messageId: msg.id,
              subject: msg.subject,
              from: msg.from?.emailAddress,
              receivedAt: msg.receivedDateTime,
              hoursUnread: Math.round(hoursSince),
              preview: msg.bodyPreview
            },
            affectedEntityType: 'email',
            affectedEntityId: msg.id,
            recommendedActions: [
              { action: 'send_reminder', label: 'Remind to respond' },
              { action: 'flag_for_followup', label: 'Flag for follow-up' }
            ],
            autoExecutable: false
          });
        }
      }
      
      const now = new Date();
      const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      
      const events = await client
        .api('/me/calendarView')
        .query({
          startDateTime: now.toISOString(),
          endDateTime: nextWeek.toISOString()
        })
        .select('id,subject,start,end,attendees,organizer,isOrganizer')
        .get();
      
      const eventList = events.value || [];
      
      for (let i = 0; i < eventList.length; i++) {
        const event = eventList[i];
        const eventStart = new Date(event.start?.dateTime + 'Z');
        const eventEnd = new Date(event.end?.dateTime + 'Z');
        
        for (let j = i + 1; j < eventList.length; j++) {
          const otherEvent = eventList[j];
          const otherStart = new Date(otherEvent.start?.dateTime + 'Z');
          const otherEnd = new Date(otherEvent.end?.dateTime + 'Z');
          
          if (eventStart < otherEnd && eventEnd > otherStart) {
            const existingIssue = issues.find(
              issue => issue.externalId === `conflict-${event.id}-${otherEvent.id}` ||
                       issue.externalId === `conflict-${otherEvent.id}-${event.id}`
            );
            
            if (!existingIssue) {
              issues.push({
                source: 'outlook',
                externalId: `outlook-conflict-${event.id}-${otherEvent.id}`,
                issueType: 'meeting_conflict',
                severity: 'high',
                title: `Calendar Conflict: ${event.subject} vs ${otherEvent.subject}`,
                description: `Meeting conflict detected between "${event.subject}" and "${otherEvent.subject}"`,
                contextJson: {
                  event1: { id: event.id, title: event.subject, start: event.start, end: event.end },
                  event2: { id: otherEvent.id, title: otherEvent.subject, start: otherEvent.start, end: otherEvent.end }
                },
                affectedEntityType: 'calendar_event',
                affectedEntityId: event.id,
                recommendedActions: [
                  { action: 'reschedule_meeting', label: 'Reschedule one meeting' },
                  { action: 'decline_meeting', label: 'Decline one meeting' }
                ],
                autoExecutable: false
              });
            }
          }
        }
      }
    } catch (error) {
      console.error('Outlook crawl error:', error);
    }
    
    return issues;
  }
  
  async saveIssuesToDatabase(issues: CrawledIssue[], organizationId: string, ownerUserId: string) {
    const savedIssues: any[] = [];
    
    for (const issue of issues) {
      const existing = await db
        .select()
        .from(ariaUnifiedIssues)
        .where(
          and(
            eq(ariaUnifiedIssues.source, issue.source),
            eq(ariaUnifiedIssues.externalId, issue.externalId),
            eq(ariaUnifiedIssues.organizationId, organizationId),
            eq(ariaUnifiedIssues.ownerUserId, ownerUserId)
          )
        )
        .limit(1);
      
      if (existing.length === 0) {
        const [saved] = await db
          .insert(ariaUnifiedIssues)
          .values({
            organizationId,
            ownerUserId, // Owner is the user who connected the external tool
            source: issue.source,
            externalId: issue.externalId,
            issueType: issue.issueType,
            severity: issue.severity,
            title: issue.title,
            description: issue.description,
            contextJson: issue.contextJson,
            affectedUserId: ownerUserId, // For external tools, the affected user is also the owner
            affectedEntityType: issue.affectedEntityType,
            affectedEntityId: issue.affectedEntityId,
            recommendedActions: issue.recommendedActions,
            autoExecutable: issue.autoExecutable,
            status: 'detected'
          })
          .returning();
        
        savedIssues.push(saved);
      }
    }
    
    return savedIssues;
  }
  
  async crawlForUser(userId: string, organizationId: string) {
    const integrations = await db
      .select()
      .from(userIntegrations)
      .where(
        and(
          eq(userIntegrations.userId, userId),
          eq(userIntegrations.isConnected, true)
        )
      );
    
    const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user[0]) return [];
    
    const allIssues: CrawledIssue[] = [];
    
    for (const integration of integrations) {
      try {
        const issues = await this.crawlIntegration(integration, user[0], organizationId);
        allIssues.push(...issues);
      } catch (error) {
        console.error(`Error crawling ${integration.provider}:`, error);
      }
    }
    
    const savedIssues = await this.saveIssuesToDatabase(allIssues, organizationId, userId);
    
    return savedIssues;
  }
  
  async getUnifiedIssuesForOrg(organizationId: string) {
    const issues = await db
      .select()
      .from(ariaUnifiedIssues)
      .where(
        and(
          eq(ariaUnifiedIssues.organizationId, organizationId),
          or(
            eq(ariaUnifiedIssues.status, 'detected'),
            eq(ariaUnifiedIssues.status, 'acknowledged'),
            eq(ariaUnifiedIssues.status, 'in_progress')
          )
        )
      )
      .orderBy(ariaUnifiedIssues.detectedAt);
    
    return issues;
  }
}

export const ariaExternalCrawler = new AriaExternalCrawler();
