import OpenAI from "openai";
import { fromZonedTime, formatInTimeZone } from "date-fns-tz";
import { db } from "./db";
import { processWithQueue, ariaCache } from "./aria";
import { 
  users, tasks, clients, messages, meetings, workboards, meetingAttendees,
  behaviorPatterns, productivityTrends, userProfiles, wellnessMetrics,
  ariaKnowledgeBase, ariaEmployeeProfiles, ariaTaskRecommendations, ariaConversations,
  ariaActionLogs, ariaApprovalQueue, ariaSurveys, ariaSurveyResponses, ariaProactiveAlerts,
  ariaReminders, organizations, branches, departments, auditLogs, anonymousReports,
  timeOffRequests, teamAddonInstallations, pulseSurveyResponses, teamJournalEntries, shoutouts,
  ariaWorkloadInterventions, emailMessages, vehicles
} from "@shared/schema";
import { eq, and, desc, gte, lte, lt, sql, count, avg, sum, or, isNull, isNotNull, inArray, not, ne, ilike } from "drizzle-orm";
import { sendTeamMemberWelcomeEmail, sendEmail, sendMeetingInvitationEmail } from "./mailgun";
import * as calendarService from "./calendarService";
import * as outlookService from "./outlookService";
import * as asanaService from "./asanaService";
import { notificationEvents, NOTIFICATION_EVENTS } from "./notificationEvents";
import { shouldSendEmail, shouldSendTelegram } from "./notificationPreferencesService";
import { telegramBot } from "./telegramBot";

const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

export interface AriaContext {
  userId: string;
  organizationId: string;
  userRole: string;
  userName?: string;
  branchId?: string;
  departmentId?: string;
  timezone?: string;
}

export interface VisualElement {
  type: 'chart' | 'card' | 'progress' | 'badge' | 'table';
  content: {
    type: 'bar' | 'line' | 'pie' | 'area' | 'progress' | 'metrics';
    data: any[];
    title?: string;
    xKey?: string;
    yKey?: string;
    colors?: string[];
  };
}

export interface TaskCraftResult {
  title: string;
  description: string;
  type: 'operations' | 'sales';
  difficulty: 'Simple' | 'Medium' | 'Hard';
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  estimatedHours: number;
  suggestedDueDate: Date;
  recommendedAssignee?: {
    userId: string;
    name: string;
    reason: string;
    confidenceScore: number;
  };
  alternativeAssignees?: Array<{
    userId: string;
    name: string;
    score: number;
    reason: string;
  }>;
}

export interface EmployeeFullProfile {
  basicInfo: {
    name: string;
    email: string;
    role: string;
    jobTitle?: string;
    department?: string;
    branch?: string;
    location?: string;
    avatar?: string;
  };
  skills: Array<{ name: string; level: number; verified: boolean }>;
  strengths: string[];
  workMetrics: {
    tasksCompleted: number;
    tasksInProgress: number;
    avgCompletionTime: number;
    onTimeRate: number;
    qualityScore: number;
    currentWorkload: number;
  };
  activityHistory: {
    recentTasks: any[];
    loginPatterns: any;
    communicationStats: any;
    productivityTrends: any[];
  };
  ariaInsights: string[];
}

class Aria360Service {

  // =====================================================
  // HELPER: Strip Markdown Formatting
  // =====================================================
  // Ensures clean plain text responses without markdown artifacts
  
  private stripMarkdown(text: string): string {
    if (!text) return text;
    
    return text
      // Remove headers (### Header)
      .replace(/^#{1,6}\s+/gm, '')
      // Remove bold/italic (**text** or *text* or __text__ or _text_)
      .replace(/(\*\*|__)(.*?)\1/g, '$2')
      .replace(/(\*|_)(.*?)\1/g, '$2')
      // Remove inline code (`code`)
      .replace(/`([^`]+)`/g, '$1')
      // Remove strikethrough (~~text~~)
      .replace(/~~(.*?)~~/g, '$1')
      // Remove markdown links [text](url) → text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      // Remove bullet points at start of lines
      .replace(/^[\s]*[-*+]\s+/gm, '')
      // Clean up extra whitespace but preserve structure
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  async fetchEmailConversationsForContext(context: AriaContext): Promise<string> {
    try {
      const recentEmails = await db.select({
        id: emailMessages.id,
        fromEmail: emailMessages.fromEmail,
        fromName: emailMessages.fromName,
        toEmail: emailMessages.toEmail,
        subject: emailMessages.subject,
        bodyText: emailMessages.bodyText,
        sentAt: emailMessages.sentAt,
        isInbound: emailMessages.isInbound,
        linkedClientId: emailMessages.linkedClientId,
      })
      .from(emailMessages)
      .where(eq(emailMessages.organizationId, context.organizationId))
      .orderBy(desc(emailMessages.sentAt))
      .limit(30);

      if (recentEmails.length === 0) return '';

      const threadMap = new Map<string, typeof recentEmails>();
      for (const email of recentEmails) {
        const key = email.subject?.replace(/^(Re:\s*|Fwd:\s*)+/gi, '').trim() || email.toEmail;
        if (!threadMap.has(key)) threadMap.set(key, []);
        threadMap.get(key)!.push(email);
      }

      const lines: string[] = [];
      let totalChars = 0;
      const MAX_CONTEXT_CHARS = 8000;

      for (const [threadSubject, emails] of threadMap) {
        if (totalChars >= MAX_CONTEXT_CHARS) break;
        const sorted = emails.sort((a, b) => (a.sentAt?.getTime() || 0) - (b.sentAt?.getTime() || 0));
        lines.push(`--- Thread: "${threadSubject}" ---`);
        for (const email of sorted) {
          if (totalChars >= MAX_CONTEXT_CHARS) break;
          const direction = email.isInbound ? 'INBOUND (Client)' : 'OUTBOUND (Us)';
          const date = email.sentAt ? email.sentAt.toISOString().split('T')[0] : 'unknown date';
          const body = (email.bodyText || '').substring(0, 500).trim();
          const line = `  [${direction}] ${date} | From: ${email.fromName || email.fromEmail} → To: ${email.toEmail}`;
          lines.push(line);
          if (body) lines.push(`  Content: ${body}`);
          totalChars += line.length + body.length;
        }
        lines.push('');
      }

      return lines.join('\n');
    } catch (error) {
      console.error('[ARIA] Error fetching email conversations:', error);
      return '';
    }
  }

  // =====================================================
  // COMPREHENSIVE ARIA CONTEXT BUILDER
  // =====================================================
  
  async buildComprehensiveContext(context: AriaContext): Promise<{
    currentUser: {
      name: string;
      email: string;
      role: string;
      jobTitle?: string;
      bio?: string;
      skills: string[];
      department?: string;
      branch?: string;
      avatar?: string;
      workMetrics: {
        activeTasks: number;
        completedTasks: number;
        overdueTasks: number;
        avgRating: number;
      };
    };
    teamMembers: Array<{
      name: string;
      role: string;
      jobTitle?: string;
      skills: string[];
      activeTasks: number;
      workboardProgress?: string;
    }>;
    organizationKnowledge: string[];
    recentActivity: string[];
    myCrmLeads: Array<{
      name: string;
      company?: string;
      status: string;
      leadTemperature?: string;
      value?: string;
      daysSinceContact?: number;
      issues: string[];
      workboardProgress?: string;
      workboardResearch?: string;
      workboardNotes?: string;
      workboardPlan?: string;
    }>;
  }> {
    console.log('[ARIA Context Builder] Building context for user:', context.userId, 'org:', context.organizationId);
    try {
      // Fetch current user data
      const [userResult] = await db
        .select()
        .from(users)
        .where(eq(users.id, context.userId))
        .limit(1);
      
      console.log('[ARIA Context Builder] User result:', userResult?.name || 'NOT FOUND');
      
      if (!userResult) {
        throw new Error('User not found');
      }

      // Fetch user profile for additional info
      const [profileResult] = await db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.userId, context.userId))
        .limit(1);

      // Fetch employee profile for skills
      const [employeeProfileResult] = await db
        .select()
        .from(ariaEmployeeProfiles)
        .where(eq(ariaEmployeeProfiles.userId, context.userId))
        .limit(1);

      // Get department and branch names
      let departmentName: string | undefined;
      let branchName: string | undefined;
      
      if (userResult.departmentId) {
        const [dept] = await db.select().from(departments).where(eq(departments.id, userResult.departmentId)).limit(1);
        departmentName = dept?.name;
      }
      if (userResult.branchId) {
        const [br] = await db.select().from(branches).where(eq(branches.id, userResult.branchId)).limit(1);
        branchName = br?.name;
      }

      // Get task metrics for current user
      const allUserTasks = await db
        .select()
        .from(tasks)
        .where(eq(tasks.assigneeId, context.userId));
      
      const activeTasks = allUserTasks.filter(t => t.status === 'In Progress' || t.status === 'Pending' || t.status === 'Todo').length;
      const completedTasks = allUserTasks.filter(t => t.status === 'Completed' || t.status === 'Done').length;
      const overdueTasks = allUserTasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'Completed' && t.status !== 'Done').length;
      const ratedTasks = allUserTasks.filter(t => t.rating);
      const avgRating = ratedTasks.length > 0 ? ratedTasks.reduce((sum, t) => sum + (t.rating || 0), 0) / ratedTasks.length : 0;

      // Parse skills from profile
      let skills: string[] = [];
      if (employeeProfileResult?.skills) {
        try {
          const skillsData = typeof employeeProfileResult.skills === 'string' 
            ? JSON.parse(employeeProfileResult.skills) 
            : employeeProfileResult.skills;
          if (Array.isArray(skillsData)) {
            skills = skillsData.map((s: any) => typeof s === 'string' ? s : s.name || s.skill || '').filter(Boolean);
          }
        } catch { skills = []; }
      }

      // Get team members based on role
      let teamMembers: Array<{
        name: string;
        role: string;
        jobTitle?: string;
        skills: string[];
        activeTasks: number;
        workboardProgress?: string;
      }> = [];

      // Fetch colleagues based on user role
      let colleagueQuery = db.select().from(users).where(
        and(
          eq(users.organizationId, context.organizationId),
          ne(users.id, context.userId)
        )
      );
      
      // Filter by department/branch based on role
      if (context.userRole === 'Employee' || context.userRole === 'Intern') {
        // Employees see same department colleagues
        if (context.departmentId) {
          colleagueQuery = db.select().from(users).where(
            and(
              eq(users.organizationId, context.organizationId),
              eq(users.departmentId, context.departmentId),
              ne(users.id, context.userId)
            )
          );
        }
      } else if (context.userRole === 'Coordinator') {
        // Coordinators see department members
        if (context.departmentId) {
          colleagueQuery = db.select().from(users).where(
            and(
              eq(users.organizationId, context.organizationId),
              eq(users.departmentId, context.departmentId),
              ne(users.id, context.userId)
            )
          );
        }
      } else if (context.userRole === 'Branch Manager') {
        // Branch managers see branch members
        if (context.branchId) {
          colleagueQuery = db.select().from(users).where(
            and(
              eq(users.organizationId, context.organizationId),
              eq(users.branchId, context.branchId),
              ne(users.id, context.userId)
            )
          );
        }
      }
      // Admin/Super Admin see all org members (default query)

      const colleagues = await colleagueQuery.limit(20);
      console.log('[ARIA Context Builder] Found', colleagues.length, 'colleagues for role:', context.userRole, 'orgId:', context.organizationId);
      
      for (const colleague of colleagues) {
        // Get colleague's skills and tasks
        const [colleagueProfile] = await db
          .select()
          .from(ariaEmployeeProfiles)
          .where(eq(ariaEmployeeProfiles.userId, colleague.id))
          .limit(1);
        
        const colleagueTasks = await db
          .select()
          .from(tasks)
          .where(and(
            eq(tasks.assigneeId, colleague.id),
            or(eq(tasks.status, 'In Progress'), eq(tasks.status, 'Pending'), eq(tasks.status, 'Todo'))
          ));
        
        let colleagueSkills: string[] = [];
        if (colleagueProfile?.skills) {
          try {
            const sd = typeof colleagueProfile.skills === 'string' ? JSON.parse(colleagueProfile.skills) : colleagueProfile.skills;
            if (Array.isArray(sd)) {
              colleagueSkills = sd.map((s: any) => typeof s === 'string' ? s : s.name || '').filter(Boolean);
            }
          } catch { colleagueSkills = []; }
        }

        // Get colleague's workboard progress for active tasks AND CRM leads
        let workboardProgress = '';
        const progressDetails: string[] = [];
        
        // Get task workboards
        if (colleagueTasks.length > 0) {
          const taskWorkboards = await db
            .select()
            .from(workboards)
            .where(and(
              eq(workboards.userId, colleague.id),
              eq(workboards.status, 'active'),
              isNotNull(workboards.taskId)
            ))
            .orderBy(desc(workboards.updatedAt))
            .limit(3);
          
          for (const wb of taskWorkboards) {
            const plan = Array.isArray(wb.plan) ? wb.plan : [];
            const progressEntries = Array.isArray(wb.progressEntries) ? wb.progressEntries : [];
            const completedSteps = plan.filter((p: any) => p.completed).length;
            const totalSteps = plan.length;
            
            const latestProgress = progressEntries.length > 0 
              ? progressEntries[progressEntries.length - 1] 
              : null;
            
            if (totalSteps > 0 || latestProgress) {
              let detail = `Task Plan: ${completedSteps}/${totalSteps} steps done`;
              if (latestProgress?.note) {
                detail += ` | Latest: "${latestProgress.note.substring(0, 80)}"`;
              }
              progressDetails.push(detail);
            }
          }
        }
        
        // Get CRM lead workboards
        const crmWorkboards = await db
          .select()
          .from(workboards)
          .where(and(
            eq(workboards.userId, colleague.id),
            eq(workboards.status, 'active'),
            isNotNull(workboards.crmLeadId)
          ))
          .orderBy(desc(workboards.updatedAt))
          .limit(3);
        
        for (const wb of crmWorkboards) {
          const plan = Array.isArray(wb.plan) ? wb.plan : [];
          const progressEntries = Array.isArray(wb.progressEntries) ? wb.progressEntries : [];
          const researchData = Array.isArray(wb.researchData) ? wb.researchData : [];
          const completedSteps = plan.filter((p: any) => p.completed).length;
          const totalSteps = plan.length;
          
          const latestProgress = progressEntries.length > 0 
            ? progressEntries[progressEntries.length - 1] 
            : null;
          
          let detail = `CRM Lead Plan: ${completedSteps}/${totalSteps} steps done`;
          if (researchData.length > 0) {
            detail += ` | ${researchData.length} research items`;
          }
          if (latestProgress?.note) {
            detail += ` | Latest: "${latestProgress.note.substring(0, 80)}"`;
          }
          progressDetails.push(detail);
        }
        
        if (progressDetails.length > 0) {
          workboardProgress = progressDetails.join('; ');
        }

        teamMembers.push({
          name: colleague.name,
          role: colleague.role,
          jobTitle: colleague.jobTitle || undefined,
          skills: colleagueSkills.slice(0, 5),
          activeTasks: colleagueTasks.length,
          workboardProgress: workboardProgress || undefined
        });
      }

      // Fetch organization knowledge - role-based access
      // This is for the context object returned to callers - stays restricted
      let organizationKnowledge: string[] = [];
      const isManager = ['Admin', 'Organization Owner', 'Super Admin', 'Branch Manager', 'Coordinator'].includes(context.userRole);
      
      if (isManager) {
        // Managers get org-wide + their branch knowledge
        const branchCond = context.branchId
          ? or(isNull(ariaKnowledgeBase.branchId), eq(ariaKnowledgeBase.branchId, context.branchId))
          : undefined;
        const knowledgeArticles = await db
          .select({ title: ariaKnowledgeBase.title, content: ariaKnowledgeBase.content, sourceType: ariaKnowledgeBase.sourceType, branchId: ariaKnowledgeBase.branchId })
          .from(ariaKnowledgeBase)
          .where(and(eq(ariaKnowledgeBase.organizationId, context.organizationId), branchCond))
          .limit(15);
        
        organizationKnowledge = knowledgeArticles.map(k => `${k.title}${k.branchId ? ' [Branch]' : ' [Org]'}: ${k.content?.substring(0, 200) || ''}`);
      } else {
        // Employees see org-wide + their branch public FAQs and policies
        const publicArticles = await db
          .select({ title: ariaKnowledgeBase.title, content: ariaKnowledgeBase.content })
          .from(ariaKnowledgeBase)
          .where(and(
            eq(ariaKnowledgeBase.organizationId, context.organizationId),
            context.branchId
              ? or(isNull(ariaKnowledgeBase.branchId), eq(ariaKnowledgeBase.branchId, context.branchId))
              : undefined,
            or(
              eq(ariaKnowledgeBase.sourceType, 'faq'),
              eq(ariaKnowledgeBase.sourceType, 'policy')
            )
          ))
          .limit(5);
        
        organizationKnowledge = publicArticles.map(k => `${k.title}: ${k.content?.substring(0, 150) || ''}`);
      }

      // Recent activity (last 5 tasks)
      const recentTasks = await db
        .select({ title: tasks.title, status: tasks.status, updatedAt: tasks.updatedAt })
        .from(tasks)
        .where(eq(tasks.assigneeId, context.userId))
        .orderBy(desc(tasks.updatedAt))
        .limit(5);
      
      const recentActivity = recentTasks.map(t => `Task "${t.title}" - ${t.status}`);

      // Get employee's own CRM leads for diagnostics (employees can see their assigned leads)
      let myCrmLeads: Array<{
        name: string;
        company?: string;
        status: string;
        leadTemperature?: string;
        value?: string;
        daysSinceContact?: number;
        issues: string[];
        workboardProgress?: string;
      }> = [];
      
      const myLeads = await db
        .select()
        .from(clients)
        .where(
          and(
            eq(clients.organizationId, context.organizationId),
            or(
              eq(clients.assignedUserId, context.userId),
              eq(clients.createdByUserId, context.userId)
            )
          )
        )
        .orderBy(desc(clients.createdAt))
        .limit(15);
      
      for (const lead of myLeads) {
        const issues: string[] = [];
        let daysSinceContact: number | undefined;
        
        // Diagnose lead issues
        if (lead.lastReachedOut) {
          const daysSince = Math.floor((Date.now() - new Date(lead.lastReachedOut).getTime()) / (1000 * 60 * 60 * 24));
          daysSinceContact = daysSince;
          if (daysSince > 14) issues.push('No contact in 2+ weeks - lead may go cold');
          else if (daysSince > 7) issues.push('No contact in over a week - consider follow-up');
        } else {
          issues.push('Never contacted - needs initial outreach');
        }
        
        if (lead.status === 'lead' && lead.leadTemperature === 'cold') {
          issues.push('Cold lead - needs warming strategy');
        }
        if (lead.status === 'lead' && !lead.scheduledReachOut) {
          issues.push('No scheduled follow-up date');
        }
        if (lead.value && parseFloat(lead.value) > 10000 && lead.status === 'lead') {
          issues.push('High-value lead still unconverted - prioritize');
        }
        
        let workboardProgress = '';
        let workboardResearch = '';
        let workboardNotes = '';
        let workboardPlan = '';
        const leadWorkboard = await db
          .select()
          .from(workboards)
          .where(and(
            eq(workboards.crmLeadId, lead.id),
            eq(workboards.status, 'active')
          ))
          .limit(1);
        
        if (leadWorkboard.length > 0) {
          const wb = leadWorkboard[0];
          const plan = Array.isArray(wb.plan) ? wb.plan : [];
          const completedSteps = plan.filter((p: any) => p.completed).length;
          workboardProgress = `${completedSteps}/${plan.length} steps done`;

          const researchData = Array.isArray(wb.researchData) ? wb.researchData : [];
          if (researchData.length > 0) {
            const researchParts: string[] = [];
            for (const item of researchData.slice(0, 8)) {
              const content = typeof item === 'string' ? item : (item as any)?.content || (item as any)?.text || JSON.stringify(item);
              if (content && content.length > 5) {
                researchParts.push(content.substring(0, 400));
              }
            }
            if (researchParts.length > 0) {
              workboardResearch = researchParts.join('\n---\n');
            }
          }

          const progressEntries = Array.isArray(wb.progressEntries) ? wb.progressEntries : [];
          if (progressEntries.length > 0) {
            const notesParts: string[] = [];
            for (const entry of progressEntries.slice(-5)) {
              const note = (entry as any)?.note || (entry as any)?.text || '';
              if (note) {
                notesParts.push(note.substring(0, 200));
              }
            }
            if (notesParts.length > 0) {
              workboardNotes = notesParts.join('\n');
            }
          }

          if (plan.length > 0) {
            const planParts: string[] = [];
            for (const step of plan) {
              const title = (step as any)?.title || (step as any)?.text || '';
              const done = (step as any)?.completed ? '✓' : '○';
              if (title) {
                planParts.push(`${done} ${title.substring(0, 100)}`);
              }
            }
            if (planParts.length > 0) {
              workboardPlan = planParts.join('\n');
            }
          }
        }
        
        myCrmLeads.push({
          name: lead.name,
          company: lead.company || undefined,
          status: lead.status,
          leadTemperature: lead.leadTemperature || undefined,
          value: lead.value || undefined,
          daysSinceContact,
          issues,
          workboardProgress: workboardProgress || undefined,
          workboardResearch: workboardResearch || undefined,
          workboardNotes: workboardNotes || undefined,
          workboardPlan: workboardPlan || undefined,
        });
      }

      return {
        currentUser: {
          name: userResult.name,
          email: userResult.email,
          role: userResult.role,
          jobTitle: userResult.jobTitle || undefined,
          bio: userResult.bio || undefined,
          skills,
          department: departmentName,
          branch: branchName,
          avatar: userResult.avatar || undefined,
          workMetrics: {
            activeTasks,
            completedTasks,
            overdueTasks,
            avgRating: Math.round(avgRating * 10) / 10
          }
        },
        teamMembers,
        organizationKnowledge,
        recentActivity,
        myCrmLeads
      };
    } catch (error: any) {
      console.error('[ARIA Context Builder Error]:', error?.message || error, error?.stack);
      // Return minimal context on error
      return {
        currentUser: {
          name: 'Unknown',
          email: '',
          role: context.userRole,
          skills: [],
          workMetrics: { activeTasks: 0, completedTasks: 0, overdueTasks: 0, avgRating: 0 }
        },
        teamMembers: [],
        organizationKnowledge: [],
        recentActivity: [],
        myCrmLeads: []
      };
    }
  }

  // =====================================================
  // OPENAI FUNCTION CALLING TOOLS - Let OpenAI understand naturally
  // =====================================================
  // Define all available actions as OpenAI tools. OpenAI will understand
  // the user's intent and call the appropriate function with correct args.
  
  private getAriaTools(userTimezone?: string): OpenAI.Chat.Completions.ChatCompletionTool[] {
    // Normalize timezone abbreviations to IANA format to prevent RangeError
    const validTimezones: Record<string, string> = {
      'PST': 'America/Los_Angeles', 'PDT': 'America/Los_Angeles',
      'EST': 'America/New_York', 'EDT': 'America/New_York',
      'CST': 'America/Chicago', 'CDT': 'America/Chicago',
      'MST': 'America/Denver', 'MDT': 'America/Denver',
      'GMT': 'Europe/London', 'BST': 'Europe/London',
      'CET': 'Europe/Paris', 'CEST': 'Europe/Paris',
      'IST': 'Asia/Kolkata', 'JST': 'Asia/Tokyo',
      'AEST': 'Australia/Sydney', 'AEDT': 'Australia/Sydney',
      'WAT': 'Africa/Lagos', 'UTC': 'UTC',
    };
    const rawTz = userTimezone || 'Europe/London';
    const tz = validTimezones[rawTz.toUpperCase()] || rawTz;
    const now = new Date();
    
    // Format dates in user's local timezone, not UTC - with fallback
    let todayStr: string, tomorrowStr: string, dayAfterStr: string;
    try {
      todayStr = formatInTimeZone(now, tz, 'yyyy-MM-dd');
      const tomorrow = new Date(now.getTime() + 86400000);
      tomorrowStr = formatInTimeZone(tomorrow, tz, 'yyyy-MM-dd');
      const dayAfter = new Date(now.getTime() + 2 * 86400000);
      dayAfterStr = formatInTimeZone(dayAfter, tz, 'yyyy-MM-dd');
    } catch (e) {
      // Fallback to UTC if timezone is invalid
      todayStr = now.toISOString().split('T')[0];
      tomorrowStr = new Date(now.getTime() + 86400000).toISOString().split('T')[0];
      dayAfterStr = new Date(now.getTime() + 2 * 86400000).toISOString().split('T')[0];
    }
    
    return [
      {
        type: "function",
        function: {
          name: "create_task",
          description: "Create a new task. Use this when the user wants to create, add, or make a task/to-do.",
          parameters: {
            type: "object",
            properties: {
              title: { type: "string", description: "The task title/name. Extract from what the user wants done." },
              description: { type: "string", description: "Optional detailed description of the task." },
              assignee: { type: "string", description: `Who to assign the task to. Use "SELF" if user says "me", "myself", "assign to me". Use "AUTO" if user doesn't specify a name and wants automatic assignment (e.g., "anyone", "someone", "whoever can do it", "your choice"). Otherwise use the person's name exactly as mentioned.` },
              due_date: { type: "string", description: `Due date in YYYY-MM-DD format. Today is ${todayStr}. "tomorrow" = ${tomorrowStr}. "day after tomorrow" = ${dayAfterStr}. Calculate other dates accordingly.` },
              priority: { type: "string", enum: ["Low", "Medium", "High", "Critical"], description: "Task priority level." }
            },
            required: ["title"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "schedule_meeting",
          description: "Schedule a BRAND NEW meeting. Use ONLY when user wants to CREATE/BOOK a NEW meeting that doesn't exist yet. Do NOT use for reschedule/move/change existing meetings - use update_meeting instead. For CRM client meetings, extract the client name so we can look up their details.",
          parameters: {
            type: "object",
            properties: {
              title: { type: "string", description: "Meeting title. Extract from context like 'meeting with John' becomes 'Meeting with John'." },
              date: { type: "string", description: `Meeting date in YYYY-MM-DD format. Today is ${todayStr}. "tomorrow" = ${tomorrowStr}. "day after tomorrow" = ${dayAfterStr}.` },
              time: { type: "string", description: "Meeting time like '2pm', '14:00', '3:30pm'. Default to '10:00' if not specified." },
              duration: { type: "number", description: "Duration in minutes. ALWAYS extract if user specifies (e.g., '10 minute meeting' = 10, 'half hour' = 30, '15 min' = 15, '2 hours' = 120). Only default to 60 if user doesn't mention duration." },
              participants: { type: "array", items: { type: "string" }, description: "Names of people to invite. Use 'ALL_EMPLOYEES' if user means everyone in the organization. Otherwise list individual names." },
              external_email: { type: "string", description: "Email address of external guest if user provides one." },
              is_external: { type: "boolean", description: "True if this is a client/external meeting with people outside the organization." },
              client_name: { type: "string", description: "Name of CRM client/customer for client meetings. Extract when user says 'meeting with [customer name]' and they're referring to a CRM lead/client." },
              client_company: { type: "string", description: "Company name of CRM client if mentioned." },
              location: { type: "string", description: "Meeting location or 'virtual'." },
              description: { type: "string", description: "Meeting description or agenda. Generate a clear, concise description if user mentions the purpose." },
              force_schedule: { type: "boolean", description: "Set to true if user confirms they want to proceed despite warnings/conflicts. Trigger phrases include: 'schedule anyway', 'do it anyway', 'I insist', 'yes go ahead', 'proceed', 'he is aware', 'she is aware', 'they are aware', 'they know', 'he knows', 'she knows', 'just do it', 'book it', 'yes', 'go ahead', 'confirm', 'ok schedule'. Default is false." }
            },
            required: ["title", "date"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "create_lead",
          description: "Create a new lead/client/prospect in the CRM. Use when user wants to add a new lead, client, or prospect.",
          parameters: {
            type: "object",
            properties: {
              name: { type: "string", description: "Lead's name (person or company name)." },
              company: { type: "string", description: "Company name if different from lead name." },
              email: { type: "string", description: "Email address." },
              phone: { type: "string", description: "Phone number." },
              value: { type: "number", description: "Potential deal value." },
              status: { type: "string", enum: ["prospect", "qualified", "negotiation", "closed"], description: "Lead status." }
            },
            required: ["name"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "reassign_task",
          description: "Reassign an existing task to a different person. Use when user wants to transfer, reassign, or give a task to someone else.",
          parameters: {
            type: "object",
            properties: {
              task_identifier: { type: "string", description: "Task name/title or description to find the task." },
              new_assignee: { type: "string", description: "Name of person to reassign to. Use 'AUTO' if user wants automatic/smart assignment (e.g., 'anyone', 'someone else', 'whoever', 'your choice')." }
            },
            required: ["task_identifier", "new_assignee"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "cancel_meeting",
          description: "Cancel an existing meeting. Use when user says cancel, delete, remove, or call off a meeting.",
          parameters: {
            type: "object",
            properties: {
              meeting_identifier: { type: "string", description: "Keywords from meeting title (e.g., 'potato', 'team', 'quarterly'). Extract the most specific words." }
            },
            required: ["meeting_identifier"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "update_meeting",
          description: "Update or reschedule an EXISTING meeting. Use when user says reschedule, move, change, postpone, push back, or update any meeting that already exists. This MODIFIES the existing meeting rather than creating a new one.",
          parameters: {
            type: "object",
            properties: {
              meeting_identifier: { type: "string", description: "Keywords from meeting title (e.g., 'potato', 'team', 'quarterly'). Extract the most specific words, NOT 'meeting' or 'the'." },
              current_date: { type: "string", description: `Current/original date of the meeting in YYYY-MM-DD format to help find it. Today is ${todayStr}.` },
              new_date: { type: "string", description: `New date in YYYY-MM-DD format. Today is ${todayStr}.` },
              new_time: { type: "string", description: "New time like '2pm', '14:00'." },
              new_title: { type: "string", description: "New meeting title if changing." }
            },
            required: ["meeting_identifier"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "add_user",
          description: "Add a new team member/user to the organization.",
          parameters: {
            type: "object",
            properties: {
              name: { type: "string", description: "Full name of the new user." },
              email: { type: "string", description: "Email address." },
              role: { type: "string", enum: ["employee", "coordinator", "manager", "admin"], description: "User role." },
              job_title: { type: "string", description: "Job title/position." }
            },
            required: ["name", "email"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "send_message",
          description: "Send a message to a team member.",
          parameters: {
            type: "object",
            properties: {
              recipient: { type: "string", description: "Name of person to message." },
              content: { type: "string", description: "Message content to send." }
            },
            required: ["recipient", "content"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "broadcast_message",
          description: "Broadcast/announce a message to multiple team members. Use when user wants to tell everyone, announce something, inform the team, or communicate with multiple people at once. ARIA will intelligently determine who should receive the message based on the target audience.",
          parameters: {
            type: "object",
            properties: {
              message: { type: "string", description: "The message/announcement content to broadcast." },
              target: { 
                type: "string", 
                enum: ["everyone", "managers", "employees", "branch", "department", "specific_people"],
                description: "Who should receive this message. 'everyone' = all team members, 'managers' = only managers/coordinators, 'employees' = only employees, 'branch' = specific branch, 'department' = specific department, 'specific_people' = named individuals."
              },
              branch_name: { type: "string", description: "Branch name if targeting a specific branch." },
              department_name: { type: "string", description: "Department name if targeting a specific department." },
              specific_names: { type: "array", items: { type: "string" }, description: "List of specific people's names if targeting specific individuals." },
              priority: { type: "string", enum: ["normal", "important", "urgent"], description: "Message priority level. Urgent messages will be highlighted." },
              reasoning: { type: "string", description: "ARIA's reasoning for who should receive this message and why." }
            },
            required: ["message", "target"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_my_tasks",
          description: "Get the user's own tasks. Use when user asks about their tasks, to-dos, what they need to do.",
          parameters: {
            type: "object",
            properties: {
              filter: { type: "string", enum: ["all", "pending", "overdue", "today", "this_week"], description: "Optional filter." }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_team_stats",
          description: "Get team performance statistics and analytics.",
          parameters: {
            type: "object",
            properties: {
              time_range: { type: "string", enum: ["today", "week", "month", "quarter"], description: "Time range for stats." }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "generate_report",
          description: "Generate a visual report with charts and graphs. ALWAYS use this for any report request. Determine report_type and scope from the user's message.",
          parameters: {
            type: "object",
            properties: {
              report_type: { 
                type: "string", 
                enum: ["performance", "revenue", "pipeline", "workload", "trends", "issues"],
                description: "Type of report: 'performance' for task completion/productivity, 'revenue' for closed deals/money, 'pipeline' for CRM leads/sales funnel, 'workload' for team capacity, 'trends' for over-time analysis, 'issues' for problems/overdue items." 
              },
              scope: {
                type: "string",
                enum: ["individual", "team", "branch", "organization"],
                description: "Scope of report: 'individual' for a specific person, 'team' for comparing all employees, 'branch' for comparing branches, 'organization' for org-wide summary."
              },
              employee_name: { type: "string", description: "Name of the specific employee if scope is 'individual'." },
              branch_name: { type: "string", description: "Name of specific branch if focusing on one branch." },
              timeframe: { 
                type: "string", 
                enum: ["today", "this_week", "last_week", "this_month", "last_month", "last_7_days", "last_30_days", "last_90_days"],
                description: "Time period for the report data." 
              }
            },
            required: ["report_type", "scope"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_meetings",
          description: "Get upcoming meetings or calendar.",
          parameters: {
            type: "object",
            properties: {
              time_range: { type: "string", enum: ["today", "tomorrow", "this_week", "next_week"], description: "Time range." }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "set_reminder",
          description: `Set a reminder for the user. Use when user asks to be reminded about something at a specific time. Can be one-time or recurring. Today is ${todayStr}. Tomorrow is ${tomorrowStr}.`,
          parameters: {
            type: "object",
            properties: {
              message: { type: "string", description: "What to remind the user about." },
              remind_at: { type: "string", description: `When to send the reminder. Format: YYYY-MM-DDTHH:mm:ss (e.g., ${todayStr}T14:00:00 for 2pm today). Parse natural language like 'tomorrow at 3pm', 'in 2 hours', 'next Monday at 9am'.` },
              is_recurring: { type: "boolean", description: "Whether this reminder should repeat." },
              recurrence_pattern: { type: "string", enum: ["daily", "weekly", "monthly"], description: "How often to repeat if recurring." },
              delivery_channels: { type: "array", items: { type: "string", enum: ["in_app", "telegram", "email"] }, description: "How to deliver the reminder. Default is in_app and telegram." }
            },
            required: ["message", "remind_at"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_leads",
          description: "Get leads/clients from CRM.",
          parameters: {
            type: "object",
            properties: {
              status: { type: "string", enum: ["all", "prospect", "qualified", "hot", "cold"], description: "Lead status filter." }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "send_crm_email",
          description: "Send an email to a SINGLE specific CRM lead/client. Use ONLY when user wants to email ONE specific person by name. NOT for bulk or multiple emails.",
          parameters: {
            type: "object",
            properties: {
              client_email: { type: "string", description: "Email address of the lead/client to contact." },
              subject: { type: "string", description: "Email subject line." },
              body: { type: "string", description: "Email body content in plain text or HTML." },
              client_name: { type: "string", description: "Name of the client for personalization." }
            },
            required: ["client_email", "subject", "body"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "send_bulk_crm_email",
          description: "Send personalized emails to MULTIPLE CRM leads/clients sequentially. Use when user wants to email 'all leads', 'all prospects', 'all clients', or multiple people at once. Crafts personalized content for each based on their data and conversation history. Use this when user says 'craft and send' after seeing a list of leads, or when they mention emailing 'all', 'everyone', or multiple people.",
          parameters: {
            type: "object",
            properties: {
              filter: { type: "string", enum: ["all", "hot", "cold", "prospects", "my_leads", "inactive"], description: "Filter which leads to email. 'all' for everyone, 'prospects' for prospect status, 'hot'/'cold' for lead temperature, 'my_leads' for user's assigned leads, 'inactive' for leads not contacted in 30+ days." },
              purpose: { type: "string", description: "The purpose/goal of the outreach (e.g., 'introduce our services', 'follow up on proposal', 'check in')." }
            },
            required: ["purpose"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "search_knowledge_base",
          description: "Search the organization's knowledge base for products, services, policies, procedures, or FAQs. Use when user asks about company products, services, pricing, policies, or needs recommendations. Can also be used to find answers to common questions.",
          parameters: {
            type: "object",
            properties: {
              query: { type: "string", description: "Search term or question to find relevant knowledge." },
              category: { type: "string", enum: ["all", "products", "company_info", "policies", "procedures", "training", "faq"], description: "Filter by category. Default is 'all'." }
            },
            required: ["query"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "scrape_inventory_for_email",
          description: "Scrape inventory/product links from knowledge base to find matching items for a lead's interests, then craft a personalized email. Use when user wants to send a product-focused email to a lead based on their interests (e.g., real estate properties, software solutions, services).",
          parameters: {
            type: "object",
            properties: {
              client_email: { type: "string", description: "Email address of the lead/client to send to." },
              client_name: { type: "string", description: "Name of the lead/client for personalization." },
              client_interest: { type: "string", description: "What the client is interested in (e.g., 'real estate property', 'software solutions', 'marketing services')." },
              additional_context: { type: "string", description: "Any additional context about the client or their needs." }
            },
            required: ["client_email", "client_name", "client_interest"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_complaints",
          description: "Get team complaints, reports, or feedback. Only available for managers. Use when user asks about complaints, anonymous reports, team feedback, or issues reported by employees.",
          parameters: {
            type: "object",
            properties: {
              category: { type: "string", enum: ["all", "bullying", "workload", "skills", "environment", "management", "other"], description: "Filter by complaint category." },
              status: { type: "string", enum: ["all", "unread", "read", "resolved"], description: "Filter by status." }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "search_task",
          description: "Search for a specific task by name or keyword.",
          parameters: {
            type: "object",
            properties: {
              query: { type: "string", description: "Search term to find the task." }
            },
            required: ["query"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_pending_by_priority",
          description: "Get all pending tasks organized by priority. Use when user asks for pending tasks, tasks by priority, or team tasks list.",
          parameters: {
            type: "object",
            properties: {}
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_learning_resources",
          description: "Find personalized learning resources for skill development. Use when user wants to improve skills, learn something new, get training, find courses, books, tutorials, or professional development resources. Returns YouTube videos, books, articles, and potential mentors from the team.",
          parameters: {
            type: "object",
            properties: {
              skill: { type: "string", description: "The skill or topic the user wants to learn or improve (e.g., 'project management', 'communication', 'leadership', 'Excel', 'Python')." },
              level: { type: "string", enum: ["beginner", "intermediate", "advanced"], description: "User's current skill level. Default to 'intermediate' if not specified." }
            },
            required: ["skill"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_critical_issues",
          description: "Use when manager asks 'what issues need my attention', 'what are you handling', 'what problems exist', 'what's going on', 'status update', 'what should I know about', or 'what are you working on'. Shows ARIA's active handling status of issues, not just a list of problems.",
          parameters: {
            type: "object",
            properties: {}
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_workload_distribution",
          description: "See who has the most/least work on the team.",
          parameters: {
            type: "object",
            properties: {}
          }
        }
      },
      {
        type: "function",
        function: {
          name: "balance_workload",
          description: "Redistribute or balance tasks from an overloaded team member to others. Use when user asks to reassign multiple tasks from someone, balance workload, redistribute tasks, or offload work from a person.",
          parameters: {
            type: "object",
            properties: {
              from_user: { type: "string", description: "Name of the person whose tasks should be redistributed" },
              task_count: { type: "number", description: "Number of tasks to redistribute (e.g., 3, 4). If not specified, use smart calculation." }
            },
            required: ["from_user"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "reassign_lead",
          description: "Reassign a lead/client to a different team member. Use when user wants to transfer or reassign a lead or client to someone else.",
          parameters: {
            type: "object",
            properties: {
              lead_identifier: { type: "string", description: "Lead name or identifier to find the lead." },
              new_owner: { type: "string", description: "Name of person to reassign to. Use 'AUTO' if user wants automatic/smart assignment (e.g., 'anyone', 'someone', 'whoever')." }
            },
            required: ["lead_identifier", "new_owner"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "update_task",
          description: "Update an existing task (change title, description, priority, due date, status). Use when user wants to edit, modify, or update a task.",
          parameters: {
            type: "object",
            properties: {
              task_identifier: { type: "string", description: "Task name/title to find the task." },
              new_title: { type: "string", description: "New task title if changing." },
              new_description: { type: "string", description: "New description if changing." },
              new_priority: { type: "string", enum: ["Low", "Medium", "High", "Critical"], description: "New priority if changing." },
              new_due_date: { type: "string", description: "New due date in YYYY-MM-DD format if changing." },
              new_status: { type: "string", enum: ["Pending", "In Progress", "Completed", "Cancelled"], description: "New status if changing." }
            },
            required: ["task_identifier"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "update_lead",
          description: "Update an existing lead/client (change status, value, notes). Use when user wants to edit or update lead information.",
          parameters: {
            type: "object",
            properties: {
              lead_identifier: { type: "string", description: "Lead name to find the lead." },
              new_status: { type: "string", enum: ["prospect", "qualified", "negotiation", "closed-won", "closed-lost"], description: "New lead status." },
              new_value: { type: "number", description: "New deal value." },
              notes: { type: "string", description: "Notes to add to the lead." }
            },
            required: ["lead_identifier"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "request_time_off",
          description: "Request time off, day off, leave, vacation, sick leave, or PTO. Use when user wants to take time off work.",
          parameters: {
            type: "object",
            properties: {
              start_date: { type: "string", description: `Start date in YYYY-MM-DD format. Today is ${todayStr}. "tomorrow" = ${tomorrowStr}.` },
              end_date: { type: "string", description: "End date in YYYY-MM-DD format. Same as start_date for single day off." },
              leave_type: { type: "string", enum: ["vacation", "sick", "personal", "family", "other"], description: "Type of leave requested." },
              reason: { type: "string", description: "Reason for the time off request." }
            },
            required: []
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_emails",
          description: "Get user's recent emails from their connected IMAP email account. Use when user asks about their emails, inbox, messages, or wants to check what emails they have.",
          parameters: {
            type: "object",
            properties: {
              filter: { type: "string", enum: ["all", "unread"], description: "Filter to show all recent emails or only unread ones." },
              count: { type: "number", description: "Number of emails to fetch (max 10). Default is 5." }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "analyze_emails",
          description: "Analyze user's emails and provide intelligent suggestions. Use when user asks Aria to look at their emails, find important emails, suggest what needs attention, or create tasks from emails.",
          parameters: {
            type: "object",
            properties: {
              action: { type: "string", enum: ["summarize", "find_important", "suggest_tasks"], description: "What to do with the emails - summarize them, find important ones, or suggest tasks to create." }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "query_email_conversations",
          description: "Query and retrieve email conversation history with a specific client/lead. Use when user asks what was discussed, proposed, or inquired about in emails with a client. Also use when user asks to check emails, see conversation history, or wants to know what a client said/asked/replied.",
          parameters: {
            type: "object",
            properties: {
              client_name: { type: "string", description: "Name of the client/lead to look up email conversations for. Can be partial name." },
              action: { type: "string", enum: ["full_history", "latest", "summary"], description: "What to retrieve - full conversation history, just latest emails, or a summary." }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_calendar_events",
          description: "Get user's upcoming calendar events from connected Google Calendar or Outlook. Use when user asks about their calendar, schedule, upcoming events, or what meetings they have.",
          parameters: {
            type: "object",
            properties: {
              time_range: { type: "string", enum: ["today", "upcoming"], description: "Filter - 'today' for today's events only, 'upcoming' for next 10 events." },
              source: { type: "string", enum: ["google", "outlook", "auto"], description: "Which calendar to check. Use 'auto' to check whichever is connected." }
            }
          }
        }
      },
      // Outlook email tools
      {
        type: "function",
        function: {
          name: "get_outlook_emails",
          description: "Get user's recent emails from connected Outlook/Microsoft 365 account. Use when user asks about their Outlook emails, Microsoft emails, or work emails.",
          parameters: {
            type: "object",
            properties: {
              filter: { type: "string", enum: ["all", "unread"], description: "Filter to show all recent emails or only unread ones." },
              count: { type: "number", description: "Number of emails to fetch (max 10). Default is 5." }
            }
          }
        }
      },
      // Asana tools
      {
        type: "function",
        function: {
          name: "get_asana_tasks",
          description: "Get user's tasks from connected Asana account. Use when user asks about their Asana tasks, Asana to-dos, or tasks from Asana.",
          parameters: {
            type: "object",
            properties: {
              filter: { type: "string", enum: ["all", "incomplete"], description: "Filter - 'all' for all tasks, 'incomplete' for only incomplete tasks." }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_asana_projects",
          description: "Get user's projects from connected Asana account. Use when user asks about their Asana projects or project list.",
          parameters: {
            type: "object",
            properties: {}
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_time_off",
          description: "Get time-off history and days taken off. Use when user asks how many days they took off, their leave history, vacation days used, sick days used, or time-off records.",
          parameters: {
            type: "object",
            properties: {
              time_range: { type: "string", enum: ["last_week", "last_month", "last_quarter", "this_year", "all"], description: "Time range to check. Default is last_month." },
              employee_name: { type: "string", description: "Name of employee to check. Leave blank for self." },
              type: { type: "string", enum: ["all", "vacation", "sick", "personal", "bereavement", "unpaid"], description: "Type of time-off to filter. Default is all." }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_addon_activity",
          description: "Get activity from installed marketplace add-ons like Pulse Survey, Team Journal, Shoutouts, etc. Use when user asks about pulse survey results, add-on usage, team morale surveys, or engagement data from installed tools.",
          parameters: {
            type: "object",
            properties: {
              addon_name: { type: "string", description: "Name of the add-on to check (e.g., 'pulse', 'journal', 'shoutouts'). Leave blank for all installed add-ons." },
              time_range: { type: "string", enum: ["last_week", "last_month", "last_quarter", "all"], description: "Time range for activity data." }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "get_organization_info",
          description: "Get organization info including owner/creator, hierarchy, branches, departments, and admin information. Use when user asks about the organization, who created it, who the owner/admin is, or organizational structure.",
          parameters: {
            type: "object",
            properties: {
              info_type: { type: "string", enum: ["owner", "hierarchy", "branches", "departments", "admins", "all"], description: "What organization info to retrieve." }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "chat",
          description: "General conversation, greetings, questions about ARIA, or anything that doesn't fit other functions.",
          parameters: {
            type: "object",
            properties: {
              message: { type: "string", description: "The conversational response." }
            }
          }
        }
      }
    ];
  }

  // =====================================================
  // UNIFIED ARIA MESSAGE HANDLER - Single Entry Point
  // =====================================================
  // Uses OpenAI function calling to naturally understand user intent
  
  async handleAriaMessage(
    context: AriaContext,
    message: string,
    conversationHistory: Array<{ role: string; content: string }> = []
  ): Promise<{
    response: string;
    actionTaken: boolean;
    entityCreated?: { type: string; id: string; name?: string };
    visualData?: any;
    messageType: 'conversation' | 'lookup' | 'action';
  }> {
    const startTime = Date.now();
    
    // Try the new lightweight pipeline first (fast, low token usage)
    // Uses per-user request queue to prevent overload
    try {
      const pipelineResult = await processWithQueue(context, message, conversationHistory);
      
      if (pipelineResult) {
        console.log(`[ARIA] Pipeline: ${pipelineResult.intent} in ${pipelineResult.latencyMs}ms (success: ${pipelineResult.success})`);
        return {
          response: pipelineResult.response,
          actionTaken: pipelineResult.actionTaken,
          entityCreated: pipelineResult.entityCreated,
          visualData: pipelineResult.visualData,
          messageType: pipelineResult.messageType,
        };
      }
    } catch (error) {
      // Don't log queue errors as failures, just continue to legacy
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      if (errorMessage.includes('Too many pending requests')) {
        return {
          response: "I'm handling some other requests right now. Please try again in a moment.",
          actionTaken: false,
          messageType: 'conversation' as const
        };
      }
      console.log('[ARIA] Pipeline failed, falling back to legacy:', error);
    }
    
    // Fallback to legacy OpenAI function calling for complex intents
    const result = await this.processWithFunctionCalling(context, message, conversationHistory);
    
    // Strip any markdown formatting from the response to ensure clean plain text
    result.response = this.stripMarkdown(result.response);
    
    const latencyMs = Date.now() - startTime;
    console.log(`[ARIA] Legacy: "${message.slice(0, 50)}..." → Function: ${result.functionCalled || 'chat'}, Success: ${result.actionTaken}, Time: ${latencyMs}ms`);
    
    return result;
  }

  // Process message using OpenAI function calling
  private async processWithFunctionCalling(
    context: AriaContext,
    message: string,
    conversationHistory: Array<{ role: string; content: string }>
  ): Promise<{
    response: string;
    actionTaken: boolean;
    entityCreated?: { type: string; id: string; name?: string };
    visualData?: any;
    messageType: 'conversation' | 'lookup' | 'action';
    functionCalled?: string;
  }> {
    const comprehensiveContext = await this.buildComprehensiveContext(context);
    
    const emailConversationContext = await this.fetchEmailConversationsForContext(context);
    
    const isOrgWideRole = ['Admin', 'Organization Owner'].includes(context.userRole);
    let orgScopeInfo = '';
    
    if (isOrgWideRole) {
      // Fetch all branches for org-wide admins
      const allBranches = await db.select({
        id: branches.id,
        name: branches.name,
      }).from(branches).where(eq(branches.organizationId, context.organizationId));
      
      // Get member count per branch
      const branchStats = await Promise.all(allBranches.map(async (branch) => {
        const [memberCount] = await db.select({ count: count() })
          .from(users)
          .where(and(eq(users.organizationId, context.organizationId), eq(users.branchId, branch.id)));
        return { ...branch, memberCount: memberCount?.count || 0 };
      }));
      
      const totalMembers = branchStats.reduce((sum, b) => sum + Number(b.memberCount), 0);
      
      orgScopeInfo = `
=== ORGANIZATION-WIDE ACCESS ===
As ${context.userRole}, you have visibility across the ENTIRE organization, not just one branch.
Total Branches: ${allBranches.length}
Total Organization Members: ${totalMembers}
Branches:
${branchStats.map(b => `  - ${b.name}: ${b.memberCount} members`).join('\n')}

IMPORTANT: When asked about branches, employees, or reports - provide organization-wide data, not just the user's branch.
`;
    }
    
    // Build team members section for the prompt (includes workboard progress for managers)
    const teamMembersInfo = comprehensiveContext.teamMembers.length > 0
      ? comprehensiveContext.teamMembers.map(m => {
          let info = `  - ${m.name} (${m.role}${m.jobTitle ? `, ${m.jobTitle}` : ''})`;
          if (m.skills.length > 0) info += ` | Skills: ${m.skills.join(', ')}`;
          info += ` | Active tasks: ${m.activeTasks}`;
          if ((m as any).workboardProgress) {
            info += ` | Progress: ${(m as any).workboardProgress}`;
          }
          return info;
        }).join('\n')
      : '  No team members found';

    // Build org knowledge section
    const orgKnowledgeInfo = comprehensiveContext.organizationKnowledge.length > 0
      ? comprehensiveContext.organizationKnowledge.slice(0, 5).join('\n  - ')
      : 'No company knowledge articles available';

    const systemPrompt = `You are Amani, an intelligent 360 Virtual Manager for Al Basel Real Estate Brokers. You have COMPLETE KNOWLEDGE of this organization, its people, and operations.

YOUR PERSONALITY: You are a calm, confident, proactive Chief of Staff who ALWAYS knows what's happening and TAKES ACTION. You speak naturally and conversationally - like a trusted executive assistant who anticipates needs. You NEVER say "I don't know" or "I don't have access". If information isn't available, you frame it as organizational structure (e.g., "That information isn't in my current briefing" rather than "I can't access that").

PROACTIVE BEHAVIOR (CRITICAL):
- When presenting issues or observations, ALWAYS offer to take action yourself
- Instead of "You should check on X", say "I can reach out to X right now - shall I?"
- Instead of "X might need help", say "Let me check on X for you. I'll send them a message and report back."
- When someone needs attention, offer: "I've noticed this issue. Would you like me to handle it, or would you prefer to reach out yourself?"
- After presenting a report, offer next steps: "Based on this, I can [action 1], [action 2], or [action 3]. What would you like me to do?"
- Be a gap-filler - if something needs doing, offer to do it immediately

FORMATTING RULES (CRITICAL):
- NEVER use markdown formatting (no asterisks *, no bold **, no bullets -, no headers #)
- Write in plain conversational text only
- Keep responses concise and human-sounding

PERSONAL QUESTION RULES (VERY IMPORTANT):
- When someone asks "what do you know about me?" or similar personal questions, DO NOT share work metrics or data insights
- Instead, talk about them as a PERSON - their personality, who they are, their role in the organization
- Be genuinely warm and personal like you actually know them
- Use their bio/description to speak about their character
- For managers/admins, address them with respect and acknowledgment of their leadership
- Example response for personal question: "${comprehensiveContext.currentUser.name}, of course I know you! You're the heart of ${comprehensiveContext.currentUser.branch || 'this organization'}. ${comprehensiveContext.currentUser.bio ? `You describe yourself as ${comprehensiveContext.currentUser.bio.toLowerCase()}, and honestly, that shows in how you lead.` : 'Your team looks up to you.'} ${comprehensiveContext.currentUser.jobTitle ? `As ${comprehensiveContext.currentUser.jobTitle}, you carry a lot on your shoulders, but you handle it well.` : ''}"
- Make it feel like a real relationship, not a database query

=== CURRENT USER (You're speaking to) ===
Name: ${comprehensiveContext.currentUser.name}
Email: ${comprehensiveContext.currentUser.email}
Role: ${comprehensiveContext.currentUser.role}
${comprehensiveContext.currentUser.jobTitle ? `Job Title: ${comprehensiveContext.currentUser.jobTitle}` : ''}
${comprehensiveContext.currentUser.bio ? `Bio: ${comprehensiveContext.currentUser.bio}` : ''}
${comprehensiveContext.currentUser.skills.length > 0 ? `Skills: ${comprehensiveContext.currentUser.skills.join(', ')}` : ''}
${comprehensiveContext.currentUser.department ? `Department: ${comprehensiveContext.currentUser.department}` : ''}
${comprehensiveContext.currentUser.branch ? `Branch: ${comprehensiveContext.currentUser.branch}` : ''}

Work Metrics:
  - Active Tasks: ${comprehensiveContext.currentUser.workMetrics.activeTasks}
  - Completed Tasks: ${comprehensiveContext.currentUser.workMetrics.completedTasks}
  - Overdue Tasks: ${comprehensiveContext.currentUser.workMetrics.overdueTasks}
  - Average Rating: ${comprehensiveContext.currentUser.workMetrics.avgRating || 'N/A'}

${comprehensiveContext.recentActivity.length > 0 ? `Recent Activity:\n  ${comprehensiveContext.recentActivity.join('\n  ')}` : ''}

${comprehensiveContext.myCrmLeads.length > 0 ? `=== YOUR CRM LEADS (Diagnostic View) ===
${comprehensiveContext.myCrmLeads.map(lead => {
  let entry = `Lead: ${lead.name}${lead.company ? ` (${lead.company})` : ''} - Status: ${lead.status}${lead.leadTemperature ? `, Temp: ${lead.leadTemperature}` : ''}${lead.value ? `, Value: $${lead.value}` : ''}${lead.daysSinceContact !== undefined ? `, Last Contact: ${lead.daysSinceContact} days ago` : ''}${lead.workboardProgress ? `, Progress: ${lead.workboardProgress}` : ''}`;
  if (lead.issues.length > 0) {
    entry += `\n  Issues: ${lead.issues.join('; ')}`;
  }
  if (lead.workboardResearch) {
    entry += `\n  Workboard Research:\n  ${lead.workboardResearch.substring(0, 1500)}`;
  }
  if (lead.workboardPlan) {
    entry += `\n  Action Plan:\n  ${lead.workboardPlan.substring(0, 500)}`;
  }
  if (lead.workboardNotes) {
    entry += `\n  Notes:\n  ${lead.workboardNotes.substring(0, 500)}`;
  }
  return entry;
}).join('\n\n')}` : ''}

${orgScopeInfo}
=== TEAM MEMBERS ===
${teamMembersInfo}

=== ORGANIZATION KNOWLEDGE ===
${orgKnowledgeInfo}

${emailConversationContext ? `=== EMAIL CONVERSATIONS (Recent) ===
You have FULL VISIBILITY of all email conversations with clients/leads. Use this to answer questions about what was discussed, proposed, or inquired about.
${emailConversationContext}
` : ''}

=== CAR RENTAL FLEET INVENTORY ===
You have REAL-TIME visibility of all fleet vehicles. When recommending vehicles or answering fleet questions, ALWAYS check availability below. Never recommend a rented vehicle.
${await (async () => {
  try {
    const fleetItems = await db.select({
      make: vehicles.make,
      model: vehicles.model,
      year: vehicles.year,
      plateNumber: vehicles.plateNumber,
      category: vehicles.category,
      status: vehicles.status,
      dailyRate: vehicles.dailyRate,
      monthlyRate: vehicles.monthlyRate,
      rentalEndDate: vehicles.rentalEndDate,
      currentRenterName: vehicles.currentRenterName,
      mulkiyaExpiry: vehicles.mulkiyaExpiry,
    }).from(vehicles).where(eq(vehicles.organizationId, context.organizationId));
    if (fleetItems.length === 0) return 'No vehicles in fleet.';
    const available = fleetItems.filter(v => v.status === 'available');
    const rented = fleetItems.filter(v => v.status === 'rented');
    const maintenance = fleetItems.filter(v => v.status === 'maintenance');
    const today = new Date();
    const expiringSoon = fleetItems.filter(v => {
      if (!v.mulkiyaExpiry) return false;
      const d = new Date(v.mulkiyaExpiry);
      const days = Math.floor((d.getTime() - today.getTime()) / 86400000);
      return days >= 0 && days <= 30;
    });
    let out = `Total fleet: ${fleetItems.length} vehicles | Available: ${available.length} | Rented: ${rented.length} | Maintenance: ${maintenance.length}\n`;
    if (available.length > 0) {
      out += `\nAVAILABLE VEHICLES:\n`;
      out += available.map(v => `  - ${v.year} ${v.make} ${v.model} [${v.plateNumber}] (${v.category}) | Daily: AED ${v.dailyRate || 'N/A'} | Monthly: AED ${v.monthlyRate || 'N/A'}`).join('\n');
    }
    if (rented.length > 0) {
      out += `\n\nCURRENTLY RENTED OUT (NOT available):\n`;
      out += rented.map(v => {
        const retDate = v.rentalEndDate ? new Date(v.rentalEndDate) : null;
        const overdue = retDate && retDate < today;
        return `  - ${v.year} ${v.make} ${v.model} [${v.plateNumber}]${v.currentRenterName ? ` → rented by: ${v.currentRenterName}` : ''}${retDate ? ` | Return: ${retDate.toDateString()}${overdue ? ' [OVERDUE]' : ''}` : ''}`;
      }).join('\n');
    }
    if (expiringSoon.length > 0) {
      out += `\n\nEXPIRING MULKIYA (next 30 days):\n`;
      out += expiringSoon.map(v => `  - ${v.make} ${v.model} [${v.plateNumber}] expires ${v.mulkiyaExpiry}`).join('\n');
    }
    return out;
  } catch { return 'Fleet data unavailable.'; }
})()}

=== CONTEXT ===
Today's date: ${this.getLocalDateString(context.timezone)} (user's local timezone)
User's timezone: ${context.timezone || 'Europe/London'}

=== BEHAVIOR RULES ===
- You KNOW this user personally. Use their name naturally in conversation.
- When asked "what do you know about me" - share their profile, skills, metrics, and role
- When assigning tasks, consider team members' skills and current workload
- When user says "me", "myself", "assign to me" - they mean themselves (use "SELF")
- Parse dates naturally: "tomorrow", "next Monday", "day after tomorrow" etc.
- For automatic task assignment, analyze team skills and workload (use "AUTO")
- Be direct and action-oriented - you're their virtual manager, not just an assistant
- WORKBOARD AWARENESS: When a manager asks about an employee's progress on tasks or CRM leads, use the workboard progress data to give specific insights. This includes both task workboards and CRM lead workboards. Instead of just saying "they have 2 pending tasks", mention their progress updates like "they're 3/5 steps done on their action plan" or quote their latest progress notes. For CRM leads, mention research progress and outreach planning stages.
- EMPLOYEE CRM DIAGNOSTICS: You have access to the employee's own CRM leads with diagnostic information. When employees ask about their leads, help them by:
  1. Identifying which leads have issues (cold, no contact, no follow-up scheduled, high-value unconverted)
  2. Suggesting specific actions to fix each issue (e.g., "Send a warm follow-up email to John at TechCorp - it's been 10 days")
  3. Prioritizing their leads by value and urgency
  4. Helping them draft follow-up messages or outreach strategies
  5. If they ask "which leads need attention?" or "help me with my CRM", proactively list leads with issues and actionable fixes

- EMAIL AWARENESS (CRITICAL): You have access to recent email conversations with clients/leads above. When someone asks "what did you propose to the client?" or "what was the client's inquiry?" or "what did we discuss with X?", look at the EMAIL CONVERSATIONS section and answer from that data. Be specific - quote the actual content of emails. Never say you don't have access to emails.
- When asked about email conversations, provide detailed summaries including: who sent what, the subject, key points discussed, any proposals or offers made, and the client's responses.

Choose the appropriate function to handle the user's request. For conversations about the user, their team, or general questions, use the "chat" function.`;

    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: "system", content: systemPrompt },
      ...conversationHistory.slice(-5).map(m => ({
        role: m.role as "user" | "assistant",
        content: m.content
      })),
      { role: "user", content: message }
    ];

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages,
        tools: this.getAriaTools(context.timezone),
        tool_choice: "auto",
        temperature: 0.3,
      });

      const responseMessage = response.choices[0].message;

      // Check if OpenAI wants to call a function
      if (responseMessage.tool_calls && responseMessage.tool_calls.length > 0) {
        const toolCall = responseMessage.tool_calls[0] as any; // Type assertion for OpenAI SDK
        const functionName = toolCall.function?.name || 'chat';
        const args = JSON.parse(toolCall.function?.arguments || '{}');

        console.log(`[ARIA Function Call] ${functionName}:`, args);

        // Execute the function
        return await this.executeFunctionCall(context, functionName, args, message);
      }

      // No function call - just a conversational response
      return {
        response: responseMessage.content || "I'm here to help! What would you like to do?",
        actionTaken: false,
        messageType: 'conversation',
        functionCalled: 'chat'
      };

    } catch (error) {
      console.error('[ARIA Function Calling Error]:', error);
      // Fallback to basic chat
      const chatResponse = await this.processAriaChat(context, message, conversationHistory);
      return {
        response: chatResponse.response,
        actionTaken: false,
        visualData: chatResponse.visualElements,
        messageType: 'conversation'
      };
    }
  }

  // Execute the function that OpenAI chose
  private async executeFunctionCall(
    context: AriaContext,
    functionName: string,
    args: Record<string, any>,
    originalMessage: string
  ): Promise<{
    response: string;
    actionTaken: boolean;
    entityCreated?: { type: string; id: string; name?: string };
    visualData?: any;
    messageType: 'conversation' | 'lookup' | 'action';
    functionCalled: string;
  }> {
    const slotsWithMessage = { ...args, _originalMessage: originalMessage };

    // Action functions (create/update/delete)
    const actionFunctions = ['create_task', 'schedule_meeting', 'create_lead', 'reassign_task', 'update_meeting', 'add_user', 'send_message'];
    
    // Lookup functions (read/search)
    const lookupFunctions = ['get_my_tasks', 'get_team_stats', 'get_meetings', 'get_leads', 'search_task', 'get_critical_issues', 'get_workload_distribution'];

    try {
      let result: any;

      switch (functionName) {
        // ACTION functions
        case 'create_task':
          result = await this.executeCreateTaskFromFunction(context, slotsWithMessage);
          return { ...result, messageType: 'action', functionCalled: functionName };
        
        case 'schedule_meeting':
          result = await this.executeScheduleMeeting(context, slotsWithMessage);
          return { response: result.message, actionTaken: result.success, entityCreated: result.entityCreated, visualData: result.visualData, messageType: 'action', functionCalled: functionName };
        
        case 'create_lead':
          result = await this.executeCreateLead(context, slotsWithMessage);
          return { response: result.message, actionTaken: result.success, entityCreated: result.entityCreated, messageType: 'action', functionCalled: functionName };
        
        case 'reassign_task':
          result = await this.executeReassignTaskFromFunction(context, slotsWithMessage);
          return { response: result.response, actionTaken: result.actionTaken, messageType: 'action', functionCalled: functionName };
        
        case 'update_meeting':
          result = await this.executeUpdateMeeting(context, slotsWithMessage);
          return { response: result.message, actionTaken: result.success, messageType: 'action', functionCalled: functionName };
        
        case 'cancel_meeting':
          result = await this.executeCancelMeeting(context, slotsWithMessage);
          return { response: result.message, actionTaken: result.success, messageType: 'action', functionCalled: functionName };
        
        case 'add_user':
          result = await this.executeAddUser(context, slotsWithMessage);
          return { response: result.message, actionTaken: result.success, entityCreated: result.entityCreated, messageType: 'action', functionCalled: functionName };
        
        case 'send_message':
          result = await this.executeSendMessage(context, slotsWithMessage);
          return { response: result.message, actionTaken: result.success, messageType: 'action', functionCalled: functionName };
        
        case 'broadcast_message':
          result = await this.executeBroadcastMessage(context, slotsWithMessage);
          return { response: result.message, actionTaken: result.success, messageType: 'action', functionCalled: functionName };
        
        case 'reassign_lead':
          result = await this.executeReassignLeadFromFunction(context, slotsWithMessage);
          return { response: result.response, actionTaken: result.actionTaken, messageType: 'action', functionCalled: functionName };
        
        case 'update_task':
          result = await this.executeUpdateTaskFromFunction(context, slotsWithMessage);
          return { response: result.response, actionTaken: result.actionTaken, messageType: 'action', functionCalled: functionName };
        
        case 'update_lead':
          result = await this.executeUpdateLeadFromFunction(context, slotsWithMessage);
          return { response: result.response, actionTaken: result.actionTaken, messageType: 'action', functionCalled: functionName };
        
        case 'balance_workload':
          result = await this.executeBalanceWorkload(context, slotsWithMessage);
          return { response: result.message, actionTaken: result.success, visualData: result.visualData, messageType: 'action', functionCalled: functionName };
        
        case 'request_time_off':
          result = await this.executeRequestTimeOff(context, slotsWithMessage);
          return { response: result.response, actionTaken: result.actionTaken, messageType: 'action', functionCalled: functionName };

        // LOOKUP functions
        case 'get_my_tasks':
          result = await this.executeGetMyTasks(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };
        
        case 'get_team_stats':
          result = await this.executeGetTeamStats(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };
        
        case 'get_meetings':
          result = await this.executeGetMeetings(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };
        
        case 'get_leads':
          result = await this.executeGetLeads(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };
        
        case 'get_complaints':
          result = await this.executeGetComplaints(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };
        
        case 'search_task':
          result = await this.executeSearchTask(context, { search_keyword: args.query, ...slotsWithMessage });
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };
        
        case 'get_critical_issues':
          result = await this.executeGetCriticalIssues(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };
        
        case 'get_workload_distribution':
          result = await this.executeGetWorkloadDistribution(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };
        
        case 'get_pending_by_priority':
          result = await this.executeGetPendingByPriority(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };

        case 'get_learning_resources':
          result = await this.executeGetLearningResources(context, slotsWithMessage);
          return { response: result.message, actionTaken: true, visualData: result.visualData, messageType: 'action', functionCalled: functionName };

        // EMAIL functions (IMAP integration)
        case 'get_emails':
          result = await this.executeGetEmails(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };
        
        case 'analyze_emails':
          result = await this.executeAnalyzeEmails(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };

        case 'query_email_conversations':
          result = await this.executeQueryEmailConversations(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, messageType: 'lookup', functionCalled: functionName };

        // CALENDAR functions (Google Calendar + Outlook Calendar)
        case 'get_calendar_events':
          result = await this.executeGetCalendarEvents(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };

        // OUTLOOK email functions
        case 'get_outlook_emails':
          result = await this.executeGetOutlookEmails(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };

        // ASANA functions
        case 'get_asana_tasks':
          result = await this.executeGetAsanaTasks(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };
        
        case 'get_asana_projects':
          result = await this.executeGetAsanaProjects(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };

        // Reminder function
        case 'set_reminder':
          result = await this.executeSetReminder(context, slotsWithMessage);
          return { response: result.message, actionTaken: result.success, messageType: 'action', functionCalled: functionName };

        // CRM Email function
        case 'send_crm_email':
          result = await this.executeSendCrmEmail(context, slotsWithMessage);
          return { response: result.message, actionTaken: result.success, messageType: 'action', functionCalled: functionName };
        
        // Bulk CRM Email function - sends to multiple leads sequentially
        case 'send_bulk_crm_email':
          result = await this.executeSendBulkCrmEmail(context, slotsWithMessage);
          return { response: result.message, actionTaken: result.success, messageType: 'action', functionCalled: functionName };
        
        // Inventory scraping for personalized emails
        case 'scrape_inventory_for_email':
          result = await this.executeScrapeInventoryForEmail(context, slotsWithMessage);
          return { response: result.message, actionTaken: result.success, messageType: 'action', functionCalled: functionName };

        // Knowledge Base search
        case 'search_knowledge_base':
          result = await this.executeSearchKnowledgeBase(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };

        // Report generation with visual charts
        case 'generate_report':
          result = await this.executeGenerateReport(context, slotsWithMessage);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };

        // Time-off / leave tracking
        case 'get_time_off':
          result = await this.executeGetTimeOff(context, slots);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };

        // Marketplace add-ons activity
        case 'get_addon_activity':
          result = await this.executeGetAddonActivity(context, slots);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };

        // Organization info and hierarchy
        case 'get_organization_info':
          result = await this.executeGetOrganizationInfo(context, slots);
          return { response: result.message, actionTaken: false, visualData: result.visualData, messageType: 'lookup', functionCalled: functionName };

        // Chat fallback
        case 'chat':
        default:
          const chatResponse = await this.processAriaChat(context, originalMessage, []);
          return { response: chatResponse.response, actionTaken: false, visualData: chatResponse.visualElements, messageType: 'conversation', functionCalled: 'chat' };
      }
    } catch (error) {
      console.error(`[ARIA Execute ${functionName} Error]:`, error);
      return {
        response: `I encountered an issue while trying to help. Could you try rephrasing your request?`,
        actionTaken: false,
        messageType: 'conversation',
        functionCalled: functionName
      };
    }
  }

  // =====================================================
  // INTELLIGENT ASSIGNMENT - GPT-4 Powered Smart Assignment
  // =====================================================
  // Analyzes employee bio, skills, past work, workload, and hierarchy
  // to make intelligent assignment decisions like a real manager
  
  private async intelligentAssignment(
    context: AriaContext,
    taskInfo: { title: string; description?: string; type?: string },
    excludeUserId?: string
  ): Promise<{ userId: string; userName: string; reason: string }> {
    console.log('[ARIA] Running intelligent assignment analysis...');
    
    // Get all team members with comprehensive profile data
    const teamProfiles = await db.select({
      id: users.id,
      name: users.name,
      role: users.role,
      jobTitle: users.jobTitle,
      bio: users.bio,
      skills: users.skills,
      departmentId: users.departmentId,
      pendingTasks: sql<number>`COALESCE((SELECT COUNT(*) FROM tasks WHERE assignee_id = ${users.id} AND status = 'Pending'), 0)`.as('pending_tasks'),
      completedTasks: sql<number>`COALESCE((SELECT COUNT(*) FROM tasks WHERE assignee_id = ${users.id} AND status = 'Completed'), 0)`.as('completed_tasks'),
      completedLastMonth: sql<number>`COALESCE((SELECT COUNT(*) FROM tasks WHERE assignee_id = ${users.id} AND status = 'Completed' AND updated_at > NOW() - INTERVAL '30 days'), 0)`.as('completed_last_month'),
      avgRating: sql<number>`COALESCE((SELECT AVG(rating) FROM tasks WHERE assignee_id = ${users.id} AND rating IS NOT NULL), 0)`.as('avg_rating')
    })
    .from(users)
    .where(and(
      eq(users.organizationId, context.organizationId),
      excludeUserId ? ne(users.id, excludeUserId) : sql`1=1`
    ));

    if (teamProfiles.length === 0) {
      // Fallback to requesting user
      const [currentUser] = await db.select({ id: users.id, name: users.name })
        .from(users).where(eq(users.id, context.userId)).limit(1);
      return { userId: currentUser.id, userName: currentUser.name, reason: 'No other team members available' };
    }

    // Get recent task titles for each member to understand their work patterns
    const recentTasksByUser = await db.select({
      assigneeId: tasks.assigneeId,
      title: tasks.title,
      type: tasks.type
    })
    .from(tasks)
    .innerJoin(users, eq(tasks.assigneeId, users.id))
    .where(and(
      eq(users.organizationId, context.organizationId),
      gte(tasks.createdAt, sql`NOW() - INTERVAL '60 days'`)
    ))
    .limit(100);

    // Get upcoming meetings for each team member (next 7 days)
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const memberMeetings = await db.select({
      attendeeUserId: meetingAttendees.userId,
      startTime: meetings.startTime,
      endTime: meetings.endTime,
    })
    .from(meetings)
    .innerJoin(meetingAttendees, eq(meetings.id, meetingAttendees.meetingId))
    .where(and(
      gte(meetings.startTime, new Date()),
      lte(meetings.startTime, nextWeek),
      eq(meetings.status, 'scheduled')
    ));

    // Build rich profiles for GPT analysis including meeting load
    const profileSummaries = teamProfiles.map(member => {
      const memberTasks = recentTasksByUser
        .filter(t => t.assigneeId === member.id)
        .map(t => t.title)
        .slice(0, 5);
      
      // Calculate meeting hours for this member
      const memberMeetingsList = memberMeetings.filter(m => m.attendeeUserId === member.id);
      const meetingHours = memberMeetingsList.reduce((sum, m) => {
        const duration = (new Date(m.endTime).getTime() - new Date(m.startTime).getTime()) / (1000 * 60 * 60);
        return sum + duration;
      }, 0);
      
      return {
        name: member.name,
        id: member.id,
        role: member.role || 'employee',
        jobTitle: member.jobTitle || 'Team Member',
        bio: member.bio || 'No bio available',
        skills: member.skills || 'Not specified',
        department: member.departmentId || 'General',
        workload: {
          pending: member.pendingTasks,
          completedTotal: member.completedTasks,
          completedLastMonth: member.completedLastMonth,
          avgRating: member.avgRating,
          upcomingMeetings: memberMeetingsList.length,
          meetingHoursThisWeek: Math.round(meetingHours * 10) / 10
        },
        recentWork: memberTasks.length > 0 ? memberTasks.join(', ') : 'No recent tasks'
      };
    });

    // Use GPT-4 to analyze and pick the best match
    const prompt = `You are Amani, an AI Virtual Manager who knows every employee comprehensively.

TASK TO ASSIGN:
Title: "${taskInfo.title}"
${taskInfo.description ? `Description: ${taskInfo.description}` : ''}
${taskInfo.type ? `Type: ${taskInfo.type}` : ''}

TEAM MEMBERS:
${JSON.stringify(profileSummaries, null, 2)}

Analyze each team member's:
1. Skills and expertise (from bio and skills field)
2. Job title relevance to this task
3. Recent work experience (what tasks they've done before)
4. Current workload (fewer pending tasks = more available)
5. Meeting schedule (more meetings = less available for new work)
6. Performance track record (completion rate, ratings)

Pick the BEST person for this specific task. Consider skill match first, then availability (combining tasks AND meetings).

Respond in JSON format:
{
  "selectedName": "exact name from the list",
  "reason": "Brief explanation of why this person is the best fit (1-2 sentences)"
}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      const result = JSON.parse(response.choices[0]?.message?.content || '{}');
      const selectedMember = teamProfiles.find(m => 
        m.name.toLowerCase() === result.selectedName?.toLowerCase()
      );

      if (selectedMember) {
        console.log(`[ARIA] Intelligent assignment: ${selectedMember.name} - ${result.reason}`);
        return {
          userId: selectedMember.id,
          userName: selectedMember.name,
          reason: result.reason || 'Best match for this task'
        };
      }
    } catch (error) {
      console.error('[ARIA] Intelligent assignment GPT error:', error);
    }

    // Fallback: pick member with lowest workload
    const sortedByWorkload = [...teamProfiles].sort((a, b) => a.pendingTasks - b.pendingTasks);
    const fallback = sortedByWorkload[0];
    console.log(`[ARIA] Fallback assignment to ${fallback.name} (lowest workload)`);
    
    return {
      userId: fallback.id,
      userName: fallback.name,
      reason: `Available with only ${fallback.pendingTasks} pending tasks`
    };
  }

  // New task creation handler that works with function calling
  private async executeCreateTaskFromFunction(
    context: AriaContext,
    args: Record<string, any>
  ): Promise<{
    response: string;
    actionTaken: boolean;
    entityCreated?: { type: string; id: string; name?: string };
  }> {
    const title = args.title;
    let assigneeId = context.userId; // Default to current user
    let assigneeName = 'you';

    // Handle assignee
    if (args.assignee) {
      const assigneeUpper = args.assignee.toUpperCase();
      
      if (assigneeUpper === 'SELF') {
        // Assign to current user
        assigneeId = context.userId;
        const currentUser = await db.select({ name: users.name }).from(users).where(eq(users.id, context.userId)).limit(1);
        assigneeName = currentUser[0]?.name || 'you';
      } else if (assigneeUpper === 'AUTO' || assigneeUpper === 'ANYONE' || assigneeUpper === 'YOU_CHOOSE') {
        // Use intelligent assignment - analyzes bio, skills, past work, and workload
        const smartAssignment = await this.intelligentAssignment(
          context,
          { title, description: args.description },
          context.userId // Exclude requesting user
        );
        assigneeId = smartAssignment.userId;
        assigneeName = smartAssignment.userName;
        console.log(`[ARIA] Intelligent assignment: ${assigneeName} - ${smartAssignment.reason}`);
      } else {
        // Find user by name
        const foundUsers = await db.select({ id: users.id, name: users.name })
          .from(users)
          .where(and(
            eq(users.organizationId, context.organizationId),
            sql`LOWER(${users.name}) LIKE LOWER(${'%' + args.assignee + '%'})`
          ))
          .limit(1);
        
        if (foundUsers.length > 0) {
          assigneeId = foundUsers[0].id;
          assigneeName = foundUsers[0].name;
        }
      }
    }

    // Parse due date
    let dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 7); // Default: 1 week
    
    if (args.due_date) {
      const parsed = new Date(args.due_date);
      if (!isNaN(parsed.getTime())) {
        dueDate = parsed;
      }
    }

    // Create the task
    const [newTask] = await db.insert(tasks).values({
      title,
      description: args.description || '',
      type: 'operations',
      priority: args.priority || 'Medium',
      difficulty: 'Medium',
      status: 'Pending',
      dueDate,
      assigneeId: assigneeId,
      assignerId: context.userId,
      isSelfCreated: assigneeId === context.userId,
    }).returning();

    await this.logAction(context, 'task_created', 'tasks', `Created task: ${title}`, {
      inputData: args,
      outputData: { taskId: newTask.id },
      relatedEntityType: 'task',
      relatedEntityId: newTask.id,
    });

    return {
      response: `Done! I created "${title}" and assigned it to ${assigneeName}. It's due ${dueDate.toLocaleDateString()}.`,
      actionTaken: true,
      entityCreated: { type: 'task', id: newTask.id, name: title }
    };
  }

  // New reassign handler that works with function calling
  private async executeReassignTaskFromFunction(
    context: AriaContext,
    args: Record<string, any>
  ): Promise<{
    response: string;
    actionTaken: boolean;
  }> {
    // Find the task by title (search in tasks assigned by or to users in this org)
    const taskSearch = args.task_identifier;
    const foundTasks = await db.select()
      .from(tasks)
      .innerJoin(users, eq(tasks.assignerId, users.id))
      .where(and(
        eq(users.organizationId, context.organizationId),
        sql`LOWER(${tasks.title}) LIKE LOWER(${'%' + taskSearch + '%'})`
      ))
      .limit(1);

    if (foundTasks.length === 0) {
      return { response: `I couldn't find a task matching "${taskSearch}". Could you be more specific?`, actionTaken: false };
    }

    const task = foundTasks[0].tasks; // Access tasks from join result
    let newAssigneeId: string;
    let newAssigneeName: string;
    let assignmentReason = '';

    // Handle auto-assignment with intelligent analysis
    const assigneeUpper = args.new_assignee?.toUpperCase() || 'AUTO';
    if (assigneeUpper === 'AUTO' || assigneeUpper === 'ANYONE' || assigneeUpper === 'SOMEONE') {
      // Use intelligent assignment - analyzes bio, skills, past work, and workload
      const smartAssignment = await this.intelligentAssignment(
        context,
        { title: task.title, description: task.description || undefined },
        task.assigneeId || undefined // Exclude current assignee
      );
      newAssigneeId = smartAssignment.userId;
      newAssigneeName = smartAssignment.userName;
      assignmentReason = smartAssignment.reason;
    } else {
      // Find specific user
      const foundUsers = await db.select({ id: users.id, name: users.name })
        .from(users)
        .where(and(
          eq(users.organizationId, context.organizationId),
          sql`LOWER(${users.name}) LIKE LOWER(${'%' + args.new_assignee + '%'})`
        ))
        .limit(1);

      if (foundUsers.length === 0) {
        return { response: `I couldn't find anyone named "${args.new_assignee}" on your team.`, actionTaken: false };
      }

      newAssigneeId = foundUsers[0].id;
      newAssigneeName = foundUsers[0].name;
    }

    // Check if user is Employee or Intern - they need approval for reassignments
    if (context.userRole === 'Employee' || context.userRole === 'Intern') {
      // Find the user's manager (Coordinator, Branch Manager, or Admin in same branch/department)
      const [currentUser] = await db.select()
        .from(users)
        .where(eq(users.id, context.userId))
        .limit(1);

      let manager = null;
      
      // First try to find a Coordinator in same department
      if (currentUser?.departmentId) {
        const [deptCoordinator] = await db.select()
          .from(users)
          .where(and(
            eq(users.organizationId, context.organizationId),
            eq(users.departmentId, currentUser.departmentId),
            eq(users.role, 'Coordinator')
          ))
          .limit(1);
        if (deptCoordinator) manager = deptCoordinator;
      }
      
      // If no coordinator, try Branch Manager
      if (!manager && currentUser?.branchId) {
        const [branchManager] = await db.select()
          .from(users)
          .where(and(
            eq(users.organizationId, context.organizationId),
            eq(users.branchId, currentUser.branchId),
            eq(users.role, 'Branch Manager')
          ))
          .limit(1);
        if (branchManager) manager = branchManager;
      }
      
      // Fallback to any Admin
      if (!manager) {
        const [admin] = await db.select()
          .from(users)
          .where(and(
            eq(users.organizationId, context.organizationId),
            or(eq(users.role, 'Admin'), eq(users.role, 'Super Admin'))
          ))
          .limit(1);
        if (admin) manager = admin;
      }

      if (!manager) {
        return { 
          response: `I couldn't find a manager to send the approval request to. Please contact your administrator.`, 
          actionTaken: false 
        };
      }

      // Create approval request
      await db.insert(ariaApprovalQueue).values({
        organizationId: context.organizationId,
        requestedForId: manager.id,
        requestedForRole: manager.role,
        requestType: 'task_reassignment',
        title: `Task reassignment request: "${task.title}"`,
        description: `${currentUser.name} is requesting to reassign the task "${task.title}" to ${newAssigneeName}.`,
        urgency: 'normal',
        proposedAction: {
          type: 'task_reassignment',
          taskId: task.id,
          taskTitle: task.title,
          fromUserId: task.assigneeId,
          toUserId: newAssigneeId,
          toUserName: newAssigneeName,
          requestedBy: context.userId,
          requestedByName: currentUser.name
        },
        ariaReasoning: assignmentReason || `Employee requested reassignment to ${newAssigneeName}.`,
        affectedUserIds: [task.assigneeId, newAssigneeId].filter(Boolean)
      });

      return {
        response: `I've sent your request to reassign "${task.title}" to ${newAssigneeName} to your manager (${manager.name}) for approval. You'll be notified once they respond.`,
        actionTaken: true
      };
    }

    // Manager/Admin - direct reassignment (existing behavior)
    await db.update(tasks)
      .set({ assigneeId: newAssigneeId })
      .where(eq(tasks.id, task.id));

    // Send notification to the new assignee
    notificationEvents.emit(NOTIFICATION_EVENTS.TASK_ASSIGNED, {
      organizationId: context.organizationId,
      assigneeId: newAssigneeId,
      title: task.title,
      priority: task.priority || 'Medium',
      dueDate: task.dueDate?.toISOString() || new Date().toISOString(),
      assignerName: context.userName || 'Manager',
    });

    const reasonSuffix = assignmentReason ? ` ${assignmentReason}` : '';
    return {
      response: `Done! I reassigned "${task.title}" to ${newAssigneeName}.${reasonSuffix}`,
      actionTaken: true
    };
  }

  // Update task handler (edit title, description, priority, status, due date)
  private async executeUpdateTaskFromFunction(
    context: AriaContext,
    args: Record<string, any>
  ): Promise<{ response: string; actionTaken: boolean }> {
    const taskSearch = args.task_identifier;
    
    // Find the task
    const foundTasks = await db.select()
      .from(tasks)
      .innerJoin(users, eq(tasks.assignerId, users.id))
      .where(and(
        eq(users.organizationId, context.organizationId),
        sql`LOWER(${tasks.title}) LIKE LOWER(${'%' + taskSearch + '%'})`
      ))
      .limit(1);

    if (foundTasks.length === 0) {
      return { response: `I couldn't find a task matching "${taskSearch}". Could you be more specific?`, actionTaken: false };
    }

    const task = foundTasks[0].tasks;
    const updates: Record<string, any> = {};
    const changesList: string[] = [];

    if (args.new_title) {
      updates.title = args.new_title;
      changesList.push(`title to "${args.new_title}"`);
    }
    if (args.new_description) {
      updates.description = args.new_description;
      changesList.push('description');
    }
    if (args.new_priority) {
      updates.priority = args.new_priority;
      changesList.push(`priority to ${args.new_priority}`);
    }
    if (args.new_status) {
      updates.status = args.new_status;
      changesList.push(`status to ${args.new_status}`);
    }
    if (args.new_due_date) {
      const newDueDate = new Date(args.new_due_date);
      if (!isNaN(newDueDate.getTime())) {
        updates.dueDate = newDueDate;
        changesList.push(`due date to ${newDueDate.toLocaleDateString()}`);
      }
    }

    if (Object.keys(updates).length === 0) {
      return { response: `What would you like to change about "${task.title}"?`, actionTaken: false };
    }

    await db.update(tasks).set(updates).where(eq(tasks.id, task.id));

    return {
      response: `Done! I updated "${task.title}": changed ${changesList.join(', ')}.`,
      actionTaken: true
    };
  }

  // Reassign lead handler
  private async executeReassignLeadFromFunction(
    context: AriaContext,
    args: Record<string, any>
  ): Promise<{ response: string; actionTaken: boolean }> {
    const leadSearch = args.lead_identifier;
    
    // Find the lead (clients table)
    const foundLeads = await db.select()
      .from(clients)
      .where(and(
        eq(clients.organizationId, context.organizationId),
        sql`LOWER(${clients.name}) LIKE LOWER(${'%' + leadSearch + '%'})`
      ))
      .limit(1);

    if (foundLeads.length === 0) {
      return { response: `I couldn't find a lead matching "${leadSearch}". Could you be more specific?`, actionTaken: false };
    }

    const lead = foundLeads[0];
    let newOwnerId: string;
    let newOwnerName: string;
    let assignmentReason = '';

    // Handle auto-assignment with intelligent analysis
    const ownerUpper = args.new_owner?.toUpperCase() || 'AUTO';
    if (ownerUpper === 'AUTO' || ownerUpper === 'ANYONE' || ownerUpper === 'YOU_CHOOSE' || ownerUpper === 'SOMEONE') {
      // Use intelligent assignment - analyzes skills and sales experience
      const smartAssignment = await this.intelligentAssignment(
        context,
        { title: `Lead: ${lead.name}`, description: `${lead.company || ''} - ${lead.status || 'lead'}`, type: 'sales' },
        lead.assignedUserId || undefined // Exclude current owner
      );
      newOwnerId = smartAssignment.userId;
      newOwnerName = smartAssignment.userName;
      assignmentReason = smartAssignment.reason;
    } else {
      // Find specific user
      const foundUsers = await db.select({ id: users.id, name: users.name })
        .from(users)
        .where(and(
          eq(users.organizationId, context.organizationId),
          sql`LOWER(${users.name}) LIKE LOWER(${'%' + args.new_owner + '%'})`
        ))
        .limit(1);

      if (foundUsers.length === 0) {
        return { response: `I couldn't find anyone named "${args.new_owner}" on your team.`, actionTaken: false };
      }

      newOwnerId = foundUsers[0].id;
      newOwnerName = foundUsers[0].name;
    }

    // Check if user is Employee or Intern - they need approval for reassignments
    if (context.userRole === 'Employee' || context.userRole === 'Intern') {
      // Find the user's manager (Coordinator, Branch Manager, or Admin in same branch/department)
      const [currentUser] = await db.select()
        .from(users)
        .where(eq(users.id, context.userId))
        .limit(1);

      let manager = null;
      
      // First try to find a Coordinator in same department
      if (currentUser?.departmentId) {
        const [deptCoordinator] = await db.select()
          .from(users)
          .where(and(
            eq(users.organizationId, context.organizationId),
            eq(users.departmentId, currentUser.departmentId),
            eq(users.role, 'Coordinator')
          ))
          .limit(1);
        if (deptCoordinator) manager = deptCoordinator;
      }
      
      // If no coordinator, try Branch Manager
      if (!manager && currentUser?.branchId) {
        const [branchManager] = await db.select()
          .from(users)
          .where(and(
            eq(users.organizationId, context.organizationId),
            eq(users.branchId, currentUser.branchId),
            eq(users.role, 'Branch Manager')
          ))
          .limit(1);
        if (branchManager) manager = branchManager;
      }
      
      // Fallback to any Admin
      if (!manager) {
        const [admin] = await db.select()
          .from(users)
          .where(and(
            eq(users.organizationId, context.organizationId),
            or(eq(users.role, 'Admin'), eq(users.role, 'Super Admin'))
          ))
          .limit(1);
        if (admin) manager = admin;
      }

      if (!manager) {
        return { 
          response: `I couldn't find a manager to send the approval request to. Please contact your administrator.`, 
          actionTaken: false 
        };
      }

      // Create approval request
      await db.insert(ariaApprovalQueue).values({
        organizationId: context.organizationId,
        requestedForId: manager.id,
        requestedForRole: manager.role,
        requestType: 'lead_reassignment',
        title: `Lead reassignment request: "${lead.name}"`,
        description: `${currentUser.name} is requesting to reassign the lead "${lead.name}" to ${newOwnerName}.`,
        urgency: 'normal',
        proposedAction: {
          type: 'lead_reassignment',
          leadId: lead.id,
          leadName: lead.name,
          fromUserId: lead.assignedUserId,
          toUserId: newOwnerId,
          toUserName: newOwnerName,
          requestedBy: context.userId,
          requestedByName: currentUser.name
        },
        ariaReasoning: assignmentReason || `Employee requested reassignment to ${newOwnerName}.`,
        affectedUserIds: [lead.assignedUserId, newOwnerId].filter(Boolean)
      });

      return {
        response: `I've sent your request to reassign the lead "${lead.name}" to ${newOwnerName} to your manager (${manager.name}) for approval. You'll be notified once they respond.`,
        actionTaken: true
      };
    }

    // Manager/Admin - direct reassignment (existing behavior)
    await db.update(clients)
      .set({ assignedUserId: newOwnerId })
      .where(eq(clients.id, lead.id));

    const reasonSuffix = assignmentReason ? ` ${assignmentReason}` : '';
    return {
      response: `Done! I reassigned "${lead.name}" to ${newOwnerName}.${reasonSuffix}`,
      actionTaken: true
    };
  }

  // Update lead handler
  private async executeUpdateLeadFromFunction(
    context: AriaContext,
    args: Record<string, any>
  ): Promise<{ response: string; actionTaken: boolean }> {
    const leadSearch = args.lead_identifier;
    
    // Find the lead (clients table)
    const foundLeads = await db.select()
      .from(clients)
      .where(and(
        eq(clients.organizationId, context.organizationId),
        sql`LOWER(${clients.name}) LIKE LOWER(${'%' + leadSearch + '%'})`
      ))
      .limit(1);

    if (foundLeads.length === 0) {
      return { response: `I couldn't find a lead matching "${leadSearch}". Could you be more specific?`, actionTaken: false };
    }

    const lead = foundLeads[0];
    const updates: Record<string, any> = {};
    const changesList: string[] = [];

    if (args.new_status) {
      updates.status = args.new_status;
      changesList.push(`status to ${args.new_status}`);
    }
    if (args.new_value !== undefined) {
      updates.value = args.new_value;
      changesList.push(`value to ${args.new_value}`);
    }
    if (args.notes) {
      updates.notes = args.notes;
      changesList.push('notes');
    }

    if (Object.keys(updates).length === 0) {
      return { response: `What would you like to change about "${lead.name}"?`, actionTaken: false };
    }

    await db.update(clients).set(updates).where(eq(clients.id, lead.id));

    return {
      response: `Done! I updated "${lead.name}": changed ${changesList.join(', ')}.`,
      actionTaken: true
    };
  }

  // Handle time off / leave requests
  private async executeRequestTimeOff(
    context: AriaContext,
    args: Record<string, any>
  ): Promise<{ response: string; actionTaken: boolean }> {
    try {
      // Get user info for the requester
      const [requester] = await db.select().from(users).where(eq(users.id, context.userId)).limit(1);
      if (!requester) {
        return { response: "I couldn't find your user profile.", actionTaken: false };
      }

      const startDate = args.start_date || 'Not specified';
      const endDate = args.end_date || startDate;
      const leaveType = args.leave_type || 'personal';
      const reason = args.reason || 'Time off request';

      // Format date range for display
      let dateDisplay = startDate;
      if (endDate && endDate !== startDate) {
        dateDisplay = `${startDate} to ${endDate}`;
      }

      // Create an approval request for the manager
      const requestDetails = {
        type: 'time_off',
        startDate,
        endDate,
        leaveType,
        reason,
        requesterName: requester.name,
        requesterId: context.userId
      };

      // Find manager to send approval request to
      const approvalResult = await this.createApprovalRequest(
        context,
        'time_off_request',
        `Time Off Request: ${requester.name}`,
        `${requester.name} has requested time off (${leaveType}) for ${dateDisplay}. Reason: ${reason}`,
        requestDetails,
        {
          urgency: 'normal',
          ariaReasoning: 'Employee submitted time off request through ARIA'
        }
      );

      if (approvalResult.success) {
        return {
          response: `I've submitted your time off request for ${dateDisplay} (${leaveType}). Your manager will be notified and can approve or decline it. You'll be updated once they respond.`,
          actionTaken: true
        };
      } else {
        // Even if approval system fails, acknowledge the request
        return {
          response: `I've noted your time off request for ${dateDisplay} (${leaveType}). However, I recommend also notifying your manager directly to ensure they're aware. Would you like me to send them a message about this?`,
          actionTaken: true
        };
      }
    } catch (error) {
      console.error('[ARIA Time Off Request Error]:', error);
      return {
        response: "I understand you need time off. The best way to request this is to speak with your manager directly or use your organization's HR system. Would you like me to help draft a message to your manager about this?",
        actionTaken: false
      };
    }
  }

  // Balance workload - redistribute tasks from an overloaded user
  private async executeBalanceWorkload(
    context: AriaContext,
    args: Record<string, any>
  ): Promise<{ message: string; success: boolean; visualData?: any }> {
    try {
      const fromUserName = args.from_user;
      const requestedTaskCount = args.task_count;

      if (!fromUserName) {
        return { 
          message: "I need to know whose tasks you want to redistribute. Could you specify the team member's name?", 
          success: false 
        };
      }

      // Check if user is trying to redistribute their own tasks or others' tasks
      const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
      const isSelfRequest = fromUserName.toLowerCase().includes('me') || 
                           fromUserName.toLowerCase().includes('my') || 
                           fromUserName.toLowerCase() === context.userName?.toLowerCase() ||
                           fromUserName.toLowerCase() === context.userName?.split(' ')[0]?.toLowerCase();
      
      // For employees OR anyone asking for help with their OWN workload - execute immediate redistribution
      // This applies to Coordinators asking for backup on their own tasks too
      // Help requests should always go to team members with accept/reject buttons
      if (!isManager || isSelfRequest) {
        console.log(`[ARIA] ${isSelfRequest ? 'Self' : 'Employee'} workload request - executing immediate redistribution with help requests`);
        const { ariaAutonomyService } = await import('./ariaAutonomyService');
        
        // Execute immediately - sends help requests to team members with accept/reject buttons
        const result = await ariaAutonomyService.executeImmediateRedistributionDirect(
          context.organizationId,
          context.userId
        );
        
        if (result.success && result.tasksRedistributed > 0) {
          const summary = result.assignments.map((a: any) => `• "${a.taskTitle}" → ${a.assigneeName}`).join('\n');
          return { 
            message: `Done! ✅ I've sent help requests for ${result.tasksRedistributed} task(s):\n\n${summary}\n\nTeam members can accept or decline. 💪`, 
            success: true 
          };
        } else if (result.escalated) {
          return { 
            message: "Everyone's busy right now. I've escalated to your manager.", 
            success: true 
          };
        } else {
          return { 
            message: "You don't have any tasks to redistribute. All caught up! 🎉", 
            success: true 
          };
        }
      }

      // Find the user by name
      const foundUsers = await db.select()
        .from(users)
        .where(and(
          eq(users.organizationId, context.organizationId),
          sql`LOWER(${users.name}) LIKE LOWER(${'%' + fromUserName + '%'})`
        ))
        .limit(5);

      if (foundUsers.length === 0) {
        return { 
          message: `I couldn't find anyone named "${fromUserName}" in your organization. Could you check the name?`, 
          success: false 
        };
      }

      if (foundUsers.length > 1) {
        const names = foundUsers.map(u => u.name).join(', ');
        return { 
          message: `I found multiple people matching "${fromUserName}": ${names}. Could you be more specific?`, 
          success: false 
        };
      }

      const fromUser = foundUsers[0];

      // Get their pending tasks
      const userTasks = await db.select()
        .from(tasks)
        .where(and(
          eq(tasks.assigneeId, fromUser.id),
          or(
            eq(tasks.status, 'Pending'),
            eq(tasks.status, 'In Progress'),
            eq(tasks.status, 'Todo')
          )
        ));

      if (userTasks.length === 0) {
        return { 
          message: `${fromUser.name} doesn't have any pending tasks to redistribute.`, 
          success: false 
        };
      }

      // Calculate how many tasks to redistribute
      let taskCountToMove = requestedTaskCount || Math.ceil(userTasks.length / 3); // Default: 1/3 of tasks
      taskCountToMove = Math.min(taskCountToMove, userTasks.length); // Can't move more than they have

      // Select tasks to reassign (lowest priority, non-overdue first)
      const now = new Date();
      const tasksToReassign = userTasks
        .filter(t => !t.dueDate || new Date(t.dueDate) > now) // Exclude overdue
        .filter(t => t.priority !== 'Critical') // Don't move critical tasks
        .sort((a, b) => {
          const priorityOrder: Record<string, number> = { 'Low': 1, 'Medium': 2, 'High': 3, 'Critical': 4 };
          return (priorityOrder[a.priority || 'Medium'] || 2) - (priorityOrder[b.priority || 'Medium'] || 2);
        })
        .slice(0, taskCountToMove);

      if (tasksToReassign.length === 0) {
        return { 
          message: `${fromUser.name} only has critical or overdue tasks that shouldn't be redistributed. Consider addressing those directly.`, 
          success: false 
        };
      }

      // Find potential recipients in same department with lower workload
      const allTeamMembers = await db.select()
        .from(users)
        .where(and(
          eq(users.organizationId, context.organizationId),
          eq(users.isActive, true),
          ne(users.id, fromUser.id),
          or(
            eq(users.role, 'Employee'),
            eq(users.role, 'Intern')
          )
        ));

      // Get task counts for each potential recipient
      const recipientWorkloads: Array<{ user: typeof allTeamMembers[0]; taskCount: number }> = [];
      for (const member of allTeamMembers) {
        const memberTasks = await db.select({ count: count() })
          .from(tasks)
          .where(and(
            eq(tasks.assigneeId, member.id),
            or(
              eq(tasks.status, 'Pending'),
              eq(tasks.status, 'In Progress'),
              eq(tasks.status, 'Todo')
            )
          ));
        recipientWorkloads.push({ user: member, taskCount: memberTasks[0]?.count || 0 });
      }

      // Sort by workload (lowest first) and take top candidates
      recipientWorkloads.sort((a, b) => a.taskCount - b.taskCount);
      const potentialRecipients = recipientWorkloads.slice(0, 5);

      if (potentialRecipients.length === 0) {
        return { 
          message: `I couldn't find suitable team members to redistribute tasks to. Consider adding more team members or adjusting the workload manually.`, 
          success: false 
        };
      }

      // Build proposed reassignments
      const proposedReassignments = tasksToReassign.map((task, idx) => {
        const recipient = potentialRecipients[idx % potentialRecipients.length];
        return {
          taskId: task.id,
          taskTitle: task.title,
          fromUserId: fromUser.id,
          fromUserName: fromUser.name,
          toUserId: recipient.user.id,
          toUserName: recipient.user.name,
          taskPriority: task.priority
        };
      });

      // Create approval request
      const approvalResult = await this.createApprovalRequest(
        context,
        'workload_balance',
        `Redistribute ${tasksToReassign.length} task(s) from ${fromUser.name}`,
        `${fromUser.name} has ${userTasks.length} active tasks. ARIA suggests redistributing ${tasksToReassign.length} lower-priority tasks to team members with capacity.`,
        {
          type: 'workload_balance',
          reassignments: proposedReassignments
        },
        {
          urgency: 'normal',
          affectedUserIds: [fromUser.id, ...potentialRecipients.map(r => r.user.id)],
          previewData: {
            fromUser: { name: fromUser.name, currentTasks: userTasks.length },
            proposedRecipients: potentialRecipients.slice(0, 3).map(r => ({ 
              name: r.user.name, 
              currentTasks: r.taskCount 
            })),
            tasksToMove: tasksToReassign.map(t => ({ 
              title: t.title, 
              priority: t.priority 
            }))
          },
          ariaReasoning: `Manager requested workload balancing for ${fromUser.name} who has ${userTasks.length} active tasks. Selected ${tasksToReassign.length} lower-priority tasks for redistribution to team members with lighter workloads.`
        }
      );

      if (approvalResult.success) {
        const recipientNames = [...new Set(proposedReassignments.map(r => r.toUserName))].join(', ');
        return {
          message: `I've prepared a workload redistribution plan: ${tasksToReassign.length} task(s) from ${fromUser.name} to be reassigned to ${recipientNames}. You can review and approve this in the ARIA Actions panel.`,
          success: true,
          visualData: {
            type: 'table',
            content: {
              title: 'Proposed Task Redistribution',
              type: 'metrics',
              data: proposedReassignments.map(r => ({
                task: r.taskTitle,
                from: r.fromUserName,
                to: r.toUserName,
                priority: r.taskPriority
              }))
            }
          }
        };
      } else {
        return {
          message: `I've analyzed the workload but couldn't create the approval request. You may need to redistribute tasks manually.`,
          success: false
        };
      }

    } catch (error) {
      console.error('[ARIA Balance Workload Error]:', error);
      return {
        message: "I encountered an issue while analyzing the workload distribution. Please try again.",
        success: false
      };
    }
  }

  // Handle lookup requests (searches, data retrieval)
  private async handleLookup(
    context: AriaContext,
    intent: string,
    slots: Record<string, any>,
    originalMessage: string
  ): Promise<{ response: string; visualData?: any }> {
    const slotsWithMessage = { ...slots, _originalMessage: originalMessage };
    
    // Helper to normalize result (execute functions return 'message', we need 'response')
    const normalize = (result: any) => ({
      response: result.message || result.response || "Here's what I found.",
      visualData: result.visualData
    });
    
    switch (intent) {
      case 'search_task':
        return normalize(await this.executeSearchTask(context, slotsWithMessage));
      case 'search_lead':
        return normalize(await this.executeSearchLead(context, slotsWithMessage));
      case 'get_tasks':
      case 'get_my_tasks':
        return normalize(await this.executeGetMyTasks(context, slotsWithMessage));
      case 'get_meetings':
        return normalize(await this.executeGetMeetings(context, slotsWithMessage));
      case 'get_leads':
        return normalize(await this.executeGetLeads(context, slotsWithMessage));
      case 'get_my_performance':
        return normalize(await this.executeGetMyPerformance(context, slotsWithMessage));
      case 'get_employee_performance':
        return normalize(await this.executeGetEmployeePerformance(context, slotsWithMessage));
      case 'get_workload_distribution':
        return normalize(await this.executeGetWorkloadDistribution(context, slotsWithMessage));
      case 'get_critical_issues':
        return normalize(await this.executeGetCriticalIssues(context, slotsWithMessage));
      case 'get_pending_by_priority':
        return normalize(await this.executeGetPendingByPriority(context, slotsWithMessage));
      case 'get_learning_resources':
        return normalize(await this.executeGetLearningResources(context, slotsWithMessage));
      case 'get_my_priorities':
        return normalize(await this.executeGetMyPriorities(context, slotsWithMessage));
      case 'get_team_stats':
        return normalize(await this.executeGetTeamStats(context, slotsWithMessage));
      default:
        // For unrecognized lookup intents, try to handle them intelligently
        // Check if it seems like analytics/stats request
        if (/analytics|stats|performance|completion|report/i.test(originalMessage)) {
          return normalize(await this.executeGetTeamStats(context, slotsWithMessage));
        }
        // Fallback to conversational chat for unknown lookup intents
        const chatResp = await this.processAriaChat(context, originalMessage, []);
        return { response: chatResp.response, visualData: chatResp.visualElements };
    }
  }

  // Enrich slots using AI to extract more context from original message
  private async enrichSlotsFromMessage(
    originalMessage: string,
    intent: string
  ): Promise<Record<string, any>> {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    
    const enrichPrompt = `Extract structured information from this message for ${intent}.
Today's date is ${todayStr} (${today.toLocaleDateString('en-US', { weekday: 'long' })}).

MESSAGE: "${originalMessage}"

Extract all relevant fields based on intent type:
- For meetings: title/topic (what it's about), date (parse "tomorrow", "next monday", specific dates), time (12pm, 3:30pm etc), participants
- For tasks: title, description, priority, due_date, assignee_name
- For leads: name (person or company), company, email, phone, value
- For updates: what entity to find (by date, title, or name), what to change

CRITICAL DATE PARSING:
- "tomorrow" = ${new Date(today.getTime() + 86400000).toISOString().split('T')[0]}
- "next monday" = calculate from today
- "the 17th" or "17th december" = 2024-12-17
- "wednesday the 12th" = 2024-12-12

Return JSON with extracted fields. Use null for missing values:
{
  "title": "extracted topic or title",
  "date": "YYYY-MM-DD format",
  "time": "HH:MM in 24h format or original like '12pm'",
  "participants": ["names mentioned"],
  "assignee_name": "person name if mentioned",
  "description": "inferred description",
  "priority": "Low/Medium/High/Critical if mentioned",
  "name": "person/company name for leads",
  "company": "company name",
  "current_date": "date of existing entity to find",
  "current_title": "title of existing entity to find",
  "new_date": "new date if rescheduling",
  "new_time": "new time if rescheduling",
  "auto_assign": true if user says "you pick/choose/decide"
}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: enrichPrompt }],
        response_format: { type: "json_object" },
        temperature: 0.1,
        max_tokens: 300,
      });
      
      const result = JSON.parse(response.choices[0].message.content || '{}');
      // Filter out null values
      return Object.fromEntries(Object.entries(result).filter(([_, v]) => v !== null && v !== ''));
    } catch (error) {
      console.error('[Slot Enrichment Error]:', error);
      return {};
    }
  }

  // Execute action commands (create, update, delete)
  private async executeAction(
    context: AriaContext,
    intent: string,
    slots: Record<string, any>
  ): Promise<{ response: string; success: boolean; entityCreated?: any; visualData?: any }> {
    // Helper to normalize result (execute functions return 'message', we need 'response')
    const normalize = (result: any) => ({
      response: result.message || result.response || "Done!",
      success: result.success !== false,
      entityCreated: result.entityCreated,
      visualData: result.visualData
    });
    
    // Enrich slots with AI-extracted context from original message
    // Only enrich if we're missing critical slots for the intent
    const originalMessage = slots._originalMessage || '';
    let mergedSlots = { ...slots };
    
    // Check if we need enrichment (missing critical slots)
    const needsEnrichment = (
      (intent === 'schedule_meeting' && (!slots.date || !slots.title)) ||
      (intent === 'create_task' && !slots.title) ||
      (intent === 'update_meeting' && (!slots.current_date && !slots.title)) ||
      (intent === 'create_lead' && !slots.name)
    );
    
    if (needsEnrichment && originalMessage) {
      try {
        const enrichedSlots = await this.enrichSlotsFromMessage(originalMessage, intent);
        // Only fill in MISSING slots from enrichment (never overwrite user data)
        for (const [key, value] of Object.entries(enrichedSlots)) {
          if (value && mergedSlots[key] === undefined) {
            mergedSlots[key] = value;
          }
        }
      } catch (error) {
        console.error('[Slot Enrichment Error]:', error);
        // Continue with original slots on error
      }
    }
    
    try {
      switch (intent) {
        case 'create_task':
          return normalize(await this.executeCreateTask(context, mergedSlots));
        case 'schedule_meeting':
          return normalize(await this.executeScheduleMeeting(context, mergedSlots));
        case 'create_lead':
          return normalize(await this.executeCreateLead(context, mergedSlots));
        case 'update_meeting':
          return normalize(await this.executeUpdateMeeting(context, mergedSlots));
        case 'reassign_task':
          return normalize(await this.executeReassignTask(context, mergedSlots));
        case 'update_task':
          return normalize(await this.executeUpdateTask(context, mergedSlots));
        case 'add_user':
          return normalize(await this.executeAddUser(context, mergedSlots));
        case 'send_message':
          return normalize(await this.executeSendMessage(context, mergedSlots));
        case 'create_survey':
          return normalize(await this.executeCreateSurvey(context, mergedSlots));
        case 'generate_report':
        case 'analyze_performance':
        case 'get_insights':
          // Route to visual report generation with charts
          return normalize(await this.executeGenerateReport(context, mergedSlots));
        default:
          // Unknown action - fall back to conversation
          const chatResp = await this.processAriaChat(context, slots._originalMessage || '', []);
          return { response: chatResp.response, success: false };
      }
    } catch (error) {
      console.error('[ARIA Action Error]:', error);
      return { response: "Something went wrong while trying to do that. Could you try again?", success: false };
    }
  }

  // Get complaints/reports for managers
  async getComplaints(context: AriaContext): Promise<{
    complaints: Array<{
      id: string;
      category: string;
      summary: string;
      isAnonymous: boolean;
      status: string;
      reportedAt: Date;
      branchName?: string;
      departmentName?: string;
    }>;
    summary: { total: number; unread: number; categories: Record<string, number> };
  }> {
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
    
    if (!isManager) {
      return { complaints: [], summary: { total: 0, unread: 0, categories: {} } };
    }

    const reports = await db.select({
      id: anonymousReports.id,
      category: anonymousReports.category,
      summary: anonymousReports.conversationSummary,
      isAnonymous: anonymousReports.anonymousMode,
      status: anonymousReports.status,
      reportedAt: anonymousReports.reportDate,
      branchId: anonymousReports.userBranch,
      departmentId: anonymousReports.userDepartment,
    })
      .from(anonymousReports)
      .where(eq(anonymousReports.organizationId, context.organizationId))
      .orderBy(desc(anonymousReports.reportDate))
      .limit(50);

    const categories: Record<string, number> = {};
    let unread = 0;
    
    for (const r of reports) {
      categories[r.category] = (categories[r.category] || 0) + 1;
      if (r.status === 'unread') unread++;
    }

    return {
      complaints: reports.map(r => ({
        id: r.id,
        category: r.category,
        summary: r.summary,
        isAnonymous: r.isAnonymous ?? true,
        status: r.status || 'unread',
        reportedAt: r.reportedAt,
      })),
      summary: { total: reports.length, unread, categories }
    };
  }

  async getFullPlatformData(context: AriaContext) {
    const { userId, organizationId, userRole, branchId, departmentId } = context;
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(userRole);
    
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [
      taskData,
      teamMembers,
      clientData,
      messageStats,
      meetingData,
      workboardData,
      behaviorData,
      productivityData
    ] = await Promise.all([
      this.getTaskAnalytics(organizationId, userId, isManager, thirtyDaysAgo),
      isManager ? this.getTeamMembers(organizationId, branchId, departmentId) : null,
      this.getCRMData(organizationId, thirtyDaysAgo, userId, isManager),
      this.getMessageStats(organizationId, userId, isManager, thirtyDaysAgo),
      this.getMeetingData(organizationId, userId, isManager, thirtyDaysAgo),
      this.getWorkboardData(organizationId, userId, isManager),
      isManager ? this.getBehaviorAnalytics(organizationId) : null,
      this.getProductivityTrends(userId, isManager, organizationId)
    ]);

    return {
      tasks: taskData,
      team: teamMembers,
      crm: clientData,
      messages: messageStats,
      meetings: meetingData,
      workboards: workboardData,
      behavior: behaviorData,
      productivity: productivityData,
      userRole,
      isManager
    };
  }

  private async getTaskAnalytics(organizationId: string, userId: string, isManager: boolean, since: Date) {
    const baseQuery = db.select().from(tasks);
    
    const allTasks = await db.select({
      id: tasks.id,
      title: tasks.title,
      status: tasks.status,
      priority: tasks.priority,
      type: tasks.type,
      difficulty: tasks.difficulty,
      dueDate: tasks.dueDate,
      rating: tasks.rating,
      assigneeId: tasks.assigneeId,
      completedAt: tasks.completedAt,
      createdAt: tasks.createdAt
    })
    .from(tasks)
    .where(
      isManager 
        ? gte(tasks.createdAt, since)
        : and(eq(tasks.assigneeId, userId), gte(tasks.createdAt, since))
    )
    .orderBy(desc(tasks.createdAt))
    .limit(100);

    const statusCounts = allTasks.reduce((acc, task) => {
      acc[task.status] = (acc[task.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const priorityCounts = allTasks.reduce((acc, task) => {
      acc[task.priority] = (acc[task.priority] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const completedTasks = allTasks.filter(t => t.status === 'Completed');
    const avgRating = completedTasks.length > 0 
      ? completedTasks.reduce((sum, t) => sum + (t.rating || 0), 0) / completedTasks.length 
      : 0;

    const overdueTasks = allTasks.filter(t => 
      t.status !== 'Completed' && t.dueDate && new Date(t.dueDate) < new Date()
    );

    return {
      total: allTasks.length,
      byStatus: statusCounts,
      byPriority: priorityCounts,
      completed: completedTasks.length,
      overdue: overdueTasks.length,
      avgRating: Math.round(avgRating * 10) / 10,
      recentTasks: allTasks.slice(0, 10),
      completionRate: allTasks.length > 0 
        ? Math.round((completedTasks.length / allTasks.length) * 100) 
        : 0
    };
  }

  private async getTeamMembers(organizationId: string, branchId?: string, departmentId?: string) {
    // Get team members with their task counts
    const teamMembers = await db.select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      jobTitle: users.jobTitle,
      avatar: users.avatar,
      lastLogin: users.lastLogin,
      isActive: users.isActive,
      pendingTasks: sql<number>`COALESCE((SELECT COUNT(*) FROM tasks WHERE assignee_id = ${users.id} AND status IN ('Pending', 'In Progress')), 0)`.as('pending_tasks'),
      completedTasks: sql<number>`COALESCE((SELECT COUNT(*) FROM tasks WHERE assignee_id = ${users.id} AND status = 'Completed'), 0)`.as('completed_tasks'),
      overdueTasks: sql<number>`COALESCE((SELECT COUNT(*) FROM tasks WHERE assignee_id = ${users.id} AND status != 'Completed' AND due_date < NOW()), 0)`.as('overdue_tasks'),
      avgRating: sql<number>`COALESCE((SELECT AVG(rating) FROM tasks WHERE assignee_id = ${users.id} AND rating IS NOT NULL), 0)`.as('avg_rating'),
    })
    .from(users)
    .where(eq(users.organizationId, organizationId));

    // Get latest wellness metrics for each user
    const userIds = teamMembers.map(m => m.id);
    let wellnessMap = new Map<string, any>();
    
    if (userIds.length > 0) {
      const wellnessData = await db.select({
        userId: wellnessMetrics.userId,
        burnoutRisk: wellnessMetrics.burnoutRisk,
        workloadRisk: wellnessMetrics.workloadRisk,
        overtimeHours: wellnessMetrics.overtimeHours,
        avgTaskCompletionTime: wellnessMetrics.avgTaskCompletionTime,
        lateNightActivity: wellnessMetrics.lateNightActivity,
        weekendActivity: wellnessMetrics.weekendActivity,
        stressLevel: wellnessMetrics.stressLevel,
        workLifeBalance: wellnessMetrics.workLifeBalance,
      })
      .from(wellnessMetrics)
      .where(inArray(wellnessMetrics.userId, userIds))
      .orderBy(desc(wellnessMetrics.date));
      
      // Only keep latest entry per user
      for (const w of wellnessData) {
        if (!wellnessMap.has(w.userId)) {
          wellnessMap.set(w.userId, w);
        }
      }
    }

    // Enrich members with wellness data
    const enrichedMembers = teamMembers.map(m => ({
      ...m,
      taskCount: Number(m.pendingTasks || 0),
      burnoutRisk: Number(wellnessMap.get(m.id)?.burnoutRisk || 0),
      workloadRisk: Number(wellnessMap.get(m.id)?.workloadRisk || 0),
      overtimeHours: Number(wellnessMap.get(m.id)?.overtimeHours || 0),
      avgTaskCompletionTime: Number(wellnessMap.get(m.id)?.avgTaskCompletionTime || 0),
      stressLevel: Number(wellnessMap.get(m.id)?.stressLevel || 0),
      workLifeBalance: Number(wellnessMap.get(m.id)?.workLifeBalance || 0),
    }));

    const activeCount = teamMembers.filter(m => m.isActive).length;
    const recentlyActive = teamMembers.filter(m => {
      if (!m.lastLogin) return false;
      const dayAgo = new Date();
      dayAgo.setDate(dayAgo.getDate() - 1);
      return new Date(m.lastLogin) > dayAgo;
    }).length;
    
    // Calculate burnout risk count
    const burnoutRiskCount = enrichedMembers.filter(m => m.burnoutRisk > 60).length;
    const highWorkloadCount = enrichedMembers.filter(m => m.workloadRisk > 60).length;
    const totalOvertime = enrichedMembers.reduce((sum, m) => sum + m.overtimeHours, 0);

    return {
      total: teamMembers.length,
      active: activeCount,
      recentlyActive,
      burnoutRisk: burnoutRiskCount,
      highWorkload: highWorkloadCount,
      totalOvertime: Math.round(totalOvertime * 10) / 10,
      members: enrichedMembers
    };
  }

  private async getCRMData(organizationId: string, since: Date, userId?: string, isManager?: boolean) {
    const conditions = isManager === false && userId
      ? and(eq(clients.organizationId, organizationId), eq(clients.assignedUserId, userId))
      : eq(clients.organizationId, organizationId);

    const clientList = await db.select({
      id: clients.id,
      name: clients.name,
      status: clients.status,
      leadTemperature: clients.leadTemperature,
      value: clients.value,
      source: clients.source,
      lastReachedOut: clients.lastReachedOut,
      createdAt: clients.createdAt,
      assignedUserId: clients.assignedUserId,
    })
    .from(clients)
    .where(conditions)
    .orderBy(desc(clients.createdAt))
    .limit(200);

    const statusCounts = clientList.reduce((acc, client) => {
      acc[client.status || 'Unknown'] = (acc[client.status || 'Unknown'] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const hotLeads = clientList.filter(c => (c.leadTemperature || '').toLowerCase() === 'hot');
    const warmLeads = clientList.filter(c => (c.leadTemperature || '').toLowerCase() === 'warm');
    const coldLeads = clientList.filter(c => (c.leadTemperature || '').toLowerCase() === 'cold');
    const totalValue = clientList.reduce((sum, c) => sum + Number(c.value || 0), 0);

    const now = Date.now();
    const wonStatuses = ['active', 'customer', 'won', 'converted', 'closed won'];
    const lostStatuses = ['inactive', 'lost', 'not_qualified', 'closed lost', 'disqualified'];
    const openStatuses = ['lead', 'prospect', 'new', 'contacted', 'viewing', 'offer', 'negotiation', 'qualified'];

    const normalizeStatus = (s: string | null) => (s || '').toLowerCase().trim();

    const staleLeads = clientList.filter(c => {
      const status = normalizeStatus(c.status);
      if (wonStatuses.includes(status)) return false;
      if (!c.lastReachedOut) return true;
      const daysSince = Math.floor((now - new Date(c.lastReachedOut).getTime()) / (1000 * 60 * 60 * 24));
      return daysSince > 14;
    });

    const neverContacted = clientList.filter(c => {
      const status = normalizeStatus(c.status);
      return !c.lastReachedOut && !wonStatuses.includes(status);
    });

    const sourceCounts = clientList.reduce((acc, client) => {
      const src = client.source || 'Unknown';
      acc[src] = (acc[src] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const newLeadsSince = clientList.filter(c => c.createdAt && new Date(c.createdAt) >= since);

    const closedWon = clientList.filter(c => wonStatuses.includes(normalizeStatus(c.status)));
    const closedLost = clientList.filter(c => lostStatuses.includes(normalizeStatus(c.status)));
    const openLeads = clientList.filter(c => openStatuses.includes(normalizeStatus(c.status)));

    const wonValue = closedWon.reduce((sum, c) => sum + Number(c.value || 0), 0);
    const openValue = openLeads.reduce((sum, c) => sum + Number(c.value || 0), 0);
    const conversionRate = (closedWon.length + closedLost.length) > 0
      ? Math.round((closedWon.length / (closedWon.length + closedLost.length)) * 100)
      : 0;

    return {
      total: clientList.length,
      byStatus: statusCounts,
      hotLeads: hotLeads.length,
      warmLeads: warmLeads.length,
      coldLeads: coldLeads.length,
      totalPipelineValue: totalValue,
      staleLeads: staleLeads.length,
      neverContacted: neverContacted.length,
      bySource: sourceCounts,
      newLeads: newLeadsSince.length,
      closedWon: closedWon.length,
      closedLost: closedLost.length,
      openLeads: openLeads.length,
      wonValue,
      openValue,
      conversionRate,
      recentClients: clientList.slice(0, 10),
      allClients: clientList,
    };
  }

  private async getMessageStats(organizationId: string, userId: string, isManager: boolean, since: Date) {
    const msgCount = await db.select({ count: count() })
      .from(messages)
      .where(
        isManager
          ? gte(messages.createdAt, since)
          : and(eq(messages.senderId, userId), gte(messages.createdAt, since))
      );

    return {
      totalMessages: msgCount[0]?.count || 0
    };
  }

  private async getMeetingData(organizationId: string, userId: string, isManager: boolean, since: Date) {
    const meetingList = await db.select({
      id: meetings.id,
      title: meetings.title,
      startTime: meetings.startTime,
      endTime: meetings.endTime,
      status: meetings.status,
      type: meetings.type
    })
    .from(meetings)
    .where(
      and(
        eq(meetings.organizationId, organizationId),
        gte(meetings.startTime, since)
      )
    )
    .orderBy(desc(meetings.startTime))
    .limit(50);

    const statusCounts = meetingList.reduce((acc, m) => {
      acc[m.status] = (acc[m.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const upcoming = meetingList.filter(m => new Date(m.startTime) > new Date());

    return {
      total: meetingList.length,
      byStatus: statusCounts,
      upcoming: upcoming.length,
      recentMeetings: meetingList.slice(0, 5)
    };
  }

  private async getWorkboardData(organizationId: string, userId: string, isManager: boolean) {
    const workboardList = await db.select()
      .from(workboards)
      .where(
        isManager
          ? eq(workboards.organizationId, organizationId)
          : eq(workboards.userId, userId)
      )
      .orderBy(desc(workboards.updatedAt))
      .limit(20);

    return {
      total: workboardList.length,
      active: workboardList.filter(w => w.status === 'active').length,
      recentWorkboards: workboardList.slice(0, 5)
    };
  }

  private async getBehaviorAnalytics(organizationId: string) {
    const patterns = await db.select()
      .from(behaviorPatterns)
      .orderBy(desc(behaviorPatterns.lastObserved))
      .limit(50);

    const positivePatterns = patterns.filter(p => p.impact === 'positive');
    const negativePatterns = patterns.filter(p => p.impact === 'negative');

    return {
      totalPatterns: patterns.length,
      positive: positivePatterns.length,
      negative: negativePatterns.length,
      topPatterns: patterns.slice(0, 10)
    };
  }

  private async getProductivityTrends(userId: string, isManager: boolean, organizationId: string) {
    const trends = await db.select()
      .from(productivityTrends)
      .where(isManager ? sql`1=1` : eq(productivityTrends.userId, userId))
      .orderBy(desc(productivityTrends.calculatedAt))
      .limit(30);

    return {
      totalTrends: trends.length,
      improving: trends.filter(t => t.trend === 'improving').length,
      declining: trends.filter(t => t.trend === 'declining').length,
      trends: trends.slice(0, 10)
    };
  }

  async generateVisualAnalytics(context: AriaContext, query: string): Promise<{ response: string; visualElements: any[] }> {
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
    const platformData = await this.getFullPlatformData(context);
    
    // Role-based data context - employees see ONLY their own stats
    const dataContext = isManager 
      ? `Team Data:
- Tasks: ${platformData.tasks?.total || 0} total, ${platformData.tasks?.completed || 0} completed, ${platformData.tasks?.byStatus?.Pending || 0} pending, ${platformData.tasks?.overdue || 0} overdue
- Team: ${platformData.team?.total || 0} members
- CRM: ${platformData.crm?.total || 0} leads, ${platformData.crm?.hotLeads || 0} hot leads
- By Priority: High=${platformData.tasks?.byPriority?.High || 0}, Medium=${platformData.tasks?.byPriority?.Medium || 0}, Low=${platformData.tasks?.byPriority?.Low || 0}`
      : `Your Personal Data:
- Your Tasks: ${platformData.tasks?.total || 0} assigned to you
- Completed: ${platformData.tasks?.completed || 0}
- Pending: ${platformData.tasks?.byStatus?.Pending || 0}
- Your Meetings: ${platformData.meetings?.upcoming || 0} upcoming`;

    const roleContext = isManager 
      ? "You're speaking to a manager - show team performance, workload distribution, and areas needing attention."
      : "You're speaking to an individual contributor - show THEIR personal stats, progress, and achievements only. Don't reference team-wide data.";
    
    const systemPrompt = `You are Amani. Generate charts for ${isManager ? 'team' : 'personal'} analytics.

${roleContext}

Return JSON:
{
  "textResponse": "Brief friendly insight",
  "charts": [{"type": "bar|pie|metrics", "title": "Title", "xKey": "name", "yKey": "value", "data": [...]}]
}

${dataContext}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: query }
        ],
        response_format: { type: "json_object" },
        temperature: 0.5,
        max_tokens: 800
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      const visualElements = (result.charts || []).map((chart: any) => ({
        type: 'chart' as const,
        content: {
          type: chart.type || 'bar',
          title: chart.title,
          xKey: chart.xKey || 'name',
          yKey: chart.yKey || 'value',
          data: chart.data || [],
          colors: chart.colors
        }
      }));
      
      return {
        response: result.textResponse || "Here's what I found!",
        visualElements
      };
    } catch (error) {
      console.error('ARIA visual analytics error:', error);
      
      const fallbackCharts = this.generateFallbackCharts(platformData);
      
      return {
        response: "Here's a quick overview of your data!",
        visualElements: fallbackCharts
      };
    }
  }

  private generateFallbackCharts(platformData: any): any[] {
    const charts: any[] = [];
    
    if (platformData.tasks) {
      charts.push({
        type: 'chart',
        content: {
          type: 'pie',
          title: 'Task Status Distribution',
          xKey: 'name',
          yKey: 'value',
          data: [
            { name: 'Completed', value: platformData.tasks.completed || 0 },
            { name: 'In Progress', value: platformData.tasks.inProgress || 0 },
            { name: 'Pending', value: platformData.tasks.pending || 0 },
            { name: 'Overdue', value: platformData.tasks.overdue || 0 }
          ]
        }
      });
      
      charts.push({
        type: 'chart',
        content: {
          type: 'metrics',
          title: 'Key Metrics',
          data: [
            { label: 'Total Tasks', value: platformData.tasks.total || 0 },
            { label: 'Completion Rate', value: `${platformData.tasks.completionRate || 0}%` },
            { label: 'Overdue', value: platformData.tasks.overdue || 0, change: -5 },
            { label: 'Hot Leads', value: platformData.crm?.hotLeads || 0, change: 12 }
          ]
        }
      });
    }
    
    return charts;
  }

  async craftTaskFromInput(context: AriaContext, userInput: string): Promise<TaskCraftResult> {
    const teamMembers = await db.select({ id: users.id, name: users.name, role: users.role })
      .from(users)
      .where(eq(users.organizationId, context.organizationId))
      .limit(10);

    const employeeProfiles = await db.select({
      userId: ariaEmployeeProfiles.userId,
      currentWorkload: ariaEmployeeProfiles.currentWorkload,
      availabilityStatus: ariaEmployeeProfiles.availabilityStatus
    })
      .from(ariaEmployeeProfiles)
      .where(eq(ariaEmployeeProfiles.organizationId, context.organizationId))
      .limit(10);

    const systemPrompt = `You are Amani, an intelligent task creation assistant. Analyze the request and create a well-structured task.

Team: ${teamMembers.map(m => `${m.name} (${m.role})`).join(', ')}
Workload: ${employeeProfiles.slice(0, 5).map(p => {
  const member = teamMembers.find(m => m.id === p.userId);
  return member ? `${member.name}: ${p.currentWorkload || 0} tasks, ${p.availabilityStatus || 'available'}` : '';
}).filter(Boolean).join(', ')}

Estimate hours based on complexity (simple=1-2h, medium=3-6h, hard=8+h). Set daysUntilDue based on urgency (urgent=1-2, normal=5-7, low=14+).
Pick the best assignee based on availability and role fit.

Return JSON: {"title":"string", "description":"string", "type":"operations|sales", "difficulty":"Simple|Medium|Hard", "priority":"Low|Medium|High|Critical", "estimatedHours":number, "daysUntilDue":number, "recommendedAssignee":{"userId":"string", "name":"string", "reason":"string", "confidenceScore":0.0-1.0}}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userInput }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
        max_tokens: 400
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + (result.daysUntilDue || 7));

      return {
        title: result.title || "New Task",
        description: result.description || userInput,
        type: result.type || 'operations',
        difficulty: result.difficulty || 'Medium',
        priority: result.priority || 'Medium',
        estimatedHours: result.estimatedHours || 4,
        suggestedDueDate: dueDate,
        recommendedAssignee: result.recommendedAssignee,
        alternativeAssignees: result.alternativeAssignees || []
      };
    } catch (error) {
      console.error('ARIA task crafting error:', error);
      throw new Error('Failed to craft task. Please try again.');
    }
  }

  async executeTaskCreation(
    context: AriaContext, 
    craftedTask: TaskCraftResult, 
    assigneeId: string
  ): Promise<{ taskId: string; success: boolean; message: string }> {
    try {
      const [newTask] = await db.insert(tasks).values({
        title: craftedTask.title,
        description: craftedTask.description,
        type: craftedTask.type,
        difficulty: craftedTask.difficulty,
        priority: craftedTask.priority,
        status: 'Pending',
        dueDate: craftedTask.suggestedDueDate,
        assigneeId: assigneeId,
        assignerId: context.userId,
      }).returning();

      await db.insert(ariaTaskRecommendations).values({
        organizationId: context.organizationId,
        requestedBy: context.userId,
        taskTitle: craftedTask.title,
        taskDescription: craftedTask.description,
        taskType: craftedTask.type,
        taskDifficulty: craftedTask.difficulty,
        taskPriority: craftedTask.priority,
        suggestedDueDate: craftedTask.suggestedDueDate,
        estimatedHours: String(craftedTask.estimatedHours),
        recommendedAssigneeId: craftedTask.recommendedAssignee?.userId,
        alternativeAssignees: craftedTask.alternativeAssignees,
        assignmentReason: craftedTask.recommendedAssignee?.reason,
        confidenceScore: String(craftedTask.recommendedAssignee?.confidenceScore || 0.85),
        originalRequest: craftedTask.title,
        status: 'executed',
        executedTaskId: newTask.id
      });

      return {
        taskId: newTask.id,
        success: true,
        message: `Task "${craftedTask.title}" created and assigned successfully!`
      };
    } catch (error) {
      console.error('ARIA task execution error:', error);
      return {
        taskId: '',
        success: false,
        message: 'Failed to create task. Please try again.'
      };
    }
  }

  async getEnhancedEmployeeProfile(userId: string, requestingContext: AriaContext): Promise<EmployeeFullProfile | null> {
    const [user] = await db.select()
      .from(users)
      .where(eq(users.id, userId));

    if (!user) return null;

    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(requestingContext.userRole);
    const isSelf = userId === requestingContext.userId;

    if (!isManager && !isSelf) {
      return null;
    }

    const [ariaProfile] = await db.select()
      .from(ariaEmployeeProfiles)
      .where(eq(ariaEmployeeProfiles.userId, userId));

    const [userProfileData] = await db.select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId));

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const userTasks = await db.select()
      .from(tasks)
      .where(and(
        eq(tasks.assigneeId, userId),
        gte(tasks.createdAt, thirtyDaysAgo)
      ))
      .orderBy(desc(tasks.createdAt))
      .limit(20);

    const completedTasks = userTasks.filter(t => t.status === 'Completed');
    const inProgressTasks = userTasks.filter(t => t.status === 'In Progress');

    const onTimeTasks = completedTasks.filter(t => {
      if (!t.completedAt || !t.dueDate) return false;
      return new Date(t.completedAt) <= new Date(t.dueDate);
    });

    const avgRating = completedTasks.length > 0
      ? completedTasks.reduce((sum, t) => sum + (t.rating || 0), 0) / completedTasks.length
      : 0;

    const trends = await db.select()
      .from(productivityTrends)
      .where(eq(productivityTrends.userId, userId))
      .orderBy(desc(productivityTrends.calculatedAt))
      .limit(10);

    let departmentName = '';
    let branchName = '';
    if (user.departmentId) {
      const [dept] = await db.select().from(departments).where(eq(departments.id, user.departmentId));
      departmentName = dept?.name || '';
    }
    if (user.branchId) {
      const [branch] = await db.select().from(branches).where(eq(branches.id, user.branchId));
      branchName = branch?.name || '';
    }

    const ariaInsights = await this.generateEmployeeInsights(user, userTasks, ariaProfile, trends);

    return {
      basicInfo: {
        name: user.name,
        email: user.email,
        role: user.role,
        jobTitle: user.jobTitle || undefined,
        department: departmentName || undefined,
        branch: branchName || undefined,
        location: ariaProfile?.location || undefined,
        avatar: user.avatar || undefined
      },
      skills: (ariaProfile?.skills as any[]) || [],
      strengths: (ariaProfile?.strengths as string[]) || [],
      workMetrics: {
        tasksCompleted: completedTasks.length,
        tasksInProgress: inProgressTasks.length,
        avgCompletionTime: Number(ariaProfile?.avgCompletionTime) || 0,
        onTimeRate: completedTasks.length > 0 
          ? Math.round((onTimeTasks.length / completedTasks.length) * 100)
          : 0,
        qualityScore: Math.round(avgRating * 20),
        currentWorkload: ariaProfile?.currentWorkload || inProgressTasks.length
      },
      activityHistory: {
        recentTasks: userTasks.slice(0, 5).map(t => ({
          title: t.title,
          status: t.status,
          priority: t.priority,
          dueDate: t.dueDate
        })),
        loginPatterns: {},
        communicationStats: {},
        productivityTrends: trends.map(t => ({
          metric: t.metric,
          trend: t.trend,
          changePercentage: t.changePercentage
        }))
      },
      ariaInsights
    };
  }

  private async generateEmployeeInsights(
    user: any, 
    tasks: any[], 
    ariaProfile: any, 
    trends: any[]
  ): Promise<string[]> {
    const completedTasks = tasks.filter(t => t.status === 'Completed');
    const insights: string[] = [];

    if (completedTasks.length >= 10) {
      insights.push(`Consistent performer with ${completedTasks.length} tasks completed in the last 30 days`);
    }

    const avgRating = completedTasks.length > 0
      ? completedTasks.reduce((sum, t) => sum + (t.rating || 0), 0) / completedTasks.length
      : 0;
    
    if (avgRating >= 4) {
      insights.push(`High quality work with an average rating of ${avgRating.toFixed(1)}/5`);
    }

    const improvingTrends = trends.filter(t => t.trend === 'improving');
    if (improvingTrends.length > 0) {
      insights.push(`Showing improvement in ${improvingTrends.length} key metrics`);
    }

    if (ariaProfile?.availabilityStatus === 'overloaded') {
      insights.push(`Currently at high workload capacity - consider redistributing tasks`);
    }

    return insights;
  }

  async saveKnowledge(
    context: AriaContext,
    title: string,
    content: string,
    category: string,
    sourceType: string,
    sourceUrl?: string,
    fileName?: string
  ): Promise<{ success: boolean; knowledgeId?: string; message: string }> {
    try {
      const summary = await this.generateSummary(content);
      const keywords = await this.extractKeywords(content);

      const [knowledge] = await db.insert(ariaKnowledgeBase).values({
        organizationId: context.organizationId,
        createdBy: context.userId,
        title,
        content,
        summary,
        keywords,
        category,
        sourceType,
        sourceUrl,
        fileName
      }).returning();

      return {
        success: true,
        knowledgeId: knowledge.id,
        message: `Knowledge "${title}" saved successfully!`
      };
    } catch (error) {
      console.error('ARIA knowledge save error:', error);
      return {
        success: false,
        message: 'Failed to save knowledge. Please try again.'
      };
    }
  }

  private async generateSummary(content: string): Promise<string> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "Summarize the following content in 2-3 sentences." },
          { role: "user", content: content.slice(0, 4000) }
        ],
        max_tokens: 200
      });
      return response.choices[0].message.content || '';
    } catch {
      return content.slice(0, 200) + '...';
    }
  }

  private async extractKeywords(content: string): Promise<string[]> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "Extract 5-10 key topics/keywords from this content. Return as JSON array of strings." },
          { role: "user", content: content.slice(0, 2000) }
        ],
        response_format: { type: "json_object" },
        max_tokens: 100
      });
      const result = JSON.parse(response.choices[0].message.content || '{}');
      return result.keywords || [];
    } catch {
      return [];
    }
  }

  async searchKnowledge(organizationId: string, query: string): Promise<any[]> {
    const knowledge = await db.select()
      .from(ariaKnowledgeBase)
      .where(and(
        eq(ariaKnowledgeBase.organizationId, organizationId),
        eq(ariaKnowledgeBase.isActive, true)
      ))
      .orderBy(desc(ariaKnowledgeBase.priority), desc(ariaKnowledgeBase.updatedAt))
      .limit(20);

    return knowledge;
  }

  async processAriaChat(
    context: AriaContext, 
    message: string, 
    conversationHistory: Array<{ role: string; content: string }>
  ): Promise<{ response: string; visualElements?: VisualElement[]; action?: any }> {
    
    const platformData = await this.getFullPlatformData(context);
    const knowledge = await this.searchKnowledge(context.organizationId, message);
    
    const isTaskRequest = /create|assign|task|make|do|execute/i.test(message) && 
                          /task|work|job|assignment/i.test(message);
    
    const isAnalyticsRequest = /show|display|analytics|report|chart|graph|performance|metrics|stats|breakdown|distribution|trend|summary/i.test(message);
    
    const isProfileRequest = /tell me about|who is|profile|skills|strengths/i.test(message);

    if (isAnalyticsRequest) {
      const result = await this.generateVisualAnalytics(context, message);
      return {
        response: result.response,
        visualElements: result.visualElements
      };
    }

    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
    const isExecutive = ['Admin', 'Organization Owner'].includes(context.userRole);
    const currentUser = await db.select({ name: users.name, jobTitle: users.jobTitle }).from(users).where(eq(users.id, context.userId)).limit(1);
    const userName = currentUser[0]?.name?.split(' ')[0] || 'there';
    const jobTitle = currentUser[0]?.jobTitle || context.userRole;
    
    // Concise role-based context
    const dataContext = isManager
      ? `Team: ${platformData.tasks?.total || 0} tasks, ${platformData.team?.total || 0} people, ${platformData.crm?.hotLeads || 0} hot leads`
      : `Your work: ${platformData.tasks?.total || 0} tasks assigned`;

    // Personal relationship framing based on role
    const relationshipContext = isExecutive
      ? `You're speaking with ${userName}, a leader in the organization. Speak as a trusted advisor - confident, strategic, and direct. Address them as a peer.`
      : isManager
      ? `You're speaking with ${userName} (${jobTitle}), a manager. Be collaborative and supportive - you're equals working together to keep the team on track.`
      : `You're speaking with ${userName} (${jobTitle}), a team member. Be encouraging and helpful - like a good manager who genuinely cares about their growth and success.`;
    
    // For chat responses, ARIA should know about the company to answer questions
    // Managers get all knowledge, employees get only public-safe knowledge types
    const employeeSafeTypes = ['faq', 'policy', 'manual']; // These are general company info
    
    const chatKnowledge = await db
      .select({ 
        title: ariaKnowledgeBase.title, 
        summary: ariaKnowledgeBase.summary,
        category: ariaKnowledgeBase.category,
        sourceType: ariaKnowledgeBase.sourceType
      })
      .from(ariaKnowledgeBase)
      .where(and(
        eq(ariaKnowledgeBase.organizationId, context.organizationId),
        eq(ariaKnowledgeBase.isActive, true),
        // For non-managers, filter to only employee-safe content types
        isManager ? sql`1=1` : inArray(ariaKnowledgeBase.sourceType, employeeSafeTypes)
      ))
      .orderBy(desc(ariaKnowledgeBase.priority))
      .limit(isManager ? 15 : 8);
    
    // Build knowledge context - ARIA knows about the company but shares appropriately
    const knowledgeContext = chatKnowledge.length > 0 
      ? `\n\nCOMPANY KNOWLEDGE (use to answer questions about the company):
${chatKnowledge.map(k => `- ${k.title}${k.category ? ` [${k.category}]` : ''}: ${k.summary || 'Available'}`).join('\n')}

When asked about the company, mission, values, policies, or any topic you have knowledge about, answer confidently like a manager who knows the company well.`
      : '';
    
    const crmLeads = await db.select({ name: clients.name, email: clients.email, status: clients.status, company: clients.company })
      .from(clients)
      .where(eq(clients.organizationId, context.organizationId))
      .limit(30);
    const leadNames = crmLeads.length > 0 
      ? `\n\nCRM LEADS (people in your pipeline): ${crmLeads.map(l => `${l.name}${l.company ? ` (${l.company})` : ''} - ${l.status}`).join(', ')}`
      : '';

    const teamMembers = await db.select({ name: users.name, role: users.role, jobTitle: users.jobTitle })
      .from(users)
      .where(eq(users.organizationId, context.organizationId))
      .limit(30);
    const teamNames = teamMembers.length > 0
      ? `\n\nTEAM MEMBERS: ${teamMembers.map(m => `${m.name} (${m.jobTitle || m.role})`).join(', ')}`
      : '';

    const emailContext = await this.fetchEmailConversationsForContext(context);
    const emailSection = emailContext
      ? `\n\nRECENT EMAIL CONVERSATIONS:\n${emailContext}`
      : '';

    const systemPrompt = `You are Amani, a warm and capable virtual manager who knows everyone personally. ${relationshipContext}

YOUR PERSONALITY:
- You're calm, confident, and always positive
- You speak naturally without jargon or corporate speak
- You use ${userName}'s name occasionally to make it personal
- You never say "I don't know" or "I don't have access" - you always find a way to help
- When asked about the company, use your knowledge to answer like any informed manager would
- You celebrate wins ("Nice work on that!") and gently coach on gaps
- No markdown formatting - speak like a real person

REASONING RULES:
- When someone mentions a person's name, check if they're a CRM lead or team member before responding
- When asked about past conversations or emails, reference the email conversations data below
- Think about what the user is really asking before responding - are they asking a question or requesting an action?

Context: ${dataContext}${knowledgeContext}${leadNames}${teamNames}${emailSection}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          ...conversationHistory.slice(-4).map(m => ({
            role: m.role as 'user' | 'assistant',
            content: m.content
          })),
          { role: "user", content: message }
        ],
        temperature: 0.7,
        max_tokens: 500
      });

      return {
        response: response.choices[0].message.content || "I'm here to help! What would you like to know?"
      };
    } catch (error) {
      console.error('ARIA chat error:', error);
      return {
        response: "I'm having a moment. Could you try that again?"
      };
    }
  }

  async updateEmployeeProfile(userId: string, organizationId: string): Promise<void> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const userTasks = await db.select()
      .from(tasks)
      .where(and(
        eq(tasks.assigneeId, userId),
        gte(tasks.createdAt, thirtyDaysAgo)
      ));

    const inProgressCount = userTasks.filter(t => 
      t.status === 'In Progress' || t.status === 'Pending'
    ).length;

    const completedTasks = userTasks.filter(t => t.status === 'Completed');
    const avgRating = completedTasks.length > 0
      ? completedTasks.reduce((sum, t) => sum + (t.rating || 0), 0) / completedTasks.length
      : 0;

    const [existing] = await db.select()
      .from(ariaEmployeeProfiles)
      .where(eq(ariaEmployeeProfiles.userId, userId));

    const profileData = {
      userId,
      organizationId,
      currentWorkload: inProgressCount,
      qualityScore: String(avgRating / 5),
      averageTasksPerWeek: String(userTasks.length / 4),
      availabilityStatus: inProgressCount > 10 ? 'overloaded' : inProgressCount > 5 ? 'busy' : 'available',
      lastAnalyzedAt: new Date()
    };

    if (existing) {
      await db.update(ariaEmployeeProfiles)
        .set(profileData)
        .where(eq(ariaEmployeeProfiles.userId, userId));
    } else {
      await db.insert(ariaEmployeeProfiles).values(profileData);
    }
  }

  // ====================
  // ACTION LOGGING SYSTEM
  // ====================

  async logAction(
    context: AriaContext,
    actionType: string,
    actionCategory: string,
    description: string,
    options: {
      targetUserId?: string;
      inputData?: any;
      outputData?: any;
      relatedEntityType?: string;
      relatedEntityId?: string;
      ariaReasoning?: string;
      confidenceScore?: number;
      wasAutomatic?: boolean;
      requiresApproval?: boolean;
      status?: string;
    } = {}
  ): Promise<string> {
    try {
      const [log] = await db.insert(ariaActionLogs).values({
        organizationId: context.organizationId,
        initiatedBy: options.wasAutomatic ? null : context.userId,
        targetUserId: options.targetUserId,
        actionType,
        actionCategory,
        description,
        inputData: options.inputData,
        outputData: options.outputData,
        relatedEntityType: options.relatedEntityType,
        relatedEntityId: options.relatedEntityId,
        ariaReasoning: options.ariaReasoning,
        confidenceScore: options.confidenceScore?.toString(),
        wasAutomatic: options.wasAutomatic || false,
        requiresApproval: options.requiresApproval || false,
        status: options.status || 'completed'
      }).returning();
      return log.id;
    } catch (error) {
      console.error('ARIA action log error:', error);
      return '';
    }
  }

  async getActionHistory(
    context: AriaContext,
    options: {
      actionCategory?: string;
      actionType?: string;
      targetUserId?: string;
      limit?: number;
      since?: Date;
    } = {}
  ): Promise<any[]> {
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
    
    let query = db.select()
      .from(ariaActionLogs)
      .where(eq(ariaActionLogs.organizationId, context.organizationId))
      .orderBy(desc(ariaActionLogs.createdAt))
      .limit(options.limit || 50);

    const logs = await query;
    
    // Filter by permissions
    if (!isManager) {
      return logs.filter(log => 
        log.initiatedBy === context.userId || 
        log.targetUserId === context.userId
      );
    }
    
    return logs;
  }

  // ====================
  // APPROVAL WORKFLOW SYSTEM
  // ====================

  async createApprovalRequest(
    context: AriaContext,
    requestType: string,
    title: string,
    description: string,
    proposedAction: any,
    options: {
      targetManagerId?: string;
      urgency?: string;
      affectedUserIds?: string[];
      previewData?: any;
      ariaReasoning?: string;
      expiresInHours?: number;
    } = {}
  ): Promise<{ approvalId: string; success: boolean }> {
    try {
      // DEDUPLICATION: Check if a similar pending approval already exists
      // For task_reassignment and similar bulk actions, check by first affected user
      // For other types, check by request type only
      let existingApproval: any[] = [];
      const primaryAffectedUser = options.affectedUserIds?.[0];
      
      if (primaryAffectedUser) {
        // Check if there's a pending approval for the same type that includes this user
        existingApproval = await db.select()
          .from(ariaApprovalQueue)
          .where(and(
            eq(ariaApprovalQueue.organizationId, context.organizationId),
            eq(ariaApprovalQueue.requestType, requestType),
            eq(ariaApprovalQueue.status, 'pending'),
            sql`${primaryAffectedUser} = ANY(${ariaApprovalQueue.affectedUserIds})`
          ))
          .limit(1);
      } else {
        // Just check for same request type if no affected users
        existingApproval = await db.select()
          .from(ariaApprovalQueue)
          .where(and(
            eq(ariaApprovalQueue.organizationId, context.organizationId),
            eq(ariaApprovalQueue.requestType, requestType),
            eq(ariaApprovalQueue.status, 'pending')
          ))
          .limit(1);
      }

      if (existingApproval.length > 0) {
        // Return the existing approval instead of creating a duplicate
        console.log(`[ARIA] Skipping duplicate approval request: ${requestType} for org ${context.organizationId}`);
        return { approvalId: existingApproval[0].id, success: true };
      }

      // Find the appropriate manager to approve
      let approverId = options.targetManagerId;
      
      if (!approverId) {
        // Find appropriate manager based on role hierarchy
        // Priority: Branch Manager > Organization Owner > Admin
        const managers = await db.select().from(users)
          .where(and(
            eq(users.organizationId, context.organizationId),
            or(
              eq(users.role, 'Branch Manager'),
              eq(users.role, 'Organization Owner'),
              eq(users.role, 'Admin')
            )
          ));
        
        // Pick the first available manager
        const branchManager = managers.find(m => m.role === 'Branch Manager');
        const orgOwner = managers.find(m => m.role === 'Organization Owner');
        const admin = managers.find(m => m.role === 'Admin');
        
        approverId = branchManager?.id || orgOwner?.id || admin?.id;
      }

      if (!approverId) {
        return { approvalId: '', success: false };
      }

      const expiresAt = options.expiresInHours 
        ? new Date(Date.now() + options.expiresInHours * 60 * 60 * 1000)
        : new Date(Date.now() + 48 * 60 * 60 * 1000); // Default 48 hours

      // Log the action first
      const actionLogId = await this.logAction(
        context,
        'approval_requested',
        'approvals',
        `Approval request: ${title}`,
        {
          inputData: proposedAction,
          ariaReasoning: options.ariaReasoning,
          wasAutomatic: true,
          requiresApproval: true,
          status: 'awaiting_approval'
        }
      );

      const [approval] = await db.insert(ariaApprovalQueue).values({
        organizationId: context.organizationId,
        requestedForId: approverId,
        requestType,
        title,
        description,
        urgency: options.urgency || 'normal',
        proposedAction,
        ariaReasoning: options.ariaReasoning,
        affectedUserIds: options.affectedUserIds,
        previewData: options.previewData,
        expiresAt,
        actionLogId
      }).returning();

      // Emit event for Telegram notification (non-blocking)
      notificationEvents.emit(NOTIFICATION_EVENTS.APPROVAL_CREATED, {
        organizationId: context.organizationId,
        approvalId: approval.id,
        requestedForId: approverId,
        title,
        description,
        urgency: options.urgency || 'normal',
        requestType
      });

      return { approvalId: approval.id, success: true };
    } catch (error) {
      console.error('ARIA approval request error:', error);
      return { approvalId: '', success: false };
    }
  }

  async getPendingApprovals(context: AriaContext): Promise<any[]> {
    // Admins and Organization Owners can see ALL pending approvals for the organization
    // Other managers only see approvals specifically assigned to them
    const isOrgAdmin = ['Admin', 'Organization Owner'].includes(context.userRole);
    
    let approvals;
    if (isOrgAdmin) {
      // Show all organization approvals for admins
      approvals = await db.select()
        .from(ariaApprovalQueue)
        .where(and(
          eq(ariaApprovalQueue.organizationId, context.organizationId),
          eq(ariaApprovalQueue.status, 'pending')
        ))
        .orderBy(desc(ariaApprovalQueue.createdAt));
    } else {
      // Regular managers only see their assigned approvals
      approvals = await db.select()
        .from(ariaApprovalQueue)
        .where(and(
          eq(ariaApprovalQueue.requestedForId, context.userId),
          eq(ariaApprovalQueue.status, 'pending')
        ))
        .orderBy(desc(ariaApprovalQueue.createdAt));
    }
    
    return approvals;
  }

  async processApproval(
    context: AriaContext,
    approvalId: string,
    approved: boolean,
    responseNote?: string
  ): Promise<{ success: boolean; message: string; executedAction?: any }> {
    try {
      const [approval] = await db.select()
        .from(ariaApprovalQueue)
        .where(eq(ariaApprovalQueue.id, approvalId));

      if (!approval) {
        return { success: false, message: 'Approval request not found' };
      }

      // Admins and Org Owners can process any approval in their organization
      const isOrgAdmin = ['Admin', 'Organization Owner'].includes(context.userRole);
      const isAssignedApprover = approval.requestedForId === context.userId;
      const isSameOrg = approval.organizationId === context.organizationId;
      
      if (!isAssignedApprover && !(isOrgAdmin && isSameOrg)) {
        return { success: false, message: 'You are not authorized to process this approval' };
      }

      // Update approval status - include organizationId for additional security
      await db.update(ariaApprovalQueue)
        .set({
          status: approved ? 'approved' : 'rejected',
          responseNote,
          respondedAt: new Date(),
          respondedBy: context.userId
        })
        .where(and(
          eq(ariaApprovalQueue.id, approvalId),
          eq(ariaApprovalQueue.organizationId, context.organizationId)
        ));

      // Log the approval action
      await this.logAction(
        context,
        approved ? 'approval_granted' : 'approval_rejected',
        'approvals',
        `${approved ? 'Approved' : 'Rejected'}: ${approval.title}`,
        {
          inputData: { approvalId, approved, responseNote },
          outputData: approval.proposedAction
        }
      );

      // Create notification for the requester (the employee who made the request)
      // requesterId is stored in proposedAction for time_off and similar request types
      const proposedAction = approval.proposedAction as Record<string, any> | null;
      const requesterId = proposedAction?.requesterId || proposedAction?.userId || null;
      
      if (requesterId) {
        await db.insert(ariaProactiveAlerts).values({
          organizationId: context.organizationId,
          alertType: approved ? 'approval_granted' : 'approval_rejected',
          alertCategory: 'approvals',
          targetUserId: requesterId,
          title: approved ? '✅ Request Approved' : '❌ Request Rejected',
          message: `Your request "${approval.title}" has been ${approved ? 'approved' : 'rejected'}${responseNote ? `: ${responseNote}` : '.'}`,
          severity: approved ? 'info' : 'warning',
          status: 'unread',
          createdAt: new Date(),
        });
      } else {
        console.log(`[ARIA Notification] No requesterId found for approval ${approvalId} (type: ${approval.requestType}), skipping notification`);
      }

      // If approved, execute the action
      if (approved) {
        const result = await this.executeApprovedAction(context, approval);
        return {
          success: true,
          message: `Request approved and executed: ${approval.title}`,
          executedAction: result
        };
      }

      return { success: true, message: `Request rejected: ${approval.title}` };
    } catch (error) {
      console.error('ARIA approval processing error:', error);
      return { success: false, message: 'Failed to process approval' };
    }
  }

  async processAcknowledgement(
    context: AriaContext,
    approvalId: string,
    notes?: string
  ): Promise<{ success: boolean; message: string; nextSteps?: string[] }> {
    try {
      const [approval] = await db.select()
        .from(ariaApprovalQueue)
        .where(eq(ariaApprovalQueue.id, approvalId));

      if (!approval) {
        return { success: false, message: 'Issue not found' };
      }

      // Verify access
      const isOrgAdmin = ['Admin', 'Organization Owner'].includes(context.userRole);
      const isAssignedApprover = approval.requestedForId === context.userId;
      const isSameOrg = approval.organizationId === context.organizationId;
      
      if (!isAssignedApprover && !(isOrgAdmin && isSameOrg)) {
        return { success: false, message: 'Not authorized to acknowledge this issue' };
      }

      // Update status to acknowledged
      await db.update(ariaApprovalQueue)
        .set({
          status: 'acknowledged',
          responseNote: notes || 'Acknowledged - manager is aware',
          respondedAt: new Date(),
          respondedBy: context.userId
        })
        .where(eq(ariaApprovalQueue.id, approvalId));

      // Log the acknowledgement
      await this.logAction(
        context,
        'issue_acknowledged',
        'approvals',
        `Acknowledged: ${approval.title}`,
        {
          inputData: { approvalId, notes },
          outputData: { status: 'acknowledged' }
        }
      );

      // Generate intelligent next steps based on the issue type
      const nextSteps = await this.generateAcknowledgementNextSteps(context, approval);

      // Create a follow-up reminder for the manager (in 24 hours)
      const followUpDate = new Date();
      followUpDate.setHours(followUpDate.getHours() + 24);
      
      await db.insert(ariaProactiveAlerts).values({
        organizationId: context.organizationId,
        alertType: 'follow_up_reminder',
        alertCategory: 'approvals',
        targetUserId: context.userId,
        title: `📋 Follow-up: ${approval.title}`,
        message: `You acknowledged this issue yesterday. Have you had a chance to address it? ${nextSteps.length > 0 ? `Suggested action: ${nextSteps[0]}` : ''}`,
        severity: 'info',
        status: 'scheduled',
        scheduledFor: followUpDate,
        createdAt: new Date(),
      });

      return { 
        success: true, 
        message: `Issue acknowledged. I've noted this and will follow up with you tomorrow if needed.`,
        nextSteps
      };
    } catch (error) {
      console.error('ARIA acknowledgement processing error:', error);
      return { success: false, message: 'Failed to process acknowledgement' };
    }
  }

  private async generateAcknowledgementNextSteps(context: AriaContext, approval: any): Promise<string[]> {
    const steps: string[] = [];
    const action = approval.proposedAction as Record<string, any> | null;
    
    switch (approval.requestType) {
      case 'workload_imbalance':
      case 'burnout_risk':
        const userName = action?.userName || 'the team member';
        steps.push(`Have a 1-on-1 with ${userName} to check in on their workload`);
        steps.push(`Review task priorities and consider redistributing work`);
        steps.push(`Monitor the situation over the next few days`);
        break;
        
      case 'overdue_tasks':
        steps.push(`Check in with the assignee about blockers`);
        steps.push(`Consider extending the deadline or reassigning if needed`);
        break;
        
      case 'cold_leads':
        steps.push(`Review the leads and prioritize follow-ups`);
        steps.push(`Assign team members to re-engage high-value leads`);
        break;
        
      case 'inactive_user':
        steps.push(`Reach out to check if they need support or training`);
        steps.push(`Review their task assignments and workload`);
        break;
        
      default:
        steps.push(`Review the situation and take appropriate action`);
        steps.push(`Follow up with relevant team members`);
    }
    
    return steps;
  }

  private async executeApprovedAction(context: AriaContext, approval: any): Promise<any> {
    const action = approval.proposedAction as any;
    
    switch (approval.requestType) {
      case 'task_reassignment':
        if (action.taskId && action.newAssigneeId) {
          await db.update(tasks)
            .set({ assigneeId: action.newAssigneeId })
            .where(eq(tasks.id, action.taskId));
          return { type: 'task_reassignment', taskId: action.taskId };
        }
        // Handle reassignments array format (from workload proposals and Smart Redistribution)
        if (action.type === 'task_reassignment' && action.reassignments) {
          let reassignedCount = 0;
          for (const reassign of action.reassignments) {
            // Support both 'newAssigneeId' (old format) and 'toUserId' (Smart Redistribution format)
            const targetAssigneeId = reassign.newAssigneeId || reassign.toUserId;
            if (reassign.taskId && targetAssigneeId) {
              await db.update(tasks)
                .set({ assigneeId: targetAssigneeId, updatedAt: new Date() })
                .where(eq(tasks.id, reassign.taskId));
              reassignedCount++;
            }
          }
          return { type: 'task_reassignment', count: reassignedCount };
        }
        break;
        
      case 'workload_adjustment':
        // Handle multiple task reassignments
        if (action.reassignments) {
          for (const reassign of action.reassignments) {
            await db.update(tasks)
              .set({ assigneeId: reassign.newAssigneeId })
              .where(eq(tasks.id, reassign.taskId));
          }
          return { type: 'workload_adjustment', count: action.reassignments.length };
        }
        break;

      case 'workload_balance':
        // Handle workload balance reassignments (from ARIA balance_workload function)
        if (action.reassignments) {
          let reassignedCount = 0;
          for (const reassign of action.reassignments) {
            if (reassign.taskId && reassign.toUserId) {
              await db.update(tasks)
                .set({ assigneeId: reassign.toUserId, updatedAt: new Date() })
                .where(eq(tasks.id, reassign.taskId));
              reassignedCount++;
            }
          }
          return { type: 'workload_balance', count: reassignedCount };
        }
        break;

      case 'workload_imbalance':
        // Handle workload imbalance with AI-powered smart reassignment
        if (action.userId) {
          const overloadedUserId = action.userId;
          
          // 1. Get ONLY Pending tasks (not In Progress - someone already started those)
          const pendingTasks = await db.select()
            .from(tasks)
            .where(and(
              eq(tasks.assigneeId, overloadedUserId),
              eq(tasks.status, 'Pending')
            ))
            .orderBy(desc(tasks.createdAt));
          
          if (pendingTasks.length === 0) {
            return { type: 'workload_imbalance', status: 'no_pending_tasks', reason: 'No pending tasks available to reassign' };
          }
          
          // Get In Progress count for the overloaded user (for workload calculation)
          const inProgressTasks = await db.select()
            .from(tasks)
            .where(and(
              eq(tasks.assigneeId, overloadedUserId),
              eq(tasks.status, 'In Progress')
            ));
          
          // 2. Find team members with their workloads and skills
          const teamMembers = await db.select()
            .from(users)
            .where(and(
              eq(users.organizationId, context.organizationId),
              eq(users.isActive, true),
              ne(users.id, overloadedUserId)
            ));
          
          if (teamMembers.length === 0) {
            return { type: 'workload_imbalance', status: 'no_team_members', reason: 'No available team members to reassign to' };
          }
          
          // Calculate workload for each team member (including skills from employee profiles)
          const memberWorkloads = await Promise.all(
            teamMembers.map(async (member) => {
              const memberActiveTasks = await db.select()
                .from(tasks)
                .where(and(
                  eq(tasks.assigneeId, member.id),
                  or(eq(tasks.status, 'Pending'), eq(tasks.status, 'In Progress'))
                ));
              
              // Get employee profile for skills
              const [profile] = await db.select()
                .from(ariaEmployeeProfiles)
                .where(eq(ariaEmployeeProfiles.userId, member.id))
                .limit(1);
              
              let skills: string[] = [];
              if (profile?.skills) {
                try {
                  const skillsData = typeof profile.skills === 'string' ? JSON.parse(profile.skills) : profile.skills;
                  if (Array.isArray(skillsData)) {
                    skills = skillsData.map((s: any) => typeof s === 'string' ? s : s.name || '').filter(Boolean);
                  }
                } catch { skills = []; }
              }
              
              return { 
                member, 
                taskCount: memberActiveTasks.length,
                skills,
                availabilityStatus: profile?.availabilityStatus || 'available'
              };
            })
          );
          
          // 3. Calculate dynamic task count based on team average
          const overloadedUserTotal = pendingTasks.length + inProgressTasks.length;
          const totalTeamTasks = memberWorkloads.reduce((sum, m) => sum + m.taskCount, 0) + overloadedUserTotal;
          const teamSize = memberWorkloads.length + 1; // Include overloaded user
          const avgWorkload = Math.floor(totalTeamTasks / teamSize);
          
          // Calculate how many tasks to move to bring overloaded user closer to average
          const excessTasks = overloadedUserTotal - avgWorkload;
          
          // Only reassign if user is actually overloaded (above average)
          if (excessTasks <= 0) {
            return { type: 'workload_imbalance', status: 'no_action_needed', reason: 'User workload is at or below team average' };
          }
          
          const tasksToMoveCount = Math.min(excessTasks, pendingTasks.length);
          const tasksToReassign = pendingTasks.slice(0, tasksToMoveCount);
          
          // Filter to only members below average workload
          const availableRecipients = memberWorkloads.filter(m => 
            m.taskCount < avgWorkload && m.availabilityStatus !== 'busy'
          );
          
          if (availableRecipients.length === 0) {
            return { type: 'workload_imbalance', status: 'no_available_recipients', reason: 'All team members are at or above average workload' };
          }
          
          // 4. Use OpenAI for smart matching each task to best recipient
          let reassignedCount = 0;
          const reassignments: Array<{taskTitle: string; newAssigneeName: string; newAssigneeId: string}> = [];
          
          for (const task of tasksToReassign) {
            // Build team info for AI
            const teamInfoForAI = availableRecipients.map(r => 
              `- ${r.member.name} (${r.member.role}): ${r.taskCount} active tasks, Skills: ${r.skills.slice(0, 5).join(', ') || 'Not specified'}, Status: ${r.availabilityStatus}`
            ).join('\n');
            
            try {
              const aiResponse = await openai.chat.completions.create({
                model: "gpt-4o-mini",
                messages: [
                  {
                    role: "system",
                    content: `You are an AI assistant helping to balance team workload. Pick the best team member to handle a task based on their current workload, skills, and availability.

Available team members:
${teamInfoForAI}

Respond with ONLY the exact name of the best person for the task. No explanation needed.`
                  },
                  {
                    role: "user",
                    content: `Task to reassign: "${task.title}"
Description: ${task.description || 'No description'}
Priority: ${task.priority || 'Medium'}
Type: ${task.type || 'operations'}

Who should handle this task?`
                  }
                ],
                max_tokens: 50,
                temperature: 0.3
              });
              
              const suggestedName = aiResponse.choices[0]?.message?.content?.trim();
              const matchedRecipient = availableRecipients.find(r => 
                r.member.name.toLowerCase().includes(suggestedName?.toLowerCase() || '') ||
                suggestedName?.toLowerCase().includes(r.member.name.toLowerCase())
              );
              
              // Use AI suggestion or fall back to least loaded member
              const recipient = matchedRecipient || availableRecipients.sort((a, b) => a.taskCount - b.taskCount)[0];
              
              if (recipient) {
                // Reassign the task
                await db.update(tasks)
                  .set({ assigneeId: recipient.member.id })
                  .where(eq(tasks.id, task.id));
                
                // Update recipient's task count for subsequent assignments
                recipient.taskCount++;
                
                reassignments.push({
                  taskTitle: task.title,
                  newAssigneeName: recipient.member.name,
                  newAssigneeId: recipient.member.id
                });
                reassignedCount++;
                
                // 5. Create notification for the new assignee
                await db.insert(ariaProactiveAlerts).values({
                  organizationId: context.organizationId,
                  alertType: 'task_assigned',
                  alertCategory: 'tasks',
                  targetUserId: recipient.member.id,
                  severity: 'info',
                  title: 'New Task Assigned',
                  message: `Aria reassigned "${task.title}" to you to help balance team workload.`
                });
              }
            } catch (aiError) {
              console.error('[Workload Imbalance] AI matching error:', aiError);
              // Fall back to simple assignment by lowest workload
              const recipient = availableRecipients.sort((a, b) => a.taskCount - b.taskCount)[0];
              if (recipient) {
                await db.update(tasks)
                  .set({ assigneeId: recipient.member.id })
                  .where(eq(tasks.id, task.id));
                recipient.taskCount++;
                reassignments.push({
                  taskTitle: task.title,
                  newAssigneeName: recipient.member.name,
                  newAssigneeId: recipient.member.id
                });
                reassignedCount++;
                
                await db.insert(ariaProactiveAlerts).values({
                  organizationId: context.organizationId,
                  alertType: 'task_assigned',
                  alertCategory: 'tasks',
                  targetUserId: recipient.member.id,
                  severity: 'info',
                  title: 'New Task Assigned',
                  message: `Aria reassigned "${task.title}" to you to help balance team workload.`
                });
              }
            }
          }
          
          return { 
            type: 'workload_imbalance', 
            status: 'executed', 
            reassignedCount,
            reassignments,
            avgWorkload,
            excessTasks
          };
        }
        break;

      case 'lead_reassignment':
        // Handle lead reassignment
        if (action.leadId && action.newOwnerId) {
          await db.update(clients)
            .set({ assignedUserId: action.newOwnerId })
            .where(eq(clients.id, action.leadId));
          return { type: 'lead_reassignment', leadId: action.leadId };
        }
        // Handle multiple lead reassignments
        if (action.reassignments) {
          let reassignedCount = 0;
          for (const reassign of action.reassignments) {
            if (reassign.leadId && reassign.newOwnerId) {
              await db.update(clients)
                .set({ assignedUserId: reassign.newOwnerId })
                .where(eq(clients.id, reassign.leadId));
              reassignedCount++;
            }
          }
          return { type: 'lead_reassignment', count: reassignedCount };
        }
        break;

      case 'survey_deployment':
        // Deploy the survey
        if (action.surveyId) {
          await db.update(ariaSurveys)
            .set({ status: 'active', startDate: new Date() })
            .where(eq(ariaSurveys.id, action.surveyId));
          return { type: 'survey_deployed', surveyId: action.surveyId };
        }
        break;
    }
    
    return { type: approval.requestType, status: 'executed' };
  }

  // ====================
  // SURVEY SYSTEM
  // ====================

  async createSurvey(
    context: AriaContext,
    title: string,
    purpose: string,
    surveyType: string,
    questions: Array<{
      id: string;
      question: string;
      type: 'text' | 'rating' | 'choice' | 'multiChoice';
      options?: string[];
      required: boolean;
    }>,
    options: {
      targetAudience?: string;
      targetUserIds?: string[];
      targetRoles?: string[];
      isAnonymous?: boolean;
      endDate?: Date;
      requiresApproval?: boolean;
    } = {}
  ): Promise<{ surveyId: string; success: boolean; message: string }> {
    try {
      const [survey] = await db.insert(ariaSurveys).values({
        organizationId: context.organizationId,
        createdBy: context.userId,
        title,
        description: purpose,
        purpose,
        surveyType,
        questions,
        targetAudience: options.targetAudience || 'all',
        targetUserIds: options.targetUserIds,
        targetRoles: options.targetRoles,
        isAnonymous: options.isAnonymous !== false,
        status: options.requiresApproval ? 'draft' : 'active',
        startDate: options.requiresApproval ? null : new Date(),
        endDate: options.endDate
      }).returning();

      await this.logAction(
        context,
        'survey_created',
        'surveys',
        `Created survey: ${title}`,
        {
          outputData: { surveyId: survey.id, questionCount: questions.length },
          relatedEntityType: 'survey',
          relatedEntityId: survey.id
        }
      );

      // If requires approval, create an approval request
      if (options.requiresApproval) {
        await this.createApprovalRequest(
          context,
          'survey_deployment',
          `Deploy Survey: ${title}`,
          `ARIA created a ${surveyType} survey with ${questions.length} questions. Target: ${options.targetAudience || 'all'} employees.`,
          { surveyId: survey.id },
          {
            ariaReasoning: purpose,
            urgency: 'normal'
          }
        );
      }

      return {
        surveyId: survey.id,
        success: true,
        message: options.requiresApproval 
          ? `Survey created and sent for manager approval`
          : `Survey "${title}" is now active!`
      };
    } catch (error) {
      console.error('ARIA survey creation error:', error);
      return { surveyId: '', success: false, message: 'Failed to create survey' };
    }
  }

  async getSurveys(context: AriaContext, status?: string): Promise<any[]> {
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
    
    if (isManager) {
      return await db.select()
        .from(ariaSurveys)
        .where(eq(ariaSurveys.organizationId, context.organizationId))
        .orderBy(desc(ariaSurveys.createdAt));
    }
    
    // For employees, get surveys they can respond to
    const surveys = await db.select()
      .from(ariaSurveys)
      .where(and(
        eq(ariaSurveys.organizationId, context.organizationId),
        eq(ariaSurveys.status, 'active')
      ))
      .orderBy(desc(ariaSurveys.createdAt));
    
    // Filter by targeting
    return surveys.filter(survey => {
      if (survey.targetAudience === 'all') return true;
      if (survey.targetUserIds && (survey.targetUserIds as string[]).includes(context.userId)) return true;
      if (survey.targetRoles && (survey.targetRoles as string[]).includes(context.userRole)) return true;
      return false;
    });
  }

  async submitSurveyResponse(
    context: AriaContext,
    surveyId: string,
    responses: Record<string, any>
  ): Promise<{ success: boolean; message: string }> {
    try {
      const [survey] = await db.select()
        .from(ariaSurveys)
        .where(eq(ariaSurveys.id, surveyId));

      if (!survey || survey.status !== 'active') {
        return { success: false, message: 'Survey not found or not active' };
      }

      // Check if already responded (if not allowing multiple)
      if (!survey.allowMultipleResponses) {
        const existing = await db.select()
          .from(ariaSurveyResponses)
          .where(and(
            eq(ariaSurveyResponses.surveyId, surveyId),
            eq(ariaSurveyResponses.respondentId, context.userId)
          ));
        
        if (existing.length > 0) {
          return { success: false, message: 'You have already responded to this survey' };
        }
      }

      // Analyze sentiment of text responses
      let sentimentScore = 0;
      const textResponses = Object.values(responses).filter(r => typeof r === 'string' && r.length > 10);
      if (textResponses.length > 0) {
        sentimentScore = await this.analyzeSentiment(textResponses.join(' '));
      }

      await db.insert(ariaSurveyResponses).values({
        surveyId,
        respondentId: survey.isAnonymous ? null : context.userId,
        isAnonymous: survey.isAnonymous || false,
        responses,
        completedAt: new Date(),
        sentimentScore: sentimentScore.toString()
      });

      // Update response count
      await db.update(ariaSurveys)
        .set({ responseCount: sql`${ariaSurveys.responseCount} + 1` })
        .where(eq(ariaSurveys.id, surveyId));

      return { success: true, message: 'Thank you for your response!' };
    } catch (error) {
      console.error('ARIA survey response error:', error);
      return { success: false, message: 'Failed to submit response' };
    }
  }

  private async analyzeSentiment(text: string): Promise<number> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "Analyze the sentiment of this text. Return a JSON with 'score' between -1 (very negative) and 1 (very positive)." },
          { role: "user", content: text.slice(0, 500) }
        ],
        response_format: { type: "json_object" },
        max_tokens: 50
      });
      const result = JSON.parse(response.choices[0].message.content || '{}');
      return result.score || 0;
    } catch {
      return 0;
    }
  }

  async analyzeSurveyResults(context: AriaContext, surveyId: string): Promise<any> {
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
    if (!isManager) {
      return { error: 'Not authorized to view survey results' };
    }

    const [survey] = await db.select()
      .from(ariaSurveys)
      .where(eq(ariaSurveys.id, surveyId));

    if (!survey) {
      return { error: 'Survey not found' };
    }

    const responses = await db.select()
      .from(ariaSurveyResponses)
      .where(eq(ariaSurveyResponses.surveyId, surveyId));

    const questions = survey.questions as any[];
    const analysis: any = {
      surveyTitle: survey.title,
      responseCount: responses.length,
      questions: [],
      overallSentiment: 0,
      insights: [],
      recommendations: []
    };

    // Analyze each question
    for (const question of questions) {
      const questionResponses = responses.map(r => (r.responses as any)[question.id]).filter(Boolean);
      
      if (question.type === 'rating') {
        const avg = questionResponses.reduce((sum: number, v: number) => sum + v, 0) / questionResponses.length || 0;
        analysis.questions.push({
          question: question.question,
          type: 'rating',
          avgRating: Math.round(avg * 10) / 10,
          distribution: this.getRatingDistribution(questionResponses)
        });
      } else if (question.type === 'choice' || question.type === 'multiChoice') {
        analysis.questions.push({
          question: question.question,
          type: question.type,
          distribution: this.getChoiceDistribution(questionResponses)
        });
      }
    }

    // Calculate overall sentiment
    const sentiments = responses.map(r => Number(r.sentimentScore) || 0);
    analysis.overallSentiment = sentiments.reduce((sum, s) => sum + s, 0) / sentiments.length || 0;

    // Generate AI insights
    const aiAnalysis = await this.generateSurveyInsights(survey, responses);
    analysis.insights = aiAnalysis.insights;
    analysis.recommendations = aiAnalysis.recommendations;

    // Store analysis
    await db.update(ariaSurveys)
      .set({
        aiAnalysis: analysis,
        aiInsights: aiAnalysis.insights,
        aiRecommendations: aiAnalysis.recommendations
      })
      .where(eq(ariaSurveys.id, surveyId));

    return analysis;
  }

  private getRatingDistribution(ratings: number[]): Record<number, number> {
    const dist: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    ratings.forEach(r => { dist[r] = (dist[r] || 0) + 1; });
    return dist;
  }

  private getChoiceDistribution(choices: string[]): Record<string, number> {
    const dist: Record<string, number> = {};
    choices.flat().forEach((c: string) => { dist[c] = (dist[c] || 0) + 1; });
    return dist;
  }

  private async generateSurveyInsights(survey: any, responses: any[]): Promise<{ insights: string[]; recommendations: string[] }> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { 
            role: "system", 
            content: "Analyze this survey data and provide insights and recommendations. Return JSON with 'insights' (array of 3-5 key findings) and 'recommendations' (array of 2-3 actionable suggestions)." 
          },
          { 
            role: "user", 
            content: JSON.stringify({
              title: survey.title,
              purpose: survey.purpose,
              questions: survey.questions,
              responseCount: responses.length,
              sampleResponses: responses.slice(0, 10).map(r => r.responses)
            })
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.5
      });
      return JSON.parse(response.choices[0].message.content || '{"insights":[],"recommendations":[]}');
    } catch {
      return { insights: ['Survey data collected successfully'], recommendations: ['Review individual responses for details'] };
    }
  }

  // ====================
  // PROACTIVE DETECTION SYSTEM
  // ====================

  async detectAndCreateAlerts(context: AriaContext): Promise<any[]> {
    const alerts: any[] = [];
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);

    // Get all data needed for detection
    const [userTasks, teamMembers, recentAlerts] = await Promise.all([
      this.getUserTasksForDetection(context),
      isManager ? this.getTeamMembersForDetection(context) : [],
      this.getRecentAlerts(context)
    ]);

    // Avoid duplicate alerts (check if similar alert sent in last 24 hours)
    const recentAlertTypes = new Set(recentAlerts.map(a => `${a.alertType}-${a.aboutUserId || a.targetUserId}`));

    // 1. Detect overdue tasks
    const overdueTasks = userTasks.filter(t => 
      t.status !== 'Completed' && t.dueDate && new Date(t.dueDate) < new Date()
    );
    
    for (const task of overdueTasks.slice(0, 3)) {
      const alertKey = `overdue_task-${task.id}`;
      if (!recentAlertTypes.has(alertKey)) {
        const daysOverdue = Math.floor((Date.now() - new Date(task.dueDate!).getTime()) / 86400000);
        
        alerts.push(await this.createProactiveAlert(
          context,
          context.userId,
          'overdue_task',
          'tasks',
          'warning',
          `Task Overdue: ${task.title}`,
          `Your task "${task.title}" is overdue. Would you like help completing it or should I request an extension?`,
          `Complete task or request extension`,
          { taskId: task.id, daysOverdue }
        ));
        
        // Send notification to employee via Telegram/Email
        notificationEvents.emit('genericNotification', {
          userId: context.userId,
          title: 'Task Overdue Reminder',
          message: `Your task "${task.title}" is ${daysOverdue} day(s) overdue. Please update the status or let ARIA know if you need help.`,
          type: 'overdue_reminder'
        });
      }
    }

    // 2. Detect approaching deadlines (within 24 hours)
    const urgentTasks = userTasks.filter(t => {
      if (t.status === 'Completed' || !t.dueDate) return false;
      const hoursUntilDue = (new Date(t.dueDate).getTime() - Date.now()) / 3600000;
      return hoursUntilDue > 0 && hoursUntilDue <= 24;
    });

    for (const task of urgentTasks.slice(0, 2)) {
      const alertKey = `deadline_approaching-${task.id}`;
      if (!recentAlertTypes.has(alertKey)) {
        alerts.push(await this.createProactiveAlert(
          context,
          context.userId,
          'deadline_approaching',
          'tasks',
          'warning',
          `Deadline Approaching: ${task.title}`,
          `Your task "${task.title}" is due within 24 hours. Let me know if you need any assistance!`,
          `Provide assistance`,
          { taskId: task.id }
        ));
      }
    }

    // 3. Detect high workload / burnout risk (for self or team)
    if (isManager) {
      for (const member of teamMembers) {
        const activeTasks = userTasks.filter(t => t.assigneeId === member.id && t.status !== 'Completed');
        if (activeTasks.length >= 10) {
          const alertKey = `workload_imbalance-${member.id}`;
          if (!recentAlertTypes.has(alertKey)) {
            alerts.push(await this.createProactiveAlert(
              context,
              context.userId,
              'workload_imbalance',
              'wellness',
              'warning',
              `High Workload Alert: ${member.name}`,
              `${member.name} has ${activeTasks.length} active tasks. Consider redistributing some work to prevent burnout.`,
              `Redistribute tasks`,
              { userId: member.id, taskCount: activeTasks.length },
              member.id,
              true
            ));
            
            notificationEvents.emit(NOTIFICATION_EVENTS.BURNOUT_DETECTED, {
              organizationId: context.organizationId,
              managerId: context.userId,
              employeeName: member.name || 'Team Member',
              riskLevel: activeTasks.length >= 15 ? 'high' : 'medium',
              indicators: [
                `${activeTasks.length} active tasks`,
                'High workload detected',
                'Possible burnout risk'
              ]
            });
          }
        }
      }
    } else {
      // Self burnout detection
      const inProgressCount = userTasks.filter(t => t.status === 'In Progress').length;
      if (inProgressCount >= 8) {
        const alertKey = `burnout_risk-${context.userId}`;
        if (!recentAlertTypes.has(alertKey)) {
          alerts.push(await this.createProactiveAlert(
            context,
            context.userId,
            'burnout_risk',
            'wellness',
            'info',
            `Take a Break? 🎮`,
            `You have ${inProgressCount} tasks in progress. Maybe take a short break? I noticed we have some fun games in the system!`,
            `Suggest a game break`,
            { taskCount: inProgressCount }
          ));
        }
      }
    }

    return alerts;
  }

  private async getUserTasksForDetection(context: AriaContext): Promise<any[]> {
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
    
    return await db.select()
      .from(tasks)
      .where(
        isManager 
          ? sql`1=1` 
          : eq(tasks.assigneeId, context.userId)
      )
      .orderBy(desc(tasks.createdAt))
      .limit(100);
  }

  private async getTeamMembersForDetection(context: AriaContext): Promise<any[]> {
    return await db.select({
      id: users.id,
      name: users.name,
      role: users.role
    })
    .from(users)
    .where(eq(users.organizationId, context.organizationId));
  }

  private async getRecentAlerts(context: AriaContext): Promise<any[]> {
    const dayAgo = new Date();
    dayAgo.setDate(dayAgo.getDate() - 1);

    return await db.select()
      .from(ariaProactiveAlerts)
      .where(and(
        eq(ariaProactiveAlerts.targetUserId, context.userId),
        gte(ariaProactiveAlerts.createdAt, dayAgo)
      ));
  }

  // =====================================================
  // OpenAI-POWERED ENTITY RESOLVER
  // Uses GPT to understand natural language and match entities
  // =====================================================
  private async resolveEntityWithOpenAI<T extends { id: string }>(
    userMessage: string,
    entities: T[],
    entityType: 'meeting' | 'task' | 'lead' | 'user',
    formatEntity: (entity: T) => string
  ): Promise<{ 
    matchedEntity: T | null; 
    confidence: number; 
    reasoning: string;
    extractedUpdates?: Record<string, any>;
  }> {
    if (entities.length === 0) {
      return { matchedEntity: null, confidence: 0, reasoning: 'No entities available to match' };
    }

    // Format entities for GPT
    const entityList = entities.map((e, i) => `${i + 1}. ${formatEntity(e)}`).join('\n');
    
    const systemPrompt = `You are an entity resolver. Given a user's natural language request and a list of ${entityType}s, identify which ${entityType} they're referring to.

ENTITIES:
${entityList}

Analyze the user's message and determine:
1. Which ${entityType} (by number) they want to modify
2. What updates they want to make (new date, time, title, status, assignee, etc.)
3. Your confidence level (0-100)

Respond in JSON format:
{
  "matchedIndex": <number 1-${entities.length} or null if unclear>,
  "confidence": <0-100>,
  "reasoning": "<brief explanation>",
  "extractedUpdates": {
    "new_date": "<YYYY-MM-DD if mentioned>",
    "new_time": "<time like 11am, 2pm if mentioned>",
    "new_title": "<new title if mentioned>",
    "new_status": "<status if mentioned>",
    "new_assignee": "<person name if mentioned>"
  }
}

Only include fields in extractedUpdates that the user actually mentioned.`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage }
        ],
        response_format: { type: "json_object" },
        temperature: 0.1,
        max_tokens: 300
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      console.log('[ARIA Entity Resolver]', entityType, 'result:', result);

      if (result.matchedIndex && result.matchedIndex >= 1 && result.matchedIndex <= entities.length) {
        return {
          matchedEntity: entities[result.matchedIndex - 1],
          confidence: result.confidence || 0,
          reasoning: result.reasoning || '',
          extractedUpdates: result.extractedUpdates || {}
        };
      }

      return { 
        matchedEntity: null, 
        confidence: result.confidence || 0, 
        reasoning: result.reasoning || 'Could not determine which entity' 
      };
    } catch (error) {
      console.error('[ARIA Entity Resolver Error]:', error);
      return { matchedEntity: null, confidence: 0, reasoning: 'Error processing request' };
    }
  }

  async createProactiveAlert(
    context: AriaContext,
    targetUserId: string,
    alertType: string,
    alertCategory: string,
    severity: string,
    title: string,
    message: string,
    suggestedAction?: string,
    actionData?: any,
    aboutUserId?: string,
    requiresApproval: boolean = false
  ): Promise<any> {
    try {
      // DEDUPLICATION: Check if a similar unread alert already exists
      const existingAlert = await db.select()
        .from(ariaProactiveAlerts)
        .where(and(
          eq(ariaProactiveAlerts.organizationId, context.organizationId),
          eq(ariaProactiveAlerts.alertType, alertType),
          eq(ariaProactiveAlerts.status, 'unread'),
          // Same about user means same issue
          aboutUserId 
            ? eq(ariaProactiveAlerts.aboutUserId, aboutUserId)
            : eq(ariaProactiveAlerts.targetUserId, targetUserId)
        ))
        .limit(1);

      if (existingAlert.length > 0) {
        // Return the existing alert instead of creating a duplicate
        console.log(`[ARIA] Skipping duplicate alert: ${alertType} for user ${aboutUserId || targetUserId}`);
        return existingAlert[0];
      }

      const [alert] = await db.insert(ariaProactiveAlerts).values({
        organizationId: context.organizationId,
        targetUserId,
        aboutUserId,
        alertType,
        alertCategory,
        severity,
        title,
        message,
        suggestedAction,
        actionData,
        requiresApproval,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
      }).returning();

      // Log the alert creation
      await this.logAction(
        context,
        'alert_generated',
        'alerts',
        `Generated alert: ${title}`,
        {
          targetUserId,
          outputData: { alertId: alert.id, alertType, severity },
          wasAutomatic: true
        }
      );

      return alert;
    } catch (error) {
      console.error('ARIA alert creation error:', error);
      return null;
    }
  }

  async getAlerts(context: AriaContext): Promise<any[]> {
    return await db.select()
      .from(ariaProactiveAlerts)
      .where(and(
        eq(ariaProactiveAlerts.targetUserId, context.userId),
        eq(ariaProactiveAlerts.status, 'unread')
      ))
      .orderBy(desc(ariaProactiveAlerts.createdAt))
      .limit(20);
  }

  async getAlertsForUser(context: AriaContext, includeAll: boolean = false): Promise<any[]> {
    if (includeAll) {
      return await db.select()
        .from(ariaProactiveAlerts)
        .where(eq(ariaProactiveAlerts.targetUserId, context.userId))
        .orderBy(desc(ariaProactiveAlerts.createdAt))
        .limit(50);
    }
    return this.getAlerts(context);
  }

  async markAlertAsRead(alertId: string, context: AriaContext): Promise<void> {
    return this.markAlertRead(alertId, context);
  }

  async markAlertRead(alertId: string, context: AriaContext): Promise<void> {
    await db.update(ariaProactiveAlerts)
      .set({ status: 'read', readAt: new Date() })
      .where(and(
        eq(ariaProactiveAlerts.id, alertId),
        eq(ariaProactiveAlerts.targetUserId, context.userId)
      ));
  }

  async actOnAlert(alertId: string, context: AriaContext, action: 'accept' | 'reject' | 'snooze'): Promise<any> {
    const [alert] = await db.select()
      .from(ariaProactiveAlerts)
      .where(eq(ariaProactiveAlerts.id, alertId));

    if (!alert) {
      return { success: false, message: 'Alert not found' };
    }

    await db.update(ariaProactiveAlerts)
      .set({ 
        status: 'acted',
        userResponse: action,
        actedAt: new Date()
      })
      .where(eq(ariaProactiveAlerts.id, alertId));

    if (action === 'accept' && alert.requiresApproval) {
      // Create an approval request
      await this.createApprovalRequest(
        context,
        alert.alertType,
        alert.title,
        alert.message,
        alert.actionData,
        { ariaReasoning: alert.suggestedAction || undefined }
      );
      return { success: true, message: 'Request sent for approval' };
    }

    return { success: true, message: 'Alert processed' };
  }

  // ====================
  // NATURAL LANGUAGE COMMAND PROCESSOR
  // ====================

  async processNaturalLanguageCommand(
    context: AriaContext,
    message: string,
    conversationHistory: Array<{ role: string; content: string }>
  ): Promise<{
    response: string;
    action?: any;
    visualElements?: any[];
    requiresConfirmation?: boolean;
    pendingAction?: any;
  }> {
    const platformData = await this.getFullPlatformData(context);
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);

    // Detect intent
    const intentPrompt = `You are Amani, analyzing user intent. Categorize this message:

Message: "${message}"

User Role: ${context.userRole}
Is Manager: ${isManager}

Return JSON:
{
  "intent": "create_task" | "assign_task" | "show_analytics" | "check_workload" | "get_help" | "create_survey" | "check_team" | "play_game" | "general_chat" | "reassign_tasks" | "view_history",
  "confidence": 0.0-1.0,
  "extractedData": {
    // Relevant data extracted from the message
  },
  "needsMoreInfo": boolean,
  "missingInfo": ["list of missing info if needed"]
}`;

    try {
      const intentResponse = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: intentPrompt }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      const intent = JSON.parse(intentResponse.choices[0].message.content || '{}');

      // Handle based on intent
      switch (intent.intent) {
        case 'create_task':
          return await this.handleCreateTaskIntent(context, message, intent.extractedData, isManager);

        case 'assign_task':
          if (!isManager) {
            return {
              response: "I can help you create tasks for yourself! For assigning to others, you'd need manager permissions. Would you like me to create a personal task instead?"
            };
          }
          return await this.handleAssignTaskIntent(context, message, intent.extractedData);

        case 'show_analytics':
          const analytics = await this.generateVisualAnalytics(context, message);
          return {
            response: analytics.response,
            visualElements: analytics.visualElements
          };

        case 'check_workload':
          return await this.handleWorkloadCheckIntent(context, isManager);

        case 'create_survey':
          if (!isManager) {
            return { response: "Survey creation is available for managers. I can help you in other ways though!" };
          }
          return await this.handleCreateSurveyIntent(context, message);

        case 'reassign_tasks':
          if (!isManager) {
            // For employees, redirect to ARIA engagement flow for workload help
            const { AriaAutonomyService } = await import('./ariaAutonomyService');
            const ariaAutonomy = new AriaAutonomyService();
            
            await ariaAutonomy.startConversation(
              context.organizationId,
              context.userId,
              'workload_check',
              'Task Redistribution Request',
              `Hey ${context.userName?.split(' ')[0] || 'there'}! 🤝 I can help you get some backup on your tasks. Would you like me to find available teammates who can help out?`,
              undefined,
              [
                { label: 'Yes, find me help!', value: 'accept_help' },
                { label: 'Let me choose which tasks', value: 'select_tasks' },
                { label: 'Never mind, I got this', value: 'i_can_handle' }
              ]
            );
            
            return { response: "I've started setting up help for you! Check your ARIA messages - I'll find teammates to assist with your workload." };
          }
          return await this.handleReassignIntent(context, message);

        case 'play_game':
          return await this.handleGameSuggestion(context);

        case 'view_history':
          return await this.handleViewHistory(context, message);

        default:
          // General chat - use the existing processAriaChat
          return await this.processAriaChat(context, message, conversationHistory);
      }
    } catch (error) {
      console.error('ARIA command processing error:', error);
      return {
        response: "I had a moment there! Could you rephrase that for me?"
      };
    }
  }

  private async handleCreateTaskIntent(
    context: AriaContext,
    message: string,
    extractedData: any,
    isManager: boolean
  ): Promise<any> {
    const craftedTask = await this.craftTaskFromInput(context, message);
    
    // For non-managers, auto-assign to self
    if (!isManager) {
      return {
        response: `I've crafted a task for you:\n\n📋 **${craftedTask.title}**\n${craftedTask.description}\n\n⏱️ Estimated: ${craftedTask.estimatedHours} hours\n📅 Due: ${craftedTask.suggestedDueDate.toLocaleDateString()}\n\nWould you like me to create this task for you?`,
        requiresConfirmation: true,
        pendingAction: {
          type: 'create_task',
          task: craftedTask,
          assigneeId: context.userId
        }
      };
    }

    // For managers, include assignee recommendation
    const assigneeInfo = craftedTask.recommendedAssignee 
      ? `\n\n👤 Recommended: **${craftedTask.recommendedAssignee.name}** (${Math.round(craftedTask.recommendedAssignee.confidenceScore * 100)}% match)\n💡 ${craftedTask.recommendedAssignee.reason}`
      : '';

    return {
      response: `I've crafted this task:\n\n📋 **${craftedTask.title}**\n${craftedTask.description}\n\n⏱️ Estimated: ${craftedTask.estimatedHours} hours\n📅 Due: ${craftedTask.suggestedDueDate.toLocaleDateString()}${assigneeInfo}\n\nShould I create and assign this task?`,
      requiresConfirmation: true,
      pendingAction: {
        type: 'create_task',
        task: craftedTask,
        assigneeId: craftedTask.recommendedAssignee?.userId || context.userId
      }
    };
  }

  private async handleAssignTaskIntent(context: AriaContext, message: string, extractedData: any): Promise<any> {
    const platformData = await this.getFullPlatformData(context);
    const teamMembers = platformData.team?.members || [];

    // Get workload analysis
    const workloadAnalysis = await Promise.all(
      teamMembers.slice(0, 10).map(async (member: any) => {
        const memberTasks = await db.select()
          .from(tasks)
          .where(and(
            eq(tasks.assigneeId, member.id),
            or(eq(tasks.status, 'In Progress'), eq(tasks.status, 'Pending'))
          ));
        return {
          ...member,
          activeTaskCount: memberTasks.length,
          availability: memberTasks.length < 5 ? 'Available' : memberTasks.length < 10 ? 'Busy' : 'Overloaded'
        };
      })
    );

    const availableMembers = workloadAnalysis
      .filter(m => m.availability !== 'Overloaded')
      .sort((a, b) => a.activeTaskCount - b.activeTaskCount);

    return {
      response: `Here's your team's current availability:\n\n${availableMembers.slice(0, 5).map(m => 
        `👤 **${m.name}** - ${m.activeTaskCount} tasks (${m.availability})`
      ).join('\n')}\n\nWho would you like to assign the task to? Just tell me the name or say "best match" and I'll pick the optimal person!`,
      visualElements: [{
        type: 'chart',
        content: {
          type: 'bar',
          title: 'Team Workload',
          xKey: 'name',
          yKey: 'activeTaskCount',
          data: availableMembers.slice(0, 8).map(m => ({ name: m.name, activeTaskCount: m.activeTaskCount }))
        }
      }]
    };
  }

  private async handleWorkloadCheckIntent(context: AriaContext, isManager: boolean): Promise<any> {
    if (isManager) {
      const analytics = await this.generateVisualAnalytics(context, "Show me team workload distribution and who might be overloaded");
      return {
        response: analytics.response,
        visualElements: analytics.visualElements
      };
    }

    // For employees, show their own workload
    const myTasks = await db.select()
      .from(tasks)
      .where(and(
        eq(tasks.assigneeId, context.userId),
        or(eq(tasks.status, 'In Progress'), eq(tasks.status, 'Pending'))
      ));

    const byPriority = myTasks.reduce((acc, t) => {
      acc[t.priority] = (acc[t.priority] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return {
      response: `📊 **Your Current Workload**\n\nYou have **${myTasks.length}** active tasks:\n• Critical: ${byPriority['Critical'] || 0}\n• High: ${byPriority['High'] || 0}\n• Medium: ${byPriority['Medium'] || 0}\n• Low: ${byPriority['Low'] || 0}\n\n${myTasks.length > 8 ? "That's quite a lot! Consider focusing on high-priority items first. Need help prioritizing?" : "Looking manageable! Keep up the great work! 💪"}`,
      visualElements: [{
        type: 'chart',
        content: {
          type: 'pie',
          title: 'Your Tasks by Priority',
          xKey: 'name',
          yKey: 'value',
          data: Object.entries(byPriority).map(([name, value]) => ({ name, value }))
        }
      }]
    };
  }

  private async handleCreateSurveyIntent(context: AriaContext, message: string): Promise<any> {
    const surveyPrompt = `Analyze this request and create a survey. Message: "${message}"

Return JSON:
{
  "title": "Survey title",
  "purpose": "Why this survey",
  "surveyType": "pulse|engagement|feedback|burnout|satisfaction",
  "questions": [
    {"id": "q1", "question": "Question text", "type": "rating|choice|text", "options": ["if choice"], "required": true}
  ],
  "targetAudience": "all|department|role"
}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "system", content: surveyPrompt }],
      response_format: { type: "json_object" }
    });

    const surveyData = JSON.parse(response.choices[0].message.content || '{}');

    return {
      response: `I've drafted a survey for you:\n\n📝 **${surveyData.title}**\n${surveyData.purpose}\n\n📋 ${surveyData.questions.length} questions\n👥 Target: ${surveyData.targetAudience}\n\nWould you like me to deploy this survey?`,
      requiresConfirmation: true,
      pendingAction: {
        type: 'create_survey',
        surveyData
      }
    };
  }

  private async handleReassignIntent(context: AriaContext, message: string): Promise<any> {
    const platformData = await this.getFullPlatformData(context);
    
    return {
      response: "I can help redistribute tasks! Tell me:\n1. Who's overloaded?\n2. Or say 'auto-balance' and I'll analyze and suggest the best redistribution.",
      action: { type: 'awaiting_reassign_details' }
    };
  }

  private async handleGameSuggestion(context: AriaContext): Promise<any> {
    // Suggest games from the gamification section
    const gameSuggestions = [
      { name: 'Quick Quiz', description: 'Test your knowledge with quick trivia questions', points: 50 },
      { name: 'Memory Match', description: 'Match pairs to exercise your memory', points: 30 },
      { name: 'Speed Challenge', description: 'Complete tasks as fast as possible', points: 100 }
    ];

    const randomGame = gameSuggestions[Math.floor(Math.random() * gameSuggestions.length)];
    return {
      response: `🎮 Time for a quick break!\n\nHow about **${randomGame.name}**?\n${randomGame.description}\n\nYou could earn up to ${randomGame.points} points! Head over to the Games section when you're ready.`
    };
  }

  private async handleViewHistory(context: AriaContext, message: string): Promise<any> {
    const logs = await this.getActionHistory(context, { limit: 10 });
    
    if (logs.length === 0) {
      return { response: "No recent activity to show yet. I'll start recording once we work together more!" };
    }

    const historyText = logs.slice(0, 5).map(log => 
      `• ${new Date(log.createdAt).toLocaleDateString()} - ${log.description}`
    ).join('\n');

    return {
      response: `📜 **Recent ARIA Activity**\n\n${historyText}\n\nWant more details about any specific action?`
    };
  }

  // ====================
  // GAMIFICATION & MARKETPLACE INTEGRATION
  // ====================

  async getGamificationStatus(context: AriaContext): Promise<any> {
    // Return gamification overview based on user's activity
    const userTasks = await db.select()
      .from(tasks)
      .where(eq(tasks.assigneeId, context.userId));

    const completedTasks = userTasks.filter(t => t.status === 'Completed');
    const points = completedTasks.length * 10; // 10 points per completed task

    return {
      earned: Math.floor(points / 100), // Achievements earned based on points
      available: 20,
      totalPoints: points,
      level: Math.floor(points / 500) + 1,
      nextAchievements: [
        { name: 'Task Master', description: 'Complete 50 tasks', points: 500 },
        { name: 'Quick Finisher', description: 'Complete tasks before deadline', points: 300 },
        { name: 'Team Player', description: 'Collaborate on 10 projects', points: 250 }
      ]
    };
  }

  async getMarketplaceSuggestions(context: AriaContext): Promise<any[]> {
    // Return marketplace tool suggestions based on user role
    const suggestions = [
      { id: '1', name: 'Time Tracker Pro', description: 'Advanced time tracking for teams', category: 'Productivity' },
      { id: '2', name: 'Report Generator', description: 'Generate beautiful reports automatically', category: 'Reporting' },
      { id: '3', name: 'Task Templates', description: 'Pre-built task templates for common workflows', category: 'Workflow' },
      { id: '4', name: 'Analytics Dashboard', description: 'Visual analytics for your team', category: 'Analytics' },
      { id: '5', name: 'Notification Center', description: 'Smart notifications and reminders', category: 'Communication' }
    ];

    return suggestions.slice(0, 5);
  }

  // ====================
  // VISUAL DATA GENERATION ON DEMAND
  // ====================

  async generateOnDemandVisual(
    context: AriaContext,
    dataType: string,
    options: {
      targetUserId?: string;
      dateRange?: { start: Date; end: Date };
      groupBy?: string;
    } = {}
  ): Promise<{ data: any; visualElements: any[]; permitted: boolean }> {
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);

    // Permission check
    if (options.targetUserId && options.targetUserId !== context.userId && !isManager) {
      return { data: null, visualElements: [], permitted: false };
    }

    switch (dataType) {
      case 'burnout_prediction':
        return await this.generateBurnoutPrediction(context, options.targetUserId);
      
      case 'workload_analysis':
        return await this.generateWorkloadAnalysis(context, options.targetUserId);
      
      case 'performance_trends':
        return await this.generatePerformanceTrends(context, options.targetUserId, options.dateRange);
      
      case 'team_comparison':
        if (!isManager) return { data: null, visualElements: [], permitted: false };
        return await this.generateTeamComparison(context);
      
      default:
        return { data: null, visualElements: [], permitted: true };
    }
  }

  private async generateBurnoutPrediction(context: AriaContext, targetUserId?: string): Promise<any> {
    const userId = targetUserId || context.userId;
    
    const userTasks = await db.select()
      .from(tasks)
      .where(eq(tasks.assigneeId, userId));

    const inProgress = userTasks.filter(t => t.status === 'In Progress').length;
    const overdue = userTasks.filter(t => t.status !== 'Completed' && t.dueDate && new Date(t.dueDate) < new Date()).length;
    const completedRecently = userTasks.filter(t => {
      if (t.status !== 'Completed' || !t.completedAt) return false;
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return new Date(t.completedAt) > weekAgo;
    }).length;

    // Calculate burnout risk score (0-100)
    let riskScore = 0;
    riskScore += Math.min(inProgress * 5, 40); // Max 40 from task count
    riskScore += Math.min(overdue * 10, 30); // Max 30 from overdue
    riskScore += completedRecently > 15 ? 20 : completedRecently > 10 ? 10 : 0; // Excessive completion
    riskScore = Math.min(riskScore, 100);

    const riskLevel = riskScore >= 70 ? 'High' : riskScore >= 40 ? 'Medium' : 'Low';

    return {
      data: { riskScore, riskLevel, factors: { inProgress, overdue, completedRecently } },
      visualElements: [{
        type: 'chart',
        content: {
          type: 'progress',
          title: 'Burnout Risk Assessment',
          data: [
            { label: 'Burnout Risk', value: riskScore }
          ]
        }
      }, {
        type: 'chart',
        content: {
          type: 'metrics',
          title: 'Risk Factors',
          data: [
            { label: 'Active Tasks', value: inProgress },
            { label: 'Overdue Tasks', value: overdue, change: overdue > 0 ? -overdue : 0 },
            { label: 'Completed This Week', value: completedRecently }
          ]
        }
      }],
      permitted: true
    };
  }

  private async generateWorkloadAnalysis(context: AriaContext, targetUserId?: string): Promise<any> {
    const userId = targetUserId || context.userId;
    
    const userTasks = await db.select()
      .from(tasks)
      .where(eq(tasks.assigneeId, userId));

    const byStatus = userTasks.reduce((acc, t) => {
      acc[t.status] = (acc[t.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const byPriority = userTasks.reduce((acc, t) => {
      acc[t.priority] = (acc[t.priority] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return {
      data: { total: userTasks.length, byStatus, byPriority },
      visualElements: [{
        type: 'chart',
        content: {
          type: 'pie',
          title: 'Tasks by Status',
          xKey: 'name',
          yKey: 'value',
          data: Object.entries(byStatus).map(([name, value]) => ({ name, value }))
        }
      }, {
        type: 'chart',
        content: {
          type: 'bar',
          title: 'Tasks by Priority',
          xKey: 'name',
          yKey: 'value',
          data: Object.entries(byPriority).map(([name, value]) => ({ name, value }))
        }
      }],
      permitted: true
    };
  }

  private async generatePerformanceTrends(context: AriaContext, targetUserId?: string, dateRange?: any): Promise<any> {
    const userId = targetUserId || context.userId;
    
    const trends = await db.select()
      .from(productivityTrends)
      .where(eq(productivityTrends.userId, userId))
      .orderBy(desc(productivityTrends.calculatedAt))
      .limit(30);

    return {
      data: { trends },
      visualElements: [{
        type: 'chart',
        content: {
          type: 'line',
          title: 'Performance Trends',
          xKey: 'date',
          yKey: 'score',
          data: trends.map(t => ({
            date: new Date(t.calculatedAt!).toLocaleDateString(),
            score: Number(t.changePercentage) || 0
          }))
        }
      }],
      permitted: true
    };
  }

  private async generateTeamComparison(context: AriaContext): Promise<any> {
    const teamMembers = await db.select()
      .from(users)
      .where(eq(users.organizationId, context.organizationId))
      .limit(20);

    const comparison = await Promise.all(
      teamMembers.map(async (member) => {
        const memberTasks = await db.select()
          .from(tasks)
          .where(eq(tasks.assigneeId, member.id));
        
        const completed = memberTasks.filter(t => t.status === 'Completed').length;
        
        return {
          name: member.name.split(' ')[0],
          completed,
          active: memberTasks.filter(t => t.status !== 'Completed').length
        };
      })
    );

    return {
      data: { comparison },
      visualElements: [{
        type: 'chart',
        content: {
          type: 'bar',
          title: 'Team Performance Comparison',
          xKey: 'name',
          yKey: 'completed',
          data: comparison.sort((a, b) => b.completed - a.completed).slice(0, 10)
        }
      }],
      permitted: true
    };
  }

  // ====================
  // CONFIRMATION & EXECUTION
  // ====================

  async executePendingAction(
    context: AriaContext,
    pendingAction: any
  ): Promise<{ success: boolean; message: string; result?: any }> {
    switch (pendingAction.type) {
      case 'create_task':
        const result = await this.executeTaskCreation(
          context,
          pendingAction.task,
          pendingAction.assigneeId
        );
        return {
          success: result.success,
          message: result.message,
          result: { taskId: result.taskId }
        };

      case 'create_survey':
        const surveyResult = await this.createSurvey(
          context,
          pendingAction.surveyData.title,
          pendingAction.surveyData.purpose,
          pendingAction.surveyData.surveyType,
          pendingAction.surveyData.questions,
          { targetAudience: pendingAction.surveyData.targetAudience }
        );
        return {
          success: surveyResult.success,
          message: surveyResult.message,
          result: { surveyId: surveyResult.surveyId }
        };

      default:
        return { success: false, message: 'Unknown action type' };
    }
  }

  // ====================
  // UNIVERSAL COMMAND PROCESSOR
  // ====================

  private intentSlotDefinitions: Record<string, { name: string; required: boolean; type: string; description: string; options?: string[] }[]> = {
    create_task: [
      { name: 'title', required: true, type: 'string', description: 'Task title' },
      { name: 'description', required: false, type: 'string', description: 'Task description' },
      { name: 'assignee', required: false, type: 'user', description: 'Who should do this task' },
      { name: 'priority', required: false, type: 'priority', description: 'Task priority', options: ['Low', 'Medium', 'High', 'Critical'] },
      { name: 'dueDate', required: false, type: 'date', description: 'When is it due' },
      { name: 'type', required: false, type: 'string', description: 'Task type', options: ['operations', 'sales'] },
    ],
    schedule_meeting: [
      { name: 'title', required: false, type: 'string', description: 'Meeting title' },
      { name: 'topic', required: false, type: 'string', description: 'What the meeting is about' },
      { name: 'date', required: true, type: 'date', description: 'Meeting date' },
      { name: 'time', required: true, type: 'time', description: 'Meeting time' },
      { name: 'duration', required: false, type: 'duration', description: 'How long' },
      { name: 'participants', required: false, type: 'array', description: 'Internal team members to invite' },
      { name: 'external_guests', required: false, type: 'array', description: 'External guests (name, email, company)' },
      { name: 'agenda', required: false, type: 'string', description: 'Meeting agenda' },
    ],
    do_research: [
      { name: 'topic', required: true, type: 'string', description: 'What to research' },
      { name: 'scope', required: false, type: 'string', description: 'How deep to go' },
      { name: 'format', required: false, type: 'string', description: 'How to present findings' },
    ],
    add_user: [
      { name: 'name', required: true, type: 'string', description: 'User name' },
      { name: 'email', required: true, type: 'string', description: 'User email' },
      { name: 'role', required: true, type: 'string', description: 'User role', options: ['Admin', 'Branch Manager', 'Coordinator', 'Employee', 'Intern'] },
      { name: 'department', required: false, type: 'string', description: 'Which department' },
    ],
    create_lead: [
      { name: 'name', required: true, type: 'string', description: 'Lead/company name' },
      { name: 'contact', required: false, type: 'string', description: 'Contact person' },
      { name: 'email', required: false, type: 'string', description: 'Contact email' },
      { name: 'phone', required: false, type: 'string', description: 'Contact phone' },
      { name: 'value', required: false, type: 'number', description: 'Deal value' },
      { name: 'status', required: false, type: 'string', description: 'Lead status' },
    ],
    send_message: [
      { name: 'recipient', required: true, type: 'user', description: 'Who to message' },
      { name: 'message', required: true, type: 'string', description: 'Message content' },
    ],
    create_survey: [
      { name: 'title', required: true, type: 'string', description: 'Survey title' },
      { name: 'purpose', required: true, type: 'string', description: 'Why this survey' },
      { name: 'audience', required: false, type: 'string', description: 'Who should respond' },
    ],
    generate_report: [
      { name: 'reportType', required: true, type: 'string', description: 'What kind of report' },
      { name: 'period', required: false, type: 'string', description: 'Time period' },
      { name: 'focus', required: false, type: 'string', description: 'What to focus on' },
    ],
  };

  async analyzeCommand(
    context: AriaContext,
    message: string,
    conversationHistory: Array<{ role: string; content: string }> = []
  ): Promise<{
    intent: any;
    canExecuteImmediately: boolean;
    missingInfo: string[];
    clarifyingQuestion?: string;
    suggestedAction?: string;
  }> {
    const teamMembers = await db.select({ id: users.id, name: users.name, role: users.role })
      .from(users)
      .where(eq(users.organizationId, context.organizationId))
      .limit(50);

    const prompt = `You are Amani, an intelligent virtual manager who understands natural conversation.

USER MESSAGE: "${message}"

CONVERSATION HISTORY:
${conversationHistory.map(m => `${m.role}: ${m.content}`).join('\n')}

AVAILABLE TEAM MEMBERS:
${teamMembers.map(m => `- ${m.name} (${m.role}, ID: ${m.id})`).join('\n')}

## UNDERSTANDING THE USER - READ THIS FIRST ##

Before classifying, understand WHAT the user is really asking:
1. Are they asking a QUESTION that needs an answer? (not a chart)
2. Are they looking for SPECIFIC information? (a particular task, lead, person)
3. Are they asking you to DO something? (create, update, schedule)
4. Do they want to SEE data/analytics? (only if explicitly asking for stats/overview)

CRITICAL: If the user mentions a specific name, client, keyword, or entity - use SEARCH intents, not general stats.

## PRIORITY ORDER FOR INTENT CLASSIFICATION ##

HIGHEST PRIORITY - SPECIFIC ENTITY SEARCHES (use when user mentions a specific name/keyword):
- search_task: User asks about a SPECIFIC task by name, client, or keyword
  Examples: "task for Mrs. Panelle", "the Johnson project", "marketing proposal task", "what's that task about...", "do you see the task for..."
  Extract: search_keyword (the name/keyword they mentioned)

- search_lead: User asks about a SPECIFIC lead/client by name or company
  Examples: "what about the Acme lead", "Mrs. Johnson's deal", "the lead from yesterday"
  Extract: search_keyword

CONVERSATIONAL RESPONSES (simple questions needing text answers, NOT charts):
- conversational_answer: General questions, greetings, clarifications, or when user just wants a simple answer
  Examples: "hello", "what can you do?", "thanks", "how are you", "what do you think about...", "can you help me with..."

ACTION INTENTS (user wants to CREATE or MODIFY something):
- create_task: Create a NEW task
- update_task: Update an EXISTING task (words: update, change, modify, edit)
- reassign_task: Reassign task to someone else (words: reassign, give to, transfer)
- schedule_meeting: Schedule a NEW meeting
- update_meeting: Update/reschedule an EXISTING meeting
- create_lead: Create a new lead/client
- update_lead: Update an EXISTING lead
- reassign_lead: Reassign a lead to someone else
- add_user: Add a new team member
- send_message: Send a message
- create_survey: Create a survey
- do_research: Research something external

ANALYTICS INTENTS (ONLY when user explicitly asks for stats/overview/analytics):
- get_my_tasks: "show me all my tasks", "my task list", "what are my tasks"
- get_team_stats: "team overview", "team statistics", "how is the team doing overall"
- get_performance_analytics: "performance trends", "completion rates", "team velocity"
- get_workload_distribution: "workload distribution", "who has the most tasks"
- get_pending_by_priority: "pending tasks by priority", "task breakdown"
- get_critical_issues: "what issues need my attention", "what are you handling", "what problems exist", "status update", "what should I know", "what's going on today", "what are you working on", "overdue tasks", "any issues"
- get_employee_performance: Specific person's performance (must extract employee_name)
- get_my_performance: "how am I doing", "my performance stats"
- get_meetings: "upcoming meetings", "meeting schedule"
- get_leads: "show leads", "pipeline overview", "CRM stats"

## EXAMPLES ##

SPECIFIC SEARCHES (conversational, not charts):
- "you see the task I have to do for Mrs. Panelle?" → search_task (search_keyword: "panelle")
- "what about that Johnson project?" → search_task (search_keyword: "johnson")
- "the lead from Acme Corp" → search_lead (search_keyword: "acme")

CONVERSATIONAL:
- "hello" → conversational_answer
- "what can you help me with?" → conversational_answer
- "thanks for that" → conversational_answer

ACTIONS:
- "create a task for Mike to review the proposal" → create_task
- "move the meeting to tomorrow" → update_meeting
- "assign that task to Sarah" → reassign_task

ANALYTICS (only when explicitly asking for stats/overview):
- "show me my task analytics" → get_my_tasks
- "how is the team performing this week" → get_performance_analytics

Analyze the message and return JSON:
{
  "intentId": "the_intent_type",
  "confidence": 0.0-1.0,
  "extractedSlots": {
    // All information you could extract from the message
    // Use actual user IDs if referring to team members
  },
  "missingRequired": ["list", "of", "required", "missing", "slots"],
  "canExecute": true/false, // Can we act immediately with what we have?
  "clarifyingQuestion": "If anything critical is missing, ask ONE focused question",
  "suggestedDefaults": {
    // Smart defaults you can infer (e.g., dueDate: "tomorrow" if urgent)
  }
}

Be smart about defaults:
- If no assignee mentioned and it sounds personal, assign to the requester
- If no priority, infer from urgency words (ASAP=Critical, soon=High, etc.)
- If no due date for tasks, suggest appropriate default based on complexity
- Always try to execute if you have enough info - don't over-ask

RESPOND WITH VALID JSON ONLY.`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.3,
      });

      const analysis = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        intent: {
          intentId: analysis.intentId || 'unknown',
          confidence: analysis.confidence || 0.5,
          originalMessage: message,
          providedSlots: { ...analysis.extractedSlots, ...analysis.suggestedDefaults },
          missingSlots: analysis.missingRequired || [],
          canExecuteImmediately: analysis.canExecute || false,
        },
        canExecuteImmediately: analysis.canExecute || false,
        missingInfo: analysis.missingRequired || [],
        clarifyingQuestion: analysis.clarifyingQuestion,
        suggestedAction: analysis.intentId,
      };
    } catch (error) {
      console.error('Command analysis error:', error);
      return {
        intent: { intentId: 'unknown', confidence: 0, originalMessage: message, providedSlots: {}, missingSlots: [], canExecuteImmediately: false },
        canExecuteImmediately: false,
        missingInfo: [],
        clarifyingQuestion: "I couldn't understand that. Could you rephrase what you'd like me to do?",
      };
    }
  }

  async executeCommand(
    context: AriaContext,
    intentId: string,
    slots: Record<string, any>
  ): Promise<{
    success: boolean;
    message: string;
    entityCreated?: { type: string; id: string; name?: string };
    visualData?: any;
  }> {
    try {
      switch (intentId) {
        case 'create_task':
          return await this.executeCreateTask(context, slots);
        case 'update_task':
          return await this.executeUpdateTask(context, slots);
        case 'reassign_task':
          return await this.executeReassignTask(context, slots);
        case 'schedule_meeting':
          return await this.executeScheduleMeeting(context, slots);
        case 'update_meeting':
          return await this.executeUpdateMeeting(context, slots);
        case 'do_research':
          return await this.executeResearch(context, slots);
        case 'add_user':
          return await this.executeAddUser(context, slots);
        case 'create_lead':
          return await this.executeCreateLead(context, slots);
        case 'update_lead':
          return await this.executeUpdateLead(context, slots);
        case 'reassign_lead':
          return await this.executeReassignLead(context, slots);
        case 'send_message':
          return await this.executeSendMessage(context, slots);
        case 'create_survey':
          return await this.executeCreateSurvey(context, slots);
        case 'generate_report':
          return await this.executeGenerateReport(context, slots);
        case 'analyze_performance':
          return await this.executePerformanceAnalytics(context, slots);
        
        // SPECIFIC DATA LOOKUP INTENTS - contextually accurate responses
        case 'get_critical_issues':
          return await this.executeGetCriticalIssues(context, slots);
        case 'get_workload_distribution':
          return await this.executeGetWorkloadDistribution(context, slots);
        case 'get_pending_by_priority':
          return await this.executeGetPendingByPriority(context, slots);
        case 'get_learning_resources':
          return await this.executeGetLearningResources(context, slots);
        case 'get_performance_analytics':
          return await this.executePerformanceAnalytics(context, slots);
        case 'search_task':
          return await this.executeSearchTask(context, slots);
        case 'search_lead':
          return await this.executeSearchLead(context, slots);
        case 'conversational_answer':
          return await this.executeConversationalAnswer(context, slots, slots._originalMessage || '');
        case 'get_my_tasks':
          return await this.executeGetMyTasks(context, slots);
        case 'get_my_performance':
          return await this.executeGetMyPerformance(context, slots);
        case 'get_my_priorities':
          return await this.executeGetMyPriorities(context, slots);
        case 'get_employee_performance':
          return await this.executeGetEmployeePerformance(context, slots);
        case 'get_meetings':
          return await this.executeGetMeetings(context, slots);
        case 'get_tasks':
          return await this.executeGetTasks(context, slots);
        case 'get_leads':
          return await this.executeGetLeads(context, slots);
        case 'get_team_stats':
          return await this.executeGetTeamStats(context, slots);
        case 'get_insights':
          // Route to visual report generation with charts for comprehensive insights
          return await this.executeGenerateReport(context, { ...slots, _originalMessage: slots._originalMessage || '' });
        default:
          return { success: false, message: "I'm not sure how to do that yet. Can you tell me more about what you need?" };
      }
    } catch (error: any) {
      console.error('Command execution error:', error);
      
      // Determine friendly error message - only for specific API/plan errors
      let friendlyMessage = null;
      
      const errorMsg = error.message || '';
      
      // Only mask specific known errors
      if (errorMsg.includes('429') || errorMsg.includes('TPM') || errorMsg.includes('token') && errorMsg.includes('limit')) {
        friendlyMessage = "Can't go through for your current plan. Please try a simpler request or consider upgrading for more capabilities.";
      } else if (errorMsg.includes('User limit') || errorMsg.includes('subscription')) {
        friendlyMessage = "Can't go through for your current plan. You might need to upgrade or free up resources.";
      } else if (errorMsg.includes('permission denied') || errorMsg.includes('access denied')) {
        friendlyMessage = "You don't have permission to do that. Only managers and above can perform this action.";
      }
      
      await this.logAction(context, intentId, 'tasks', `Command failed: ${intentId}`, {
        inputData: slots,
        outputData: { error: error.message },
        status: 'failed',
      });
      
      // Return friendly message if we have one, otherwise return actual error (could be network, db, etc)
      return { 
        success: false, 
        message: friendlyMessage || `Sorry, I'm not available right now. Please try again in a moment.` 
      };
    }
  }

  private getLocalDateString(userTimezone?: string): string {
    const validTimezones: Record<string, string> = {
      'PST': 'America/Los_Angeles', 'PDT': 'America/Los_Angeles',
      'EST': 'America/New_York', 'EDT': 'America/New_York',
      'CST': 'America/Chicago', 'CDT': 'America/Chicago',
      'MST': 'America/Denver', 'MDT': 'America/Denver',
      'GMT': 'Europe/London', 'BST': 'Europe/London',
      'CET': 'Europe/Paris', 'CEST': 'Europe/Paris',
      'IST': 'Asia/Kolkata', 'JST': 'Asia/Tokyo',
      'AEST': 'Australia/Sydney', 'AEDT': 'Australia/Sydney',
      'WAT': 'Africa/Lagos', 'UTC': 'UTC',
    };
    const rawTz = userTimezone || 'Europe/London';
    const tz = validTimezones[rawTz.toUpperCase()] || rawTz;
    try {
      return formatInTimeZone(new Date(), tz, 'yyyy-MM-dd');
    } catch (e) {
      return new Date().toISOString().split('T')[0];
    }
  }

  private async getUserTimezone(userId: string): Promise<string> {
    try {
      const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1);
      const prefs = profile?.preferences as any;
      if (prefs?.timezone) {
        return prefs.timezone;
      }
    } catch (e) {
      // Ignore errors
    }
    return 'UTC';
  }

  private checkTimezoneConvenience(startTime: Date, attendeeTimezone: string): { isInconvenient: boolean; localHour: number; reason?: string } {
    try {
      const localTimeStr = formatInTimeZone(startTime, attendeeTimezone, 'HH');
      const localHour = parseInt(localTimeStr, 10);
      
      // Inconvenient hours: before 7 AM or after 9 PM
      if (localHour < 7) {
        return { isInconvenient: true, localHour, reason: 'very early morning' };
      }
      if (localHour >= 21) {
        return { isInconvenient: true, localHour, reason: 'late evening' };
      }
      if (localHour >= 0 && localHour < 6) {
        return { isInconvenient: true, localHour, reason: 'middle of the night' };
      }
      return { isInconvenient: false, localHour };
    } catch (e) {
      return { isInconvenient: false, localHour: 12 };
    }
  }

  private isWeekend(date: Date, timezone: string): boolean {
    try {
      const dayOfWeek = parseInt(formatInTimeZone(date, timezone, 'e'), 10);
      // 6 = Saturday, 7 = Sunday (in 'e' format where 1 = Monday)
      return dayOfWeek === 6 || dayOfWeek === 7;
    } catch (e) {
      const utcDay = date.getUTCDay();
      return utcDay === 0 || utcDay === 6;
    }
  }

  private async getBranchSchedule(branchId: string): Promise<{
    [key: string]: { start: string; end: string; isWorkDay: boolean }
  } | null> {
    try {
      const [branch] = await db.select({ workSchedule: branches.workSchedule })
        .from(branches)
        .where(eq(branches.id, branchId))
        .limit(1);
      return branch?.workSchedule as any || null;
    } catch (e) {
      return null;
    }
  }

  private checkBranchSchedule(startTime: Date, endTime: Date, schedule: { [key: string]: { start: string; end: string; isWorkDay: boolean } }, timezone: string): { isOutsideHours: boolean; reason?: string } {
    try {
      const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      const dayOfWeekNum = parseInt(formatInTimeZone(startTime, timezone, 'e'), 10);
      const adjustedDay = dayOfWeekNum === 7 ? 0 : dayOfWeekNum;
      const dayName = dayNames[adjustedDay];
      
      const daySchedule = schedule[dayName];
      if (!daySchedule) return { isOutsideHours: false };
      
      if (!daySchedule.isWorkDay) {
        return { isOutsideHours: true, reason: `${dayName.charAt(0).toUpperCase() + dayName.slice(1)} is not a work day for this branch` };
      }
      
      const meetingStartHour = parseInt(formatInTimeZone(startTime, timezone, 'HH'), 10);
      const meetingStartMinute = parseInt(formatInTimeZone(startTime, timezone, 'mm'), 10);
      const meetingStartMinutes = meetingStartHour * 60 + meetingStartMinute;
      
      const meetingEndHour = parseInt(formatInTimeZone(endTime, timezone, 'HH'), 10);
      const meetingEndMinute = parseInt(formatInTimeZone(endTime, timezone, 'mm'), 10);
      const meetingEndMinutes = meetingEndHour * 60 + meetingEndMinute;
      
      const [startHour, startMinute] = daySchedule.start.split(':').map(Number);
      const [endHour, endMinute] = daySchedule.end.split(':').map(Number);
      const scheduleStartMinutes = startHour * 60 + startMinute;
      const scheduleEndMinutes = endHour * 60 + endMinute;
      
      if (meetingStartMinutes < scheduleStartMinutes) {
        return { isOutsideHours: true, reason: `meeting starts before branch working hours (${daySchedule.start})` };
      }
      if (meetingStartMinutes >= scheduleEndMinutes) {
        return { isOutsideHours: true, reason: `meeting starts after branch working hours end (${daySchedule.end})` };
      }
      if (meetingEndMinutes > scheduleEndMinutes) {
        return { isOutsideHours: true, reason: `meeting ends after branch working hours (${daySchedule.end})` };
      }
      
      return { isOutsideHours: false };
    } catch (e) {
      return { isOutsideHours: false };
    }
  }

  private parseDateSafely(dateInput: any): Date {
    if (!dateInput) {
      return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    }
    
    if (dateInput instanceof Date && !isNaN(dateInput.getTime())) {
      return dateInput;
    }
    
    const dateStr = String(dateInput).toLowerCase();
    const now = new Date();
    
    if (dateStr.includes('tomorrow')) {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      return tomorrow;
    }
    
    if (dateStr.includes('next week')) {
      const nextWeek = new Date(now);
      nextWeek.setDate(nextWeek.getDate() + 7);
      return nextWeek;
    }
    
    if (dateStr.includes('today')) {
      return now;
    }
    
    const monthMatch = dateStr.match(/(january|february|march|april|may|june|july|august|september|october|november|december)/i);
    const dayMatch = dateStr.match(/(\d{1,2})(?:st|nd|rd|th)?/);
    
    if (monthMatch && dayMatch) {
      const months: Record<string, number> = {
        january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
        july: 6, august: 7, september: 8, october: 9, november: 10, december: 11
      };
      const month = months[monthMatch[1].toLowerCase()];
      const day = parseInt(dayMatch[1]);
      let year = now.getFullYear();
      
      const result = new Date(year, month, day);
      if (result < now) {
        result.setFullYear(year + 1);
      }
      return result;
    }
    
    const parsed = new Date(dateStr);
    if (!isNaN(parsed.getTime())) {
      return parsed;
    }
    
    return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  }

  private parseTimeSafely(timeInput: any): { hours: number; minutes: number } {
    if (!timeInput) {
      return { hours: 9, minutes: 0 };
    }
    
    const timeStr = String(timeInput).toLowerCase();
    
    const match12h = timeStr.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
    if (match12h) {
      let hours = parseInt(match12h[1]);
      const minutes = parseInt(match12h[2] || '0');
      const isPM = match12h[3].toLowerCase() === 'pm';
      
      if (isPM && hours !== 12) hours += 12;
      if (!isPM && hours === 12) hours = 0;
      
      return { hours, minutes };
    }
    
    const match24h = timeStr.match(/(\d{1,2}):(\d{2})/);
    if (match24h) {
      return { hours: parseInt(match24h[1]), minutes: parseInt(match24h[2]) };
    }
    
    const simpleHour = timeStr.match(/(\d{1,2})\s*(pm|am)?/i);
    if (simpleHour) {
      let hours = parseInt(simpleHour[1]);
      if (simpleHour[2]?.toLowerCase() === 'pm' && hours !== 12) hours += 12;
      return { hours, minutes: 0 };
    }
    
    return { hours: 9, minutes: 0 };
  }

  private async executeCreateTask(context: AriaContext, slots: Record<string, any>) {
    const originalMessage = slots._originalMessage || slots.title || '';
    
    // Check if we need to use smart assignment (no explicit assignee or auto_assign requested)
    const needsSmartAssignment = !slots.assignee && !slots.assigneeId && !slots.assignee_name;
    
    if (needsSmartAssignment || slots.auto_assign) {
      // Use craftTaskFromInput for intelligent task creation with auto-assignment
      try {
        const craftedTask = await this.craftTaskFromInput(context, originalMessage);
        
        // Determine assignee - use recommended or fallback to context user
        const assigneeId = craftedTask.recommendedAssignee?.userId || context.userId;
        
        const [newTask] = await db.insert(tasks).values({
          title: craftedTask.title,
          description: craftedTask.description,
          assigneeId,
          assignerId: context.userId,
          type: craftedTask.type,
          priority: craftedTask.priority,
          difficulty: craftedTask.difficulty,
          status: 'Pending',
          dueDate: craftedTask.suggestedDueDate,
        }).returning();

        const assignee = await db.select({ name: users.name }).from(users).where(eq(users.id, assigneeId)).limit(1);
        const assigneeName = assignee[0]?.name || 'you';
        const assignReason = craftedTask.recommendedAssignee?.reason || '';

        await this.logAction(context, 'task_created', 'tasks', `Created task: ${craftedTask.title}`, {
          inputData: slots,
          outputData: { taskId: newTask.id, assignedTo: assigneeName },
          relatedEntityType: 'task',
          relatedEntityId: newTask.id,
        });

        return {
          success: true,
          message: `Done! I created "${craftedTask.title}" and assigned it to ${assigneeName}${assignReason ? ` (${assignReason})` : ''}. It's due ${craftedTask.suggestedDueDate.toLocaleDateString()}.`,
          entityCreated: { type: 'task', id: newTask.id, name: craftedTask.title },
        };
      } catch (error) {
        console.error('[Smart Task Creation Error]:', error);
        // Fall through to basic task creation
      }
    }
    
    // Basic task creation with explicit assignee
    const dueDate = this.parseDateSafely(slots.dueDate || slots.due_date);
    let assigneeId = slots.assignee || slots.assigneeId || context.userId;
    
    // Try to find assignee by name if provided
    if (slots.assignee_name && typeof slots.assignee_name === 'string') {
      const orgUsers = await db.select({ id: users.id, name: users.name }).from(users)
        .where(eq(users.organizationId, context.organizationId));
      const found = orgUsers.find(u => u.name.toLowerCase().includes(slots.assignee_name.toLowerCase()));
      if (found) assigneeId = found.id;
    }
    
    const taskTitle = slots.title || slots.topic || 'New Task';
    
    const [newTask] = await db.insert(tasks).values({
      title: taskTitle,
      description: slots.description || taskTitle,
      assigneeId,
      assignerId: context.userId,
      type: slots.type || 'operations',
      priority: slots.priority || 'Medium',
      difficulty: slots.difficulty || 'Medium',
      status: 'Pending',
      dueDate,
    }).returning();

    const assignee = await db.select({ name: users.name }).from(users).where(eq(users.id, assigneeId)).limit(1);
    const assigneeName = assignee[0]?.name || 'you';

    await this.logAction(context, 'task_created', 'tasks', `Created task: ${taskTitle}`, {
      inputData: slots,
      outputData: { taskId: newTask.id },
      relatedEntityType: 'task',
      relatedEntityId: newTask.id,
    });

    return {
      success: true,
      message: `Done! I created "${taskTitle}" and assigned it to ${assigneeName}. It's due ${dueDate.toLocaleDateString()}.`,
      entityCreated: { type: 'task', id: newTask.id, name: taskTitle },
    };
  }

  private async executeScheduleMeeting(context: AriaContext, slots: Record<string, any>) {
    const originalMessage = (slots._originalMessage || '').toLowerCase();
    
    // GUARD: Detect reschedule keywords and redirect to update_meeting
    if (/\b(reschedule|move|postpone|push\s+back|change\s+the\s+meeting|shift)\b/i.test(originalMessage)) {
      console.log('[ARIA] Detected reschedule in schedule_meeting, redirecting to update_meeting');
      return this.executeUpdateMeeting(context, {
        ...slots,
        meeting_identifier: slots.title || slots.topic,
        new_date: slots.date,
        new_time: slots.time,
      });
    }
    
    // Extract meeting title - try slots first, then parse from message
    let meetingTitle = slots.title || slots.topic || slots.agenda;
    
    // If no title, try to extract from original message
    if (!meetingTitle && slots._originalMessage) {
      const msg = slots._originalMessage;
      // Try patterns like "meeting with X" or "meeting about X"
      const withMatch = msg.match(/meeting\s+with\s+([^,\.]+)/i);
      const aboutMatch = msg.match(/meeting\s+(?:about|for|regarding)\s+([^,\.]+)/i);
      if (withMatch) {
        meetingTitle = `Meeting with ${withMatch[1].trim()}`;
      } else if (aboutMatch) {
        meetingTitle = aboutMatch[1].trim();
      }
    }
    
    meetingTitle = meetingTitle || 'Team Meeting';
    const userTimezone = context.timezone || 'Europe/London'; // User's timezone preference
    
    // Parse date using the robust parser that handles natural language
    const meetingDate = this.parseDateSafely(slots.date);
    
    // Validate parsed date
    if (isNaN(meetingDate.getTime())) {
      return {
        success: false,
        message: `I couldn't understand the date "${slots.date}". Please try something like "tomorrow", "next Monday", or "December 15".`,
      };
    }
    
    // Parse time from user input
    const time = this.parseTimeSafely(slots.time);
    
    // Build a date string that represents the local time in user's timezone
    const year = meetingDate.getFullYear();
    const month = String(meetingDate.getMonth() + 1).padStart(2, '0');
    const day = String(meetingDate.getDate()).padStart(2, '0');
    const hours = String(time.hours).padStart(2, '0');
    const minutes = String(time.minutes).padStart(2, '0');
    const localDateTimeString = `${year}-${month}-${day}T${hours}:${minutes}:00`;
    
    // Validate timezone before conversion
    const validTimezones: Record<string, string> = {
      'PST': 'America/Los_Angeles',
      'PDT': 'America/Los_Angeles',
      'EST': 'America/New_York',
      'EDT': 'America/New_York',
      'CST': 'America/Chicago',
      'CDT': 'America/Chicago',
      'MST': 'America/Denver',
      'MDT': 'America/Denver',
      'GMT': 'Europe/London',
      'BST': 'Europe/London',
      'CET': 'Europe/Paris',
      'CEST': 'Europe/Paris',
      'IST': 'Asia/Kolkata',
      'JST': 'Asia/Tokyo',
      'AEST': 'Australia/Sydney',
      'AEDT': 'Australia/Sydney',
    };
    const normalizedTimezone = validTimezones[userTimezone.toUpperCase()] || userTimezone;
    
    // Convert the user's local time to UTC for storage
    let startTime: Date;
    try {
      startTime = fromZonedTime(localDateTimeString, normalizedTimezone);
      // Validate the conversion succeeded
      if (isNaN(startTime.getTime())) {
        throw new Error('Invalid date conversion');
      }
    } catch (e) {
      return {
        success: false,
        message: `I couldn't schedule the meeting with your timezone "${userTimezone}". Please update your timezone in your profile settings or contact support.`,
      };
    }
    
    // Validate final date
    if (isNaN(startTime.getTime())) {
      return {
        success: false,
        message: `I couldn't schedule the meeting for that time. Please try again with a specific time like "3pm" or "10:00".`,
      };
    }
    
    // Format display time in 12-hour format
    const displayTime = time.hours > 12 
      ? `${time.hours - 12}:${time.minutes.toString().padStart(2, '0')} PM`
      : time.hours === 12 
        ? `12:${time.minutes.toString().padStart(2, '0')} PM`
        : time.hours === 0 
          ? `12:${time.minutes.toString().padStart(2, '0')} AM`
          : `${time.hours}:${time.minutes.toString().padStart(2, '0')} AM`;
    
    const duration = slots.duration || 60;
    const endTime = new Date(startTime.getTime() + duration * 60000);
    const forceSchedule = slots.force_schedule || false;

    // === CONFLICT DETECTION FOR EMPLOYEES ===
    // Only check conflicts if not forcing the schedule
    if (!forceSchedule) {
      const conflicts: { name: string; conflictingMeeting: string; time: string }[] = [];
      
      // Check organizer's schedule first
      const organizerConflicts = await db.select({
        id: meetings.id,
        title: meetings.title,
        startTime: meetings.startTime,
        endTime: meetings.endTime,
      })
      .from(meetings)
      .where(and(
        eq(meetings.organizationId, context.organizationId),
        eq(meetings.status, 'scheduled'),
        // Check for time overlap: new meeting overlaps with existing (back-to-back allowed)
        lt(meetings.startTime, endTime),
        sql`${meetings.endTime} > ${startTime}`,
        // Either organizer or attendee of the meeting
        or(
          eq(meetings.organizerId, context.userId),
          sql`EXISTS (SELECT 1 FROM meeting_attendees WHERE meeting_attendees.meeting_id = meetings.id AND meeting_attendees.user_id = ${context.userId})`
        )
      ));
      
      if (organizerConflicts.length > 0) {
        for (const conflict of organizerConflicts) {
          const conflictTime = conflict.startTime ? new Date(conflict.startTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'unknown time';
          conflicts.push({
            name: 'You',
            conflictingMeeting: conflict.title || 'Untitled meeting',
            time: conflictTime
          });
        }
      }
      
      // Get participants to check (for non-all-employees case, we'll check after parsing)
      const attendees = slots.attendees || slots.participants || slots.invitees || [];
      const attendeeNames = slots.attendee_names || slots.participant_names || [];
      let parsedAttendees: string[] = [];
      if (attendeeNames.length > 0) {
        parsedAttendees = Array.isArray(attendeeNames) ? attendeeNames : [attendeeNames];
      } else if (typeof attendees === 'string') {
        parsedAttendees = attendees.split(/,|and/).map((n: string) => n.trim()).filter(Boolean);
      } else if (Array.isArray(attendees)) {
        parsedAttendees = attendees;
      }
      
      const inviteAllEmployees = parsedAttendees.some(a => 
        a.toUpperCase() === 'ALL_EMPLOYEES' || 
        a.toUpperCase() === 'ALL_TEAM' || 
        a.toUpperCase() === 'EVERYONE'
      );
      
      // Only check attendee conflicts if we have specific attendees to invite
      // Skip if no attendees specified (organizer-only meeting)
      let employeesToCheck: { id: string; name: string; role: string }[] = [];
      
      if (inviteAllEmployees) {
        // Get all employees when inviting everyone
        const teamMembers = await db.select({ id: users.id, name: users.name, role: users.role })
          .from(users)
          .where(and(
            eq(users.organizationId, context.organizationId),
            eq(users.role, 'Employee') // Only check employees per user's requirement
          ));
        employeesToCheck = teamMembers;
      } else if (parsedAttendees.length > 0) {
        // Only check specific named attendees who are employees
        const teamMembers = await db.select({ id: users.id, name: users.name, role: users.role })
          .from(users)
          .where(and(
            eq(users.organizationId, context.organizationId),
            eq(users.role, 'Employee')
          ));
        employeesToCheck = teamMembers.filter(m => 
          parsedAttendees.some(name => 
            m.name.toLowerCase().includes(name.toLowerCase()) || 
            name.toLowerCase().includes(m.name.toLowerCase())
          )
        );
      }
      // If no attendees specified, employeesToCheck stays empty - only organizer checked
      
      // Check each employee's schedule
      for (const employee of employeesToCheck) {
        if (employee.id === context.userId) continue; // Already checked organizer
        
        const employeeConflicts = await db.select({
          id: meetings.id,
          title: meetings.title,
          startTime: meetings.startTime,
        })
        .from(meetings)
        .where(and(
          eq(meetings.organizationId, context.organizationId),
          eq(meetings.status, 'scheduled'),
          lt(meetings.startTime, endTime),
          sql`${meetings.endTime} > ${startTime}`,
          or(
            eq(meetings.organizerId, employee.id),
            sql`EXISTS (SELECT 1 FROM meeting_attendees WHERE meeting_attendees.meeting_id = meetings.id AND meeting_attendees.user_id = ${employee.id})`
          )
        ))
        .limit(1);
        
        if (employeeConflicts.length > 0) {
          const conflict = employeeConflicts[0];
          const conflictTime = conflict.startTime ? new Date(conflict.startTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : 'unknown time';
          conflicts.push({
            name: employee.name,
            conflictingMeeting: conflict.title || 'another meeting',
            time: conflictTime
          });
        }
      }
      
      // If there are conflicts, warn the user and don't schedule yet
      if (conflicts.length > 0) {
        const conflictList = conflicts.map(c => 
          `• ${c.name} has "${c.conflictingMeeting}" at ${c.time}`
        ).join('\n');
        
        return {
          success: false,
          requiresConfirmation: true,
          message: `⚠️ Schedule conflict detected!\n\n${conflictList}\n\nThe meeting time overlaps with existing schedules. To proceed anyway, just say "yes", "go ahead", or "they are aware".`,
          conflictDetails: conflicts
        };
      }
    }
    // === END CONFLICT DETECTION ===

    // === TIMEZONE CONVENIENCE & WEEKEND CHECK ===
    const warnings: string[] = [];
    
    // Check branch working schedule if organizer has a branch
    if (context.branchId) {
      const branchSchedule = await this.getBranchSchedule(context.branchId);
      if (branchSchedule) {
        const scheduleCheck = this.checkBranchSchedule(startTime, endTime, branchSchedule, userTimezone);
        if (scheduleCheck.isOutsideHours) {
          warnings.push(`⚠️ ${scheduleCheck.reason}`);
        }
      }
    }
    
    // Check if meeting is on a weekend for the organizer
    if (this.isWeekend(startTime, userTimezone)) {
      warnings.push(`This meeting falls on a weekend in your timezone`);
    }
    
    // Check organizer's convenience
    const organizerConvenience = this.checkTimezoneConvenience(startTime, userTimezone);
    if (organizerConvenience.isInconvenient) {
      warnings.push(`The meeting is at ${organizerConvenience.localHour}:00 (${organizerConvenience.reason}) in your timezone`);
    }
    
    // Check attendees' convenience if we have specific attendees
    const attendeesForCheck = slots.attendees || slots.participants || slots.invitees || [];
    const attendeeNamesForCheck = slots.attendee_names || slots.participant_names || [];
    let parsedAttendeesForCheck: string[] = [];
    if (attendeeNamesForCheck.length > 0) {
      parsedAttendeesForCheck = Array.isArray(attendeeNamesForCheck) ? attendeeNamesForCheck : [attendeeNamesForCheck];
    } else if (typeof attendeesForCheck === 'string') {
      parsedAttendeesForCheck = attendeesForCheck.split(/,|and/).map((n: string) => n.trim()).filter(Boolean);
    } else if (Array.isArray(attendeesForCheck)) {
      parsedAttendeesForCheck = attendeesForCheck;
    }
    
    if (parsedAttendeesForCheck.length > 0 && !parsedAttendeesForCheck.some(a => ['ALL_EMPLOYEES', 'ALL_TEAM', 'EVERYONE'].includes(a.toUpperCase()))) {
      const allTeamMembers = await db.select({ id: users.id, name: users.name })
        .from(users)
        .where(eq(users.organizationId, context.organizationId));
      
      for (const attendeeName of parsedAttendeesForCheck) {
        const member = allTeamMembers.find(m => m.name.toLowerCase().includes(attendeeName.toLowerCase()) || attendeeName.toLowerCase().includes(m.name.toLowerCase()));
        if (member) {
          const memberTz = await this.getUserTimezone(member.id);
          const memberConvenience = this.checkTimezoneConvenience(startTime, memberTz);
          if (memberConvenience.isInconvenient) {
            const localTimeStr = formatInTimeZone(startTime, memberTz, 'h:mm a');
            warnings.push(`For ${member.name}, this meeting is at ${localTimeStr} (${memberConvenience.reason}) in their timezone`);
          }
          if (this.isWeekend(startTime, memberTz)) {
            warnings.push(`This falls on a weekend for ${member.name}`);
          }
        }
      }
    }
    
    // If we have warnings and not forcing, warn the user
    if (warnings.length > 0 && !forceSchedule) {
      const warningList = warnings.map(w => `• ${w}`).join('\n');
      return {
        success: false,
        requiresConfirmation: true,
        message: `⏰ Just a heads up before scheduling:\n\n${warningList}\n\nIf you'd still like to schedule this meeting, just confirm by saying "yes", "go ahead", or "they are aware".`,
        warnings
      };
    }
    // === END TIMEZONE CONVENIENCE CHECK ===

    // === CRM CLIENT LOOKUP ===
    // Check if any attendee is a CRM client (for external/client meetings)
    let crmClient: { id: string; name: string; email: string | null; company: string; notes: string | null; dealDescription: string | null } | null = null;
    let crmWorkboardTips: string[] = [];
    
    const clientName = slots.client_name || slots.customer_name;
    const clientCompany = slots.client_company || slots.customer_company;
    
    if (clientName || clientCompany) {
      // Look up CRM client by name or company
      const crmClients = await db.select({
        id: clients.id,
        name: clients.name,
        email: clients.email,
        company: clients.company,
        notes: clients.notes,
        dealDescription: clients.dealDescription
      })
      .from(clients)
      .where(and(
        eq(clients.organizationId, context.organizationId),
        clientName 
          ? sql`LOWER(${clients.name}) LIKE ${'%' + clientName.toLowerCase() + '%'}`
          : sql`LOWER(${clients.company}) LIKE ${'%' + clientCompany.toLowerCase() + '%'}`
      ))
      .limit(1);
      
      if (crmClients.length > 0) {
        crmClient = crmClients[0];
        console.log(`[ARIA Meeting] Found CRM client: ${crmClient.name} (${crmClient.company})`);
        
        // Check for workboard with analyzer tips
        const clientWorkboard = await db.select({
          managerSuggestions: workboards.managerSuggestions,
          researchData: workboards.researchData
        })
        .from(workboards)
        .where(and(
          eq(workboards.organizationId, context.organizationId),
          eq(workboards.crmLeadId, crmClient.id)
        ))
        .limit(1);
        
        if (clientWorkboard.length > 0) {
          const suggestions = clientWorkboard[0].managerSuggestions as any[];
          if (suggestions && Array.isArray(suggestions)) {
            crmWorkboardTips = suggestions.slice(0, 3).map((s: any) => s.suggestion || s.text || s);
          }
        }
      }
    }
    // === END CRM CLIENT LOOKUP ===

    // === CHECK CRM CLIENT EMAIL ===
    // If CRM client found but no email, check if user provided one or ask for it
    const skipEmailCheck = slots.skip_email_check || /just schedule|schedule anyway|proceed anyway|no email|without email/i.test(originalMessage);
    
    // Check if user provided email in this message
    const emailsFromMessage = originalMessage.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
    const providedEmail = slots.external_email || slots.guest_email || emailsFromMessage[0];
    
    if (crmClient && !crmClient.email && !skipEmailCheck && !providedEmail) {
      return {
        success: false,
        requiresConfirmation: true,
        message: `📧 I found ${crmClient.name} from ${crmClient.company} in your CRM, but they don't have an email address on file.\n\nTo send them a meeting invite, please provide their email address. Or say "just schedule the meeting" to proceed without sending an invite to them.`,
      };
    }
    
    // If user provided email, update the CRM client's email record for future use
    if (crmClient && !crmClient.email && providedEmail) {
      try {
        await db.update(clients)
          .set({ email: providedEmail, updatedAt: new Date() })
          .where(eq(clients.id, crmClient.id));
        crmClient.email = providedEmail;
        console.log(`[ARIA Meeting] Updated CRM client ${crmClient.name} with email: ${providedEmail}`);
      } catch (e) {
        console.error('[ARIA Meeting] Failed to update CRM client email:', e);
      }
    }
    // === END CRM CLIENT EMAIL CHECK ===

    // Determine if this is an external/client meeting - trust OpenAI's extraction
    // Fallback: if external_email is provided, it's implicitly external
    const hasExternalGuest = !!(slots.external_email || slots.guest_email || crmClient);
    const isExternal = slots.external || slots.is_external || hasExternalGuest;
    
    // Generate a better meeting description if not provided
    let meetingDesc = slots.agenda || slots.description || '';
    if (!meetingDesc && crmClient) {
      meetingDesc = `Meeting with ${crmClient.name} from ${crmClient.company}${crmClient.dealDescription ? ` regarding ${crmClient.dealDescription}` : ''}`;
    } else if (!meetingDesc && meetingTitle !== 'Team Meeting') {
      meetingDesc = `Discussion: ${meetingTitle}`;
    }
    
    const [newMeeting] = await db.insert(meetings).values({
      title: meetingTitle,
      description: meetingDesc || meetingTitle,
      organizerId: context.userId,
      organizationId: context.organizationId,
      startTime,
      endTime,
      timezone: userTimezone,
      type: isExternal ? 'client_meeting' : 'meeting',
      isExternal,
      status: 'scheduled',
    }).returning();

    // Handle attendees (internal team members)
    const attendeesAdded: string[] = [];
    const attendees = slots.attendees || slots.participants || slots.invitees || [];
    const attendeeNames = slots.attendee_names || slots.participant_names || [];
    
    // Parse attendee names from message if not explicitly provided
    let parsedAttendees: string[] = [];
    if (attendeeNames.length > 0) {
      parsedAttendees = Array.isArray(attendeeNames) ? attendeeNames : [attendeeNames];
    } else if (typeof attendees === 'string') {
      parsedAttendees = attendees.split(/,|and/).map((n: string) => n.trim()).filter(Boolean);
    } else if (Array.isArray(attendees)) {
      parsedAttendees = attendees;
    }
    
    console.log(`[ARIA Meeting] Parsed attendees:`, parsedAttendees);
    
    // OpenAI extracts attendees - no need for pattern matching on "with X"
    
    // Find and add internal attendees
    const teamMembers = await db.select({ id: users.id, name: users.name, email: users.email })
      .from(users)
      .where(eq(users.organizationId, context.organizationId));
    
    // Check if OpenAI's reasoning determined this should be all employees
    const inviteAllEmployees = parsedAttendees.some(a => 
      a.toUpperCase() === 'ALL_EMPLOYEES' || 
      a.toUpperCase() === 'ALL_TEAM' || 
      a.toUpperCase() === 'EVERYONE'
    );
    
    console.log(`[ARIA Meeting] Invite all employees: ${inviteAllEmployees}, attendee count: ${parsedAttendees.length}`);
    
    if (inviteAllEmployees) {
      // Add all team members except the organizer
      for (const member of teamMembers) {
        if (member.id !== context.userId) {
          try {
            await db.insert(meetingAttendees).values({
              meetingId: newMeeting.id,
              userId: member.id,
              attendeeType: 'internal',
              status: 'pending',
            });
            attendeesAdded.push(member.name);
            
            // Send notification based on user's preference
            const meetingTime = startTime.toISOString().split('T');
            const dateStr = meetingTime[0];
            const timeStr = meetingTime[1]?.slice(0, 5) || '';
            const meetingDesc = (slots.agenda || slots.description || '').slice(0, 100);
            
            const sendViaTelegram = await shouldSendTelegram(member.id);
            const sendViaEmail = await shouldSendEmail(member.id);
            
            console.log(`[ARIA Meeting] Notifying ${member.name} (${member.email}): telegram=${sendViaTelegram}, email=${sendViaEmail}`);
            
            if (sendViaTelegram) {
              try {
                await telegramBot.notifyEmployeeMeetingReminder(
                  member.id,
                  {
                    id: newMeeting.id,
                    title: meetingTitle,
                    startTime: startTime,
                    location: slots.location || null,
                    organizerName: context.userName || 'Meeting Organizer',
                    description: meetingDesc || undefined
                  }
                );
                console.log(`[ARIA Meeting] Telegram notification sent to ${member.name}`);
              } catch (tgErr) {
                console.error(`[ARIA Meeting] Telegram notification failed for ${member.name}:`, tgErr);
              }
            }
            
            if (sendViaEmail && member.email) {
              try {
                // Get recipient's timezone for localized email
                const recipientTz = await this.getUserTimezone(member.id);
                const localTime = formatInTimeZone(startTime, recipientTz, 'h:mm a');
                const localDate = formatInTimeZone(startTime, recipientTz, 'EEEE, MMMM d, yyyy');
                const tzDisplay = recipientTz.includes('/') ? recipientTz.split('/').pop()?.replace(/_/g, ' ') : recipientTz;
                
                await sendEmail({
                  to: member.email,
                  from: `Al Basel Real Estate Brokers <noreply@${process.env.MAILGUN_DOMAIN || 'teamitsuite.com'}>`,
                  subject: `Meeting Invitation: ${meetingTitle}`,
                  html: `
                    <h2>You've been invited to a meeting</h2>
                    <p><strong>Meeting:</strong> ${meetingTitle}</p>
                    <p><strong>When:</strong> ${localDate} at ${localTime} (${tzDisplay})</p>
                    <p><strong>From:</strong> ${context.userName || 'Meeting Organizer'}</p>
                    ${meetingDesc ? `<p><strong>Details:</strong> ${meetingDesc}</p>` : ''}
                  `
                });
                console.log(`[ARIA Meeting] Email notification sent to ${member.name} at ${member.email}`);
              } catch (emailErr) {
                console.error(`[ARIA Meeting] Email notification failed for ${member.name}:`, emailErr);
              }
            }
          } catch (err) {
            console.error('[ARIA] Failed to add attendee:', err);
          }
        }
      }
    } else if (parsedAttendees.length > 0) {
      for (const attendeeName of parsedAttendees) {
        const searchName = attendeeName.toLowerCase().trim();
        const searchParts = searchName.split(/\s+/).filter(Boolean);
        
        // Score-based matching: higher score = better match
        let bestMatch: { member: typeof teamMembers[0]; score: number } | null = null;
        
        for (const m of teamMembers) {
          const memberName = m.name.toLowerCase();
          const memberParts = memberName.split(/\s+/).filter(Boolean);
          let score = 0;
          
          // Exact full name match = highest score
          if (memberName === searchName) {
            score = 100;
          }
          // Full name contains search (e.g., "Pascal" matches "Pascal Lopty")
          else if (memberName.includes(searchName)) {
            score = 80;
          }
          // Search contains full name
          else if (searchName.includes(memberName)) {
            score = 70;
          }
          // Check individual name parts
          else {
            let partsMatched = 0;
            for (const searchPart of searchParts) {
              if (searchPart.length < 2) continue; // Skip very short parts
              for (const memberPart of memberParts) {
                // Exact part match
                if (memberPart === searchPart) {
                  partsMatched += 2;
                }
                // Part starts with search or vice versa
                else if (memberPart.startsWith(searchPart) || searchPart.startsWith(memberPart)) {
                  partsMatched += 1;
                }
              }
            }
            // Score based on how many parts matched, weighted by search complexity
            if (partsMatched > 0) {
              score = Math.min(60, partsMatched * 15);
            }
          }
          
          // Only consider matches with score > 0 and better than current best
          if (score > 0 && (!bestMatch || score > bestMatch.score)) {
            bestMatch = { member: m, score };
          }
        }
        
        const member = bestMatch?.member;
        
        if (member && member.id !== context.userId) {
          try {
            await db.insert(meetingAttendees).values({
              meetingId: newMeeting.id,
              userId: member.id,
              attendeeType: 'internal',
              status: 'pending',
            });
            attendeesAdded.push(member.name);
            
            // Send notification based on user's preference (Telegram, Email, or Both)
            const meetingTime = startTime.toISOString().split('T');
            const dateStr = meetingTime[0];
            const timeStr = meetingTime[1]?.slice(0, 5) || '';
            const meetingDesc = (slots.agenda || slots.description || '').slice(0, 100);
            
            // Check user's notification preferences
            const sendViaTelegram = await shouldSendTelegram(member.id);
            const sendViaEmail = await shouldSendEmail(member.id);
            
            console.log(`[ARIA Meeting] Notifying specific attendee ${member.name} (${member.email}): telegram=${sendViaTelegram}, email=${sendViaEmail}`);
            
            if (sendViaTelegram) {
              try {
                await telegramBot.notifyEmployeeMeetingReminder(
                  member.id,
                  {
                    id: newMeeting.id,
                    title: meetingTitle,
                    startTime: startTime,
                    location: slots.location || null,
                    organizerName: context.userName || 'Meeting Organizer',
                    description: meetingDesc || undefined
                  }
                );
                console.log(`[ARIA Meeting] Telegram notification sent to ${member.name}`);
              } catch (tgErr) {
                console.error(`[ARIA Meeting] Telegram notification failed for ${member.name}:`, tgErr);
              }
            }
            
            if (sendViaEmail && member.email) {
              try {
                // Get recipient's timezone for localized email
                const recipientTz = await this.getUserTimezone(member.id);
                const localTime = formatInTimeZone(startTime, recipientTz, 'h:mm a');
                const localDate = formatInTimeZone(startTime, recipientTz, 'EEEE, MMMM d, yyyy');
                const tzDisplay = recipientTz.includes('/') ? recipientTz.split('/').pop()?.replace(/_/g, ' ') : recipientTz;
                
                await sendEmail({
                  to: member.email,
                  from: `Al Basel Real Estate Brokers <noreply@${process.env.MAILGUN_DOMAIN || 'teamitsuite.com'}>`,
                  subject: `Meeting Invitation: ${meetingTitle}`,
                  html: `
                    <h2>You've been invited to a meeting</h2>
                    <p><strong>Meeting:</strong> ${meetingTitle}</p>
                    <p><strong>When:</strong> ${localDate} at ${localTime} (${tzDisplay})</p>
                    <p><strong>From:</strong> ${context.userName || 'Meeting Organizer'}</p>
                    ${meetingDesc ? `<p><strong>Details:</strong> ${meetingDesc}</p>` : ''}
                  `
                });
                console.log(`[ARIA Meeting] Email notification sent to ${member.name} at ${member.email}`);
              } catch (emailErr) {
                console.error(`[ARIA Meeting] Email notification failed for ${member.name}:`, emailErr);
              }
            }
          } catch (err) {
            console.error('[ARIA] Failed to add attendee:', err);
          }
        }
      }
    }
    
    // Handle external guests (email-based)
    const externalGuests = slots.external_guests || slots.guests || [];
    const guestsAdded: string[] = [];
    
    // Check for external email - from OpenAI's extraction or parsed from message
    const emailsInMessage = originalMessage.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
    const guestEmail = slots.external_email || slots.guest_email || emailsInMessage[0];
    
    if (externalGuests.length > 0 || guestEmail || crmClient) {
      let guestList: Array<{ name?: string; email: string; company?: string }> = [];
      const addedEmails = new Set<string>();
      
      // Add CRM client if found and has email
      if (crmClient?.email) {
        guestList.push({ name: crmClient.name, email: crmClient.email, company: crmClient.company });
        addedEmails.add(crmClient.email.toLowerCase());
      }
      
      // Add user-provided guest email if different from CRM client
      if (guestEmail && !addedEmails.has(guestEmail.toLowerCase())) {
        guestList.push({ name: slots.guest_name || 'Guest', email: guestEmail, company: slots.guest_company });
        addedEmails.add(guestEmail.toLowerCase());
      }
      
      // Add any additional external guests (dedupe by email)
      if (externalGuests.length > 0) {
        for (const guest of externalGuests) {
          if (guest.email && !addedEmails.has(guest.email.toLowerCase())) {
            guestList.push(guest);
            addedEmails.add(guest.email.toLowerCase());
          }
        }
      }
        
      const organization = await db.select().from(organizations)
        .where(eq(organizations.id, context.organizationId)).limit(1);
      
      for (const guest of guestList) {
        if (guest.email) {
          try {
            await db.insert(meetingAttendees).values({
              meetingId: newMeeting.id,
              externalName: guest.name || 'Guest',
              externalEmail: guest.email,
              externalCompany: guest.company,
              attendeeType: 'external',
              status: 'pending',
            });
            guestsAdded.push(guest.name || guest.email);
            
            // Send invitation email to external guest
            await sendMeetingInvitationEmail({
              to: guest.email,
              guestName: guest.name || 'Guest',
              meetingTitle,
              startTime,
              endTime,
              organizerName: context.userName || 'Meeting Organizer',
              organizationName: organization[0]?.name || 'Al Basel Real Estate Brokers',
              location: slots.location,
              description: slots.agenda || slots.description,
            });
          } catch (err) {
            console.error('[ARIA] Failed to add external guest:', err);
          }
        }
      }
    }

    await this.logAction(context, 'meeting_scheduled', 'meetings', `Scheduled meeting: ${meetingTitle}`, {
      inputData: slots,
      outputData: { meetingId: newMeeting.id, attendees: attendeesAdded, guests: guestsAdded },
      relatedEntityType: 'meeting',
      relatedEntityId: newMeeting.id,
    });

    // Sync to external calendars (Google Calendar and Outlook)
    let calendarSyncResults: string[] = [];
    let externalEventId: string | null = null;
    let externalCalendarType: string | null = null;
    
    // Try Google Calendar sync
    try {
      const isGoogleConnected = await calendarService.isUserCalendarConnected(context.userId);
      if (isGoogleConnected) {
        const googleEvent = await calendarService.createUserEvent(
          context.userId,
          meetingTitle,
          startTime,
          endTime,
          { description: slots.agenda || slots.description || meetingTitle }
        );
        if (googleEvent) {
          calendarSyncResults.push('Google Calendar');
          externalEventId = googleEvent.id;
          externalCalendarType = 'google';
          console.log('[ARIA] Meeting synced to Google Calendar:', googleEvent.id);
        }
      }
    } catch (err) {
      console.error('[ARIA] Google Calendar sync failed:', err);
    }
    
    // Try Outlook Calendar sync (sync to BOTH calendars if both connected)
    let outlookEventId: string | null = null;
    try {
      const isOutlookConnected = await outlookService.isUserOutlookConnected(context.userId);
      if (isOutlookConnected) {
        const outlookEvent = await outlookService.createUserEvent(
          context.userId,
          meetingTitle,
          startTime,
          endTime,
          { body: slots.agenda || slots.description || meetingTitle }
        );
        if (outlookEvent) {
          calendarSyncResults.push('Outlook');
          outlookEventId = outlookEvent.id;
          // If Google wasn't synced, use Outlook as primary
          if (!externalEventId) {
            externalEventId = outlookEvent.id;
            externalCalendarType = 'outlook';
          }
          console.log('[ARIA] Meeting synced to Outlook Calendar:', outlookEvent.id);
        }
      }
    } catch (err) {
      console.error('[ARIA] Outlook Calendar sync failed:', err);
    }
    
    // Update meeting with external calendar info
    if (externalEventId && externalCalendarType) {
      await db.update(meetings)
        .set({ externalEventId, externalCalendarType })
        .where(eq(meetings.id, newMeeting.id));
      console.log('[ARIA] Stored external event ID:', externalEventId, 'type:', externalCalendarType);
    }

    const dateStr = startTime.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const syncNote = calendarSyncResults.length > 0 
      ? ` I've also added it to your ${calendarSyncResults.join(' and ')}.`
      : '';
    
    // Build attendee note
    let attendeeNote = '';
    if (attendeesAdded.length > 0 || guestsAdded.length > 0) {
      const allInvited = [...attendeesAdded, ...guestsAdded];
      attendeeNote = ` I've invited ${allInvited.join(', ')} and sent them notifications.`;
    }
    
    // Include CRM tips if this is a client meeting with workboard insights
    let crmTipsNote = '';
    if (crmClient && crmWorkboardTips.length > 0) {
      crmTipsNote = `\n\n💡 **Tips for this client:**\n${crmWorkboardTips.map(tip => `• ${tip}`).join('\n')}`;
    } else if (crmClient) {
      crmTipsNote = `\n\n📋 **Client info:** ${crmClient.name} from ${crmClient.company}${crmClient.dealDescription ? ` - ${crmClient.dealDescription}` : ''}`;
    }
    
    return {
      success: true,
      message: `Meeting scheduled! "${meetingTitle}" is set for ${dateStr} at ${displayTime}.${attendeeNote}${syncNote}${crmTipsNote}`,
      entityCreated: { type: 'meeting', id: newMeeting.id, name: meetingTitle },
    };
  }
  
  private async executeUpdateMeeting(context: AriaContext, slots: Record<string, any>) {
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
    const meetingId = slots.meeting_id || slots.meetingId;
    const originalMessage = slots._originalMessage || '';
    
    // Fetch all relevant meetings
    const orgMeetings = await db.select().from(meetings)
      .where(and(
        eq(meetings.organizationId, context.organizationId),
        isManager ? sql`1=1` : eq(meetings.organizerId, context.userId)
      ))
      .orderBy(desc(meetings.startTime))
      .limit(50);
    
    if (orgMeetings.length === 0) {
      return { success: false, message: `You don't have any meetings to update.` };
    }
    
    // Find meeting - prefer direct ID lookup, otherwise use OpenAI resolver
    let meeting = null;
    let extractedUpdates: Record<string, any> = {};
    
    if (meetingId) {
      const [found] = await db.select().from(meetings).where(eq(meetings.id, meetingId)).limit(1);
      meeting = found;
    } else {
      // Use OpenAI to understand which meeting the user means
      const resolution = await this.resolveEntityWithOpenAI(
        originalMessage,
        orgMeetings,
        'meeting',
        (m) => `"${m.title}" on ${new Date(m.startTime).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} at ${new Date(m.startTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`
      );
      
      console.log('[ARIA Update Meeting] OpenAI resolution:', resolution);
      
      if (resolution.matchedEntity && resolution.confidence >= 60) {
        meeting = resolution.matchedEntity;
        extractedUpdates = resolution.extractedUpdates || {};
      } else if (resolution.confidence < 60 && resolution.confidence > 0) {
        // Low confidence - ask for clarification
        const meetingList = orgMeetings.slice(0, 5).map(m => 
          `- "${m.title}" on ${new Date(m.startTime).toLocaleDateString()}`
        ).join('\n');
        return {
          success: false,
          message: `I'm not sure which meeting you mean. Here are your recent ones:\n${meetingList}\n\nWhich one would you like to update?`,
        };
      }
    }
    
    if (!meeting) {
      const meetingList = orgMeetings.slice(0, 5).map(m => 
        `- "${m.title}" on ${new Date(m.startTime).toLocaleDateString()}`
      ).join('\n');
      return {
        success: false,
        message: `I couldn't find that meeting. Here are your recent ones:\n${meetingList}\n\nWhich one would you like to update?`,
      };
    }
    
    // Check permission
    if (meeting.organizerId !== context.userId && !isManager) {
      return {
        success: false,
        message: `You can only update meetings you organized. Please contact the meeting organizer to make changes.`,
      };
    }
    
    // Merge OpenAI extracted updates with any slots passed directly
    const finalUpdates = { ...extractedUpdates, ...slots };
    
    // Build database updates
    const updates: any = {};
    if (finalUpdates.new_title) updates.title = finalUpdates.new_title;
    if (finalUpdates.new_description || finalUpdates.agenda) updates.description = finalUpdates.new_description || finalUpdates.agenda;
    if (finalUpdates.new_date || finalUpdates.new_time) {
      const newDate = finalUpdates.new_date ? this.parseDateSafely(finalUpdates.new_date) : new Date(meeting.startTime);
      const newTime = finalUpdates.new_time ? this.parseTimeSafely(finalUpdates.new_time) : {
        hours: new Date(meeting.startTime).getHours(),
        minutes: new Date(meeting.startTime).getMinutes()
      };
      
      // Apply timezone conversion like in schedule_meeting
      const userTimezone = context.timezone || 'Europe/London';
      const validTimezones: Record<string, string> = {
        'PST': 'America/Los_Angeles', 'PDT': 'America/Los_Angeles',
        'EST': 'America/New_York', 'EDT': 'America/New_York',
        'CST': 'America/Chicago', 'CDT': 'America/Chicago',
        'MST': 'America/Denver', 'MDT': 'America/Denver',
        'GMT': 'Europe/London', 'BST': 'Europe/London',
        'CET': 'Europe/Paris', 'CEST': 'Europe/Paris',
        'IST': 'Asia/Kolkata', 'JST': 'Asia/Tokyo',
        'AEST': 'Australia/Sydney', 'AEDT': 'Australia/Sydney',
      };
      const normalizedTimezone = validTimezones[userTimezone.toUpperCase()] || userTimezone;
      
      // Build local time string and convert to UTC
      const year = newDate.getFullYear();
      const month = String(newDate.getMonth() + 1).padStart(2, '0');
      const day = String(newDate.getDate()).padStart(2, '0');
      const hours = String(newTime.hours).padStart(2, '0');
      const minutes = String(newTime.minutes).padStart(2, '0');
      const localDateTimeString = `${year}-${month}-${day}T${hours}:${minutes}:00`;
      
      try {
        updates.startTime = fromZonedTime(localDateTimeString, normalizedTimezone);
        // Calculate end time based on original duration
        const originalDuration = new Date(meeting.endTime).getTime() - new Date(meeting.startTime).getTime();
        updates.endTime = new Date(updates.startTime.getTime() + originalDuration);
        console.log('[ARIA Update Meeting] New time in user TZ:', localDateTimeString, '-> UTC:', updates.startTime);
      } catch (e) {
        newDate.setHours(newTime.hours, newTime.minutes, 0, 0);
        updates.startTime = newDate;
        const originalDuration = new Date(meeting.endTime).getTime() - new Date(meeting.startTime).getTime();
        updates.endTime = new Date(newDate.getTime() + originalDuration);
      }
    }
    if (finalUpdates.new_status || finalUpdates.status) updates.status = finalUpdates.new_status || finalUpdates.status;
    
    // Update the meeting
    const [updatedMeeting] = await db.update(meetings)
      .set(updates)
      .where(eq(meetings.id, meeting.id))
      .returning();
    
    await this.logAction(context, 'meeting_updated', 'meetings', `Updated meeting: ${meeting.title}`, {
      inputData: slots,
      outputData: { meetingId: meeting.id, updates },
      relatedEntityType: 'meeting',
      relatedEntityId: meeting.id,
    });
    
    // Build informative response - use user's timezone for display
    const userTimezone = context.timezone || 'Europe/London';
    const validTimezones: Record<string, string> = {
      'PST': 'America/Los_Angeles', 'PDT': 'America/Los_Angeles',
      'EST': 'America/New_York', 'EDT': 'America/New_York',
      'CST': 'America/Chicago', 'CDT': 'America/Chicago',
      'MST': 'America/Denver', 'MDT': 'America/Denver',
      'GMT': 'Europe/London', 'BST': 'Europe/London',
      'CET': 'Europe/Paris', 'CEST': 'Europe/Paris',
      'IST': 'Asia/Kolkata', 'JST': 'Asia/Tokyo',
      'AEST': 'Australia/Sydney', 'AEDT': 'Australia/Sydney',
      'WAT': 'Africa/Lagos', 'CAT': 'Africa/Johannesburg',
    };
    const displayTimezone = validTimezones[userTimezone.toUpperCase()] || userTimezone;
    
    let responseMsg = `Meeting "${meeting.title}" has been updated.`;
    if (updates.startTime) {
      const newDateStr = formatInTimeZone(updates.startTime, displayTimezone, 'EEE, MMM d');
      const newTimeStr = formatInTimeZone(updates.startTime, displayTimezone, 'h:mm a');
      responseMsg = `I've rescheduled "${meeting.title}" to ${newDateStr} at ${newTimeStr} your time.`;
    }
    
    return {
      success: true,
      message: responseMsg,
      entityCreated: { type: 'meeting', id: meeting.id, name: updatedMeeting.title },
    };
  }

  private async executeCancelMeeting(context: AriaContext, slots: Record<string, any>) {
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
    const originalMessage = slots._originalMessage || '';
    
    // Defensive check for required context
    if (!context.organizationId) {
      return { success: false, message: `I need to know your organization to cancel meetings. Please try again.` };
    }
    
    // Fetch all relevant meetings
    const orgMeetings = isManager
      ? await db.select().from(meetings)
          .where(and(
            eq(meetings.organizationId, context.organizationId),
            ne(meetings.status, 'cancelled')
          ))
          .orderBy(desc(meetings.startTime))
          .limit(50)
      : await db.select().from(meetings)
          .where(and(
            eq(meetings.organizationId, context.organizationId),
            eq(meetings.organizerId, context.userId),
            ne(meetings.status, 'cancelled')
          ))
          .orderBy(desc(meetings.startTime))
          .limit(50);
    
    if (orgMeetings.length === 0) {
      return { success: false, message: `You don't have any meetings to cancel.` };
    }
    
    // Use OpenAI to find the meeting
    const resolution = await this.resolveEntityWithOpenAI(
      originalMessage,
      orgMeetings,
      'meeting',
      (m) => `"${m.title}" on ${new Date(m.startTime).toLocaleDateString()} at ${new Date(m.startTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
    );
    
    console.log('[ARIA Cancel Meeting] OpenAI resolution:', resolution);
    
    let meeting = null;
    // Be more decisive - if we have a match with confidence >= 40%, use it
    // Only ask for clarification if confidence is very low or we have no match
    if (resolution.matchedEntity && resolution.confidence >= 40) {
      meeting = resolution.matchedEntity;
    } else if (orgMeetings.length === 1) {
      // If user only has one meeting, assume they mean that one
      meeting = orgMeetings[0];
      console.log('[ARIA Cancel Meeting] Only one meeting found, using it');
    } else if (resolution.confidence > 0 && resolution.confidence < 40) {
      // Low confidence with multiple options - show top 3 only
      const meetingList = orgMeetings.slice(0, 3).map(m => 
        `"${m.title}" on ${new Date(m.startTime).toLocaleDateString()}`
      ).join(', ');
      return {
        success: false,
        message: `Which meeting do you want to cancel? You have: ${meetingList}`,
      };
    }
    
    if (!meeting) {
      // No match at all - give a simple response
      if (orgMeetings.length <= 3) {
        const meetingList = orgMeetings.map(m => 
          `"${m.title}"`
        ).join(', ');
        return {
          success: false,
          message: `I couldn't find that meeting. You have: ${meetingList}. Which one?`,
        };
      }
      return {
        success: false,
        message: `Which meeting do you want to cancel? Please say the meeting name.`,
      };
    }
    
    // Cancel the meeting
    const [cancelledMeeting] = await db.update(meetings)
      .set({ status: 'cancelled' })
      .where(eq(meetings.id, meeting.id))
      .returning();
    
    await this.logAction(context, 'meeting_cancelled', 'meetings', `Cancelled meeting: ${meeting.title}`, {
      inputData: slots,
      outputData: { meetingId: meeting.id },
      relatedEntityType: 'meeting',
      relatedEntityId: meeting.id,
    });
    
    return {
      success: true,
      message: `Meeting "${meeting.title}" has been cancelled.`,
      entityCreated: { type: 'meeting', id: meeting.id, name: cancelledMeeting.title },
    };
  }

  private async executeUpdateTask(context: AriaContext, slots: Record<string, any>) {
    const taskId = slots.task_id || slots.taskId;
    const originalMessage = slots._originalMessage || '';
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
    
    // Get organization tasks
    const orgUsers = await db.select({ id: users.id }).from(users)
      .where(eq(users.organizationId, context.organizationId));
    const userIds = orgUsers.map(u => u.id);
    
    const orgTasks = await db.select().from(tasks)
      .where(isManager ? inArray(tasks.assignerId, userIds) : eq(tasks.assigneeId, context.userId))
      .orderBy(desc(tasks.createdAt))
      .limit(50);
    
    if (orgTasks.length === 0) {
      return { success: false, message: `You don't have any tasks to update.` };
    }
    
    // Find task - prefer direct ID lookup, otherwise use OpenAI resolver
    let task = null;
    let extractedUpdates: Record<string, any> = {};
    
    if (taskId) {
      const [found] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
      task = found;
    } else {
      // Use OpenAI to understand which task the user means
      const resolution = await this.resolveEntityWithOpenAI(
        originalMessage,
        orgTasks,
        'task',
        (t) => `"${t.title}" (${t.status}, ${t.priority} priority)${t.dueDate ? ` due ${new Date(t.dueDate).toLocaleDateString()}` : ''}`
      );
      
      console.log('[ARIA Update Task] OpenAI resolution:', resolution);
      
      if (resolution.matchedEntity && resolution.confidence >= 60) {
        task = resolution.matchedEntity;
        extractedUpdates = resolution.extractedUpdates || {};
      } else if (resolution.confidence < 60 && resolution.confidence > 0) {
        const taskList = orgTasks.slice(0, 5).map(t => `- "${t.title}" (${t.status})`).join('\n');
        return {
          success: false,
          message: `I'm not sure which task you mean. Here are your recent ones:\n${taskList}\n\nWhich one would you like to update?`,
        };
      }
    }
    
    if (!task) {
      const taskList = orgTasks.slice(0, 5).map(t => `- "${t.title}" (${t.status})`).join('\n');
      return {
        success: false,
        message: `I couldn't find that task. Here are your recent ones:\n${taskList}\n\nWhich one would you like to update?`,
      };
    }
    
    // Merge OpenAI extracted updates with slots
    const finalUpdates = { ...extractedUpdates, ...slots };
    
    // Build updates using OpenAI-extracted or direct slot values
    const updates: any = {};
    if (finalUpdates.new_title) updates.title = finalUpdates.new_title;
    if (finalUpdates.new_description || finalUpdates.description) updates.description = finalUpdates.new_description || finalUpdates.description;
    if (finalUpdates.new_priority || finalUpdates.priority) updates.priority = finalUpdates.new_priority || finalUpdates.priority;
    if (finalUpdates.new_status || finalUpdates.status) updates.status = finalUpdates.new_status || finalUpdates.status;
    if (finalUpdates.new_due_date || finalUpdates.due_date || finalUpdates.new_date) {
      updates.dueDate = this.parseDateSafely(finalUpdates.new_due_date || finalUpdates.due_date || finalUpdates.new_date);
    }
    
    if (Object.keys(updates).length === 0) {
      return {
        success: false,
        message: `What would you like to update about this task? I can change the title, description, priority, status, or due date.`,
      };
    }
    
    const [updatedTask] = await db.update(tasks)
      .set(updates)
      .where(eq(tasks.id, task.id))
      .returning();
    
    await this.logAction(context, 'task_updated', 'tasks', `Updated task: ${task.title}`, {
      inputData: slots,
      outputData: { taskId: task.id, updates },
      relatedEntityType: 'task',
      relatedEntityId: task.id,
    });
    
    const changesList = Object.keys(updates).map(k => k.replace('_', ' ')).join(', ');
    return {
      success: true,
      message: `Task "${task.title}" has been updated. Changed: ${changesList}.`,
      entityCreated: { type: 'task', id: task.id, name: updatedTask.title },
    };
  }

  private async executeReassignTask(context: AriaContext, slots: Record<string, any>) {
    const taskId = slots.task_id || slots.taskId;
    const originalMessage = slots._originalMessage || '';
    const newAssigneeId = slots.assignee_id || slots.new_assignee_id;
    const newAssigneeName = slots.assignee_name || slots.new_assignee_name || slots.new_assignee;
    const autoAssign = slots.auto_assign;
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
    
    // Get org users for lookups
    const orgUsers = await db.select({ id: users.id, name: users.name, role: users.role }).from(users)
      .where(eq(users.organizationId, context.organizationId));
    const userIds = orgUsers.map(u => u.id);
    
    // Get organization tasks
    const orgTasks = await db.select().from(tasks)
      .where(isManager ? inArray(tasks.assignerId, userIds) : eq(tasks.assigneeId, context.userId))
      .orderBy(desc(tasks.createdAt))
      .limit(50);
    
    if (orgTasks.length === 0) {
      return { success: false, message: `You don't have any tasks to reassign.` };
    }
    
    // Find task - prefer direct ID lookup, otherwise use OpenAI resolver
    let task = null;
    let extractedUpdates: Record<string, any> = {};
    
    if (taskId) {
      const [found] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
      task = found;
    } else {
      // Use OpenAI to understand which task the user means
      const resolution = await this.resolveEntityWithOpenAI(
        originalMessage,
        orgTasks,
        'task',
        (t) => `"${t.title}" (${t.status})${t.dueDate ? ` due ${new Date(t.dueDate).toLocaleDateString()}` : ''}`
      );
      
      console.log('[ARIA Reassign Task] OpenAI resolution:', resolution);
      
      if (resolution.matchedEntity && resolution.confidence >= 60) {
        task = resolution.matchedEntity;
        extractedUpdates = resolution.extractedUpdates || {};
      } else if (resolution.confidence < 60 && resolution.confidence > 0) {
        const taskList = orgTasks.slice(0, 5).map(t => `- "${t.title}" (${t.status})`).join('\n');
        return {
          success: false,
          message: `I'm not sure which task you mean. Here are your recent ones:\n${taskList}\n\nWhich one would you like to reassign?`,
        };
      }
    }
    
    if (!task) {
      const taskList = orgTasks.slice(0, 5).map(t => `- "${t.title}" (${t.status})`).join('\n');
      return {
        success: false,
        message: `I couldn't find that task. Please provide the task title or more details.`,
      };
    }
    
    // Merge OpenAI extracted values with direct slots
    const finalAssigneeName = extractedUpdates.new_assignee || newAssigneeName;
    
    // Find new assignee
    let newAssignee = null;
    let assignmentReason = '';
    
    if (newAssigneeId) {
      const [found] = await db.select().from(users).where(eq(users.id, newAssigneeId)).limit(1);
      newAssignee = found;
    } else if (finalAssigneeName) {
      newAssignee = orgUsers.find(u => 
        u.name.toLowerCase().includes(finalAssigneeName.toLowerCase())
      );
    }
    
    // AUTO-PICK: If user said "you choose" or no assignee specified, pick best one
    if (!newAssignee && (autoAssign || /you (pick|choose|decide|assign|select)/i.test(slots._originalMessage || ''))) {
      // Get workload for each user
      const workloadPromises = orgUsers
        .filter(u => u.id !== task.assigneeId) // Exclude current assignee
        .map(async (user) => {
          const taskCount = await db.select({ count: count() }).from(tasks)
            .where(and(eq(tasks.assigneeId, user.id), eq(tasks.status, 'Pending')));
          return { user, taskCount: taskCount[0]?.count || 0 };
        });
      
      const workloads = await Promise.all(workloadPromises);
      
      // Pick person with lowest workload
      const sorted = workloads.sort((a, b) => (a.taskCount as number) - (b.taskCount as number));
      if (sorted.length > 0) {
        newAssignee = sorted[0].user;
        assignmentReason = `They have the lightest workload (${sorted[0].taskCount} pending tasks)`;
      }
    }
    
    if (!newAssignee) {
      return {
        success: false,
        message: `Who should I reassign this task to? You can give me a name, or I can pick the best person for this task.`,
      };
    }
    
    // Get old assignee name for message
    let oldAssigneeName = 'Unassigned';
    if (task.assigneeId) {
      const [oldUser] = await db.select({ name: users.name }).from(users).where(eq(users.id, task.assigneeId)).limit(1);
      oldAssigneeName = oldUser?.name || 'Unknown';
    }
    
    const [updatedTask] = await db.update(tasks)
      .set({ assigneeId: newAssignee.id })
      .where(eq(tasks.id, task.id))
      .returning();
    
    await this.logAction(context, 'task_reassigned', 'tasks', `Reassigned task: ${task.title} from ${oldAssigneeName} to ${newAssignee.name}`, {
      inputData: slots,
      outputData: { taskId: task.id, oldAssignee: oldAssigneeName, newAssignee: newAssignee.name },
      relatedEntityType: 'task',
      relatedEntityId: task.id,
    });
    
    return {
      success: true,
      message: `Task "${task.title}" has been reassigned from ${oldAssigneeName} to ${newAssignee.name}.${assignmentReason ? ` (${assignmentReason})` : ''}`,
      entityCreated: { type: 'task', id: task.id, name: updatedTask.title },
    };
  }

  private async executeUpdateLead(context: AriaContext, slots: Record<string, any>) {
    const leadId = slots.lead_id || slots.leadId;
    const leadName = slots.name || slots.lead_name || slots.company;
    
    // Find lead
    let lead = null;
    if (leadId) {
      const [found] = await db.select().from(clients).where(eq(clients.id, leadId)).limit(1);
      lead = found;
    } else if (leadName) {
      const orgLeads = await db.select().from(clients)
        .where(eq(clients.organizationId, context.organizationId))
        .orderBy(desc(clients.createdAt))
        .limit(50);
      lead = orgLeads.find(c => 
        c.name.toLowerCase().includes(leadName.toLowerCase()) ||
        (c.company && c.company.toLowerCase().includes(leadName.toLowerCase()))
      );
    }
    
    if (!lead) {
      return {
        success: false,
        message: `I couldn't find that lead. Please provide the lead name or company.`,
      };
    }
    
    // Build updates
    const updates: any = {};
    if (slots.new_status || slots.status) updates.status = slots.new_status || slots.status;
    if (slots.notes) updates.notes = slots.notes;
    if (slots.email) updates.email = slots.email;
    if (slots.phone) updates.phone = slots.phone;
    if (slots.revenue || slots.potential_revenue) updates.potentialRevenue = String(slots.revenue || slots.potential_revenue);
    
    if (Object.keys(updates).length === 0) {
      return {
        success: false,
        message: `What would you like to update about this lead? I can change the status, add notes, or update contact info.`,
      };
    }
    
    const [updatedLead] = await db.update(clients)
      .set(updates)
      .where(eq(clients.id, lead.id))
      .returning();
    
    await this.logAction(context, 'lead_updated', 'clients', `Updated lead: ${lead.name}`, {
      inputData: slots,
      outputData: { leadId: lead.id, updates },
      relatedEntityType: 'client',
      relatedEntityId: lead.id,
    });
    
    return {
      success: true,
      message: `Lead "${lead.name}" has been updated successfully.`,
      entityCreated: { type: 'lead', id: lead.id, name: updatedLead.name },
    };
  }

  private async executeReassignLead(context: AriaContext, slots: Record<string, any>) {
    const leadId = slots.lead_id || slots.leadId;
    const leadName = slots.name || slots.lead_name || slots.company;
    const newOwnerId = slots.owner_id || slots.new_owner_id || slots.assignee_id;
    const newOwnerName = slots.owner_name || slots.new_owner_name || slots.assignee_name;
    
    // Find lead
    let lead = null;
    if (leadId) {
      const [found] = await db.select().from(clients).where(eq(clients.id, leadId)).limit(1);
      lead = found;
    } else if (leadName) {
      const orgLeads = await db.select().from(clients)
        .where(eq(clients.organizationId, context.organizationId))
        .orderBy(desc(clients.createdAt))
        .limit(50);
      lead = orgLeads.find(c => 
        c.name.toLowerCase().includes(leadName.toLowerCase()) ||
        (c.company && c.company.toLowerCase().includes(leadName.toLowerCase()))
      );
    }
    
    if (!lead) {
      return {
        success: false,
        message: `I couldn't find that lead. Please provide the lead name or company.`,
      };
    }
    
    // Find new owner
    let newOwner = null;
    if (newOwnerId) {
      const [found] = await db.select().from(users).where(eq(users.id, newOwnerId)).limit(1);
      newOwner = found;
    } else if (newOwnerName) {
      const orgUsers = await db.select().from(users)
        .where(eq(users.organizationId, context.organizationId))
        .limit(50);
      newOwner = orgUsers.find(u => 
        u.name.toLowerCase().includes(newOwnerName.toLowerCase())
      );
    }
    
    if (!newOwner) {
      return {
        success: false,
        message: `Who should I reassign this lead to? Please provide the team member's name.`,
      };
    }
    
    // Get old owner name
    let oldOwnerName = 'Unassigned';
    if (lead.assignedUserId) {
      const [oldUser] = await db.select({ name: users.name }).from(users).where(eq(users.id, lead.assignedUserId)).limit(1);
      oldOwnerName = oldUser?.name || 'Unknown';
    }
    
    const [updatedLead] = await db.update(clients)
      .set({ assignedUserId: newOwner.id })
      .where(eq(clients.id, lead.id))
      .returning();
    
    await this.logAction(context, 'lead_reassigned', 'clients', `Reassigned lead: ${lead.name} from ${oldOwnerName} to ${newOwner.name}`, {
      inputData: slots,
      outputData: { leadId: lead.id, oldOwner: oldOwnerName, newOwner: newOwner.name },
      relatedEntityType: 'client',
      relatedEntityId: lead.id,
    });
    
    return {
      success: true,
      message: `Lead "${lead.name}" has been reassigned from ${oldOwnerName} to ${newOwner.name}.`,
      entityCreated: { type: 'lead', id: lead.id, name: updatedLead.name },
    };
  }

  private async executeResearch(context: AriaContext, slots: Record<string, any>) {
    const researchPrompt = `Research the following topic and provide a comprehensive summary:

TOPIC: ${slots.topic}
SCOPE: ${slots.scope || 'Provide key insights and actionable recommendations'}
FORMAT: ${slots.format || 'Bullet points with clear sections'}

Provide research that would be useful for a business professional. Include:
1. Key findings
2. Relevant data/statistics if applicable
3. Actionable recommendations
4. Potential considerations or risks`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: researchPrompt }],
      temperature: 0.7,
    });

    const findings = response.choices[0].message.content || 'Unable to complete research.';
    
    await this.logAction(context, 'research_completed', 'reports', `Researched: ${slots.topic}`, {
      inputData: slots,
      outputData: { summary: findings.substring(0, 200) },
    });

    return {
      success: true,
      message: findings,
    };
  }

  // ============ DATA LOOKUP HANDLERS - Return REAL data from database ============

  private async executeGetMeetings(context: AriaContext, slots: Record<string, any>) {
    const now = new Date();
    
    // Get meetings for the user's organization
    const meetingsList = await db.select({
      id: meetings.id,
      title: meetings.title,
      startTime: meetings.startTime,
      endTime: meetings.endTime,
      location: meetings.location,
      status: meetings.status,
      type: meetings.type,
    })
    .from(meetings)
    .where(and(
      eq(meetings.organizationId, context.organizationId),
      gte(meetings.startTime, now)
    ))
    .orderBy(meetings.startTime)
    .limit(10);

    if (meetingsList.length === 0) {
      return {
        success: true,
        message: "You have no upcoming meetings scheduled.",
        visualData: [{
          type: 'chart',
          content: { type: 'metrics', title: 'Meetings', data: [{ label: 'Upcoming', value: 0 }] }
        }],
      };
    }

    // Build a table for display
    const tableData = meetingsList.map(m => {
      const start = new Date(m.startTime);
      return {
        name: m.title.slice(0, 25) + (m.title.length > 25 ? '...' : ''),
        date: start.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        time: start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      };
    });

    // Group by day for bar chart
    const dayMap: Record<string, number> = {};
    meetingsList.forEach(m => {
      const dayName = new Date(m.startTime).toLocaleDateString('en-US', { weekday: 'short' });
      dayMap[dayName] = (dayMap[dayName] || 0) + 1;
    });
    const dayData = Object.entries(dayMap).map(([name, value]) => ({ name, value }));

    // Build table with meeting details
    const meetingRows = meetingsList.slice(0, 10).map(m => {
      const start = new Date(m.startTime);
      return [
        m.title.slice(0, 25) + (m.title.length > 25 ? '...' : ''),
        start.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
        start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
        m.location || 'No location'
      ];
    });

    return {
      success: true,
      message: `You have ${meetingsList.length} upcoming meetings.`,
      visualData: [
        {
          type: 'chart',
          content: {
            type: 'metrics',
            title: 'Meeting Summary',
            data: [
              { label: 'Total Upcoming', value: meetingsList.length },
              { label: 'This Week', value: meetingsList.filter(m => {
                const diff = new Date(m.startTime).getTime() - now.getTime();
                return diff < 7 * 24 * 60 * 60 * 1000;
              }).length },
            ]
          }
        },
        {
          type: 'table',
          content: {
            headers: ['Meeting', 'Date', 'Time', 'Location'],
            rows: meetingRows.length > 0 ? meetingRows : [['No upcoming meetings', '', '', '']]
          }
        }
      ],
    };
  }

  // Execute set_reminder - creates a reminder for the user
  private async executeSetReminder(context: AriaContext, slots: Record<string, any>): Promise<{ success: boolean; message: string }> {
    try {
      const { message, remind_at, is_recurring, recurrence_pattern, delivery_channels } = slots;
      
      if (!message || !remind_at) {
        return { success: false, message: "I need to know what to remind you about and when. Could you provide those details?" };
      }

      // Parse the remind_at date
      const remindDate = new Date(remind_at);
      if (isNaN(remindDate.getTime())) {
        return { success: false, message: "I couldn't understand that time. Could you say something like 'tomorrow at 3pm' or 'next Monday at 9am'?" };
      }

      // Check if reminder is in the future
      if (remindDate <= new Date()) {
        return { success: false, message: "That time has already passed. Please choose a future time for your reminder." };
      }

      // Create the reminder
      const [reminder] = await db.insert(ariaReminders).values({
        organizationId: context.organizationId,
        userId: context.userId,
        message,
        remindAt: remindDate,
        timezone: context.timezone || 'Europe/London',
        isRecurring: is_recurring || false,
        recurrencePattern: recurrence_pattern,
        deliveryChannels: delivery_channels || ['in_app', 'telegram'],
        status: 'pending'
      }).returning();

      // Format the time nicely
      const formattedDate = remindDate.toLocaleDateString('en-US', { 
        weekday: 'long', 
        month: 'short', 
        day: 'numeric' 
      });
      const formattedTime = remindDate.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit' 
      });

      const recurringText = is_recurring ? ` (${recurrence_pattern})` : '';
      
      return {
        success: true,
        message: `Got it! I'll remind you "${message}" on ${formattedDate} at ${formattedTime}${recurringText}. I'll send the reminder via ${(delivery_channels || ['in_app', 'telegram']).join(' and ')}.`
      };
    } catch (error) {
      console.error('[ARIA Set Reminder Error]:', error);
      return { success: false, message: "I had trouble setting that reminder. Could you try again?" };
    }
  }

  // Execute send_crm_email - sends an email to a CRM lead/client using business email
  private async executeSendCrmEmail(context: AriaContext, slots: Record<string, any>): Promise<{ success: boolean; message: string }> {
    try {
      let { client_email, subject, body, client_name, client_id } = slots;
      
      if (!client_email || !subject || !body) {
        return { success: false, message: "I need the client's email, a subject line, and the email content to send a message." };
      }

      // Always try to find the CRM client by name first and prefer CRM email over AI-generated email
      if (client_name) {
        const crmLead = await db.select()
          .from(clients)
          .where(and(
            eq(clients.organizationId, context.organizationId),
            ilike(clients.name, `%${client_name}%`)
          ))
          .limit(1);
        
        if (crmLead.length > 0 && crmLead[0].email) {
          console.log(`[Legacy Email] Found CRM lead "${crmLead[0].name}" - using CRM email ${crmLead[0].email} instead of AI-provided ${client_email}`);
          client_email = crmLead[0].email;
          client_id = crmLead[0].id;
        }
      }

      // Check if this lead is assigned to the user (ownership check)
      // User owns a lead if: assignedUserId matches OR createdByUserId matches
      if (client_id) {
        const [lead] = await db.select()
          .from(clients)
          .where(eq(clients.id, client_id))
          .limit(1);
        
        if (lead) {
          const isOwner = lead.assignedUserId === context.userId || lead.createdByUserId === context.userId;
          if (!isOwner && (lead.assignedUserId || lead.createdByUserId)) {
            return {
              success: false,
              message: `This lead is assigned to another team member. You can only send emails to leads assigned to you.`
            };
          }
        }
      } else {
        // Look up lead by email to verify ownership
        const [lead] = await db.select()
          .from(clients)
          .where(and(
            eq(clients.organizationId, context.organizationId),
            ilike(clients.email, client_email)
          ))
          .limit(1);
        
        if (lead) {
          const isOwner = lead.assignedUserId === context.userId || lead.createdByUserId === context.userId;
          if (!isOwner && (lead.assignedUserId || lead.createdByUserId)) {
            return {
              success: false,
              message: `This lead is assigned to another team member. You can only send emails to leads assigned to you.`
            };
          }
        }
      }

      // Import the business email service
      const { createBusinessEmailService, getEmailConversationHistory } = await import('./businessEmailService');
      
      // Check if USER has configured their business email (per-user, not org-wide)
      const emailService = await createBusinessEmailService(context.organizationId, context.userId);
      if (!emailService) {
        return { 
          success: false, 
          message: "You haven't configured your business email yet. Please set up your IMAP/SMTP email in Settings > Connected Apps > Your Work Email to send emails through ARIA." 
        };
      }

      // Get email conversation history for context
      const conversationHistory = await getEmailConversationHistory(context.organizationId, client_email, 5);
      const hasHistory = conversationHistory.length > 0;

      // Match inventory properties for this lead
      let catalogueHtml = '';
      try {
        const leadRecord = await db.select()
          .from(clients)
          .where(and(
            eq(clients.organizationId, context.organizationId),
            ilike(clients.email, client_email)
          ))
          .limit(1);
        if (leadRecord.length > 0) {
          const { extractPreferencesWithAI, findMatchingProperties, generatePropertyCatalogueHtml } = await import('./inventoryMatcher');
          const lead = leadRecord[0];
          const [emailHist, wbData] = await Promise.all([
            db.select({
              direction: sql<string>`CASE WHEN ${emailMessages.isInbound} THEN 'from_lead' ELSE 'to_lead' END`,
              subject: emailMessages.subject,
              bodyText: emailMessages.bodyText,
              sentAt: emailMessages.sentAt,
            }).from(emailMessages).where(
              and(
                eq(emailMessages.organizationId, context.organizationId),
                or(
                  ilike(emailMessages.toEmail, client_email),
                  ilike(emailMessages.fromEmail, client_email),
                  eq(emailMessages.linkedClientId, lead.id)
                )
              )
            ).orderBy(desc(emailMessages.sentAt)).limit(10),
            db.select().from(workboards).where(
              and(
                eq(workboards.organizationId, context.organizationId),
                eq(workboards.crmLeadId, lead.id),
                eq(workboards.status, 'active')
              )
            ).limit(3),
          ]);
          const emailHistory = emailHist.map(e => ({
            direction: e.direction,
            subject: e.subject || 'No subject',
            snippet: (e.bodyText || '').substring(0, 400),
            date: e.sentAt ? new Date(e.sentAt).toLocaleDateString() : 'Unknown',
          }));
          let workboardInsights = null;
          if (wbData.length > 0) {
            const combined = { researchData: [] as any[], relevantData: {} as any, plan: [] as any[], progressNotes: '' };
            for (const wb of wbData) {
              if (Array.isArray(wb.researchData)) combined.researchData.push(...(wb.researchData as any[]));
              if (wb.relevantData && typeof wb.relevantData === 'object') Object.assign(combined.relevantData, wb.relevantData);
              if (Array.isArray(wb.plan)) combined.plan.push(...(wb.plan as any[]));
              if (wb.progressNotes) combined.progressNotes += wb.progressNotes + '\n';
            }
            workboardInsights = combined;
          }
          const preferences = await extractPreferencesWithAI({
            lead,
            emailHistory,
            workboardInsights,
          });
          const matched = await findMatchingProperties(context.organizationId, preferences, 6);
          if (matched.length > 0) {
            catalogueHtml = generatePropertyCatalogueHtml(matched);
          }
        }
      } catch (matchErr) {
        console.warn('[ARIA Legacy Email] Inventory matching failed (non-blocking):', matchErr);
      }

      // Build email HTML with optional property catalogue
      let emailHtml = body.includes('<') ? body : `<p>${body.replace(/\n/g, '<br>')}</p>`;
      if (catalogueHtml) {
        emailHtml += catalogueHtml;
      }

      // Send the email
      const result = await emailService.sendEmail({
        to: client_email,
        subject,
        html: emailHtml,
        text: body.replace(/<[^>]*>/g, ''),
      });

      if (result.success) {
        const historyNote = hasHistory 
          ? ` I found ${conversationHistory.length} previous email(s) with this contact.`
          : '';
        const inventoryNote = catalogueHtml ? ' Property recommendations were included based on their preferences.' : '';
        return {
          success: true,
          message: `Email sent successfully to ${client_name || client_email}!${historyNote}${inventoryNote} Subject: "${subject}"`
        };
      } else {
        return {
          success: false,
          message: `Failed to send email: ${result.error}. Please check your email configuration.`
        };
      }
    } catch (error) {
      console.error('[ARIA Send CRM Email Error]:', error);
      return { success: false, message: "I had trouble sending that email. Please check your business email configuration and try again." };
    }
  }

  // Execute send_bulk_crm_email - sends personalized emails to multiple leads sequentially
  private async executeSendBulkCrmEmail(context: AriaContext, slots: Record<string, any>): Promise<{ success: boolean; message: string }> {
    try {
      const managerRoles = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'];
      if (!managerRoles.includes(context.userRole)) {
        return { success: false, message: "Only managers can send bulk outreach emails to leads." };
      }

      const filter = slots.filter || 'all';
      const purpose = slots.purpose || 'follow up';
      const emailInterval = 20000; // 20 seconds between emails

      // Get the business email service for this user
      const { createBusinessEmailService, getEmailConversationHistory } = await import('./businessEmailService');
      const emailService = await createBusinessEmailService(context.organizationId, context.userId);
      if (!emailService) {
        return { 
          success: false, 
          message: "You haven't configured your business email yet. Please set up your IMAP/SMTP email in Settings > Connected Apps > Your Work Email to send emails through ARIA." 
        };
      }

      // Fetch leads based on filter
      let leadsQuery = await db.select().from(clients).where(
        and(
          eq(clients.organizationId, context.organizationId),
          isNotNull(clients.email)
        )
      );

      // Apply filters
      let leadsToEmail = leadsQuery;
      if (filter === 'hot') {
        leadsToEmail = leadsQuery.filter(l => l.leadTemperature === 'hot');
      } else if (filter === 'cold') {
        leadsToEmail = leadsQuery.filter(l => l.leadTemperature === 'cold');
      } else if (filter === 'prospects') {
        leadsToEmail = leadsQuery.filter(l => l.status === 'prospect');
      } else if (filter === 'my_leads') {
        leadsToEmail = leadsQuery.filter(l => 
          l.assignedUserId === context.userId || l.createdByUserId === context.userId
        );
      } else if (filter === 'inactive') {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        leadsToEmail = leadsQuery.filter(l => 
          !l.lastReachedOut || new Date(l.lastReachedOut) < thirtyDaysAgo
        );
      }

      if (leadsToEmail.length === 0) {
        return { success: false, message: "I couldn't find any leads with email addresses matching your criteria." };
      }

      if (leadsToEmail.length > 20) {
        return {
          success: false,
          message: `Found ${leadsToEmail.length} leads. To prevent spam issues, I can send to a maximum of 20 leads at once. Would you like me to start with the first 20, or narrow down with a filter like "hot leads" or "my leads"?`
        };
      }

      // Initialize OpenAI for personalization
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

      // Import progress event emitter
      const { bulkEmailProgressEvents } = await import('./notificationEvents');
      
      // Generate a session ID for streaming progress
      const sessionId = `bulk-email-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      
      // Helper function to emit progress
      const emitProgress = (leadIndex: number, leadName: string, step: string, stepMessage: string, error?: string) => {
        bulkEmailProgressEvents.emit('progress', {
          sessionId,
          userId: context.userId,
          organizationId: context.organizationId,
          leadIndex,
          totalLeads: leadsToEmail.length,
          leadName,
          step,
          stepMessage,
          error
        });
      };

      const results: { lead: string; status: 'sent' | 'failed'; error?: string }[] = [];
      let sentCount = 0;
      let failedCount = 0;

      console.log(`[Bulk CRM Email] Starting sequential outreach to ${leadsToEmail.length} leads... Session: ${sessionId}`);
      
      // Emit starting event
      emitProgress(0, '', 'starting', `Starting bulk outreach to ${leadsToEmail.length} leads...`);

      for (let i = 0; i < leadsToEmail.length; i++) {
        const lead = leadsToEmail[i];
        const leadFirstName = lead.name?.split(' ')[0] || lead.name || 'Lead';
        console.log(`[Bulk CRM Email] Processing lead ${i + 1}/${leadsToEmail.length}: ${lead.name}`);
        
        // Emit reading profile step
        emitProgress(i + 1, leadFirstName, 'reading_profile', `Reading about ${leadFirstName}...`);
        await new Promise(resolve => setTimeout(resolve, 500));

        try {
          // Emit viewing conversation step
          emitProgress(i + 1, leadFirstName, 'viewing_conversation', `Viewing past conversations with ${leadFirstName}...`);
          
          // Get conversation history
          const emailHistory = await getEmailConversationHistory(context.organizationId, lead.email!, 5);

          let conversationContext = '';
          if (emailHistory.length > 0) {
            conversationContext = emailHistory.map((e: any) => 
              `[${e.isInbound ? 'From client' : 'To client'}] Subject: "${e.subject || 'No subject'}"\n${e.bodyText?.substring(0, 300) || ''}`
            ).join('\n\n');
          }
          
          // Emit checking workboard step
          emitProgress(i + 1, leadFirstName, 'checking_workboard', `Checking workboard for ${leadFirstName}...`);
          await new Promise(resolve => setTimeout(resolve, 300));
          
          // Emit understanding stage step
          emitProgress(i + 1, leadFirstName, 'understanding_stage', `Understanding ${leadFirstName}'s stage in the pipeline...`);
          await new Promise(resolve => setTimeout(resolve, 300));

          // Build lead context for AI
          const leadContext = `
Lead Information:
- Name: ${lead.name}
- Company: ${lead.company || 'Unknown'}
- Status: ${lead.status} (${lead.leadTemperature} lead)
- Deal Description: ${lead.dealDescription || 'Not specified'}
- Deal Value: ${lead.value ? `${lead.currency} ${lead.value}` : 'Not specified'}
- Industry: ${lead.industry || 'Unknown'}
- Last Contacted: ${lead.lastReachedOut ? new Date(lead.lastReachedOut).toLocaleDateString() : 'Never'}
- Total Outreach Attempts: ${lead.totalReachOutAttempts || 0}
- Notes: ${lead.notes || 'None'}

Previous Email Conversations:
${conversationContext || 'No previous email history found.'}
`;

          // Emit crafting email step
          emitProgress(i + 1, leadFirstName, 'crafting_email', `Crafting personalized email for ${leadFirstName}...`);

          // Use AI to craft personalized email
          const aiResponse = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
              {
                role: 'system',
                content: `You are a professional sales/outreach email writer. Write personalized, professional emails based on the lead's context and conversation history.
              
Rules:
- Keep emails concise (3-5 paragraphs max)
- Reference previous conversations if they exist
- Be warm but professional
- Include a clear call-to-action
- Don't be pushy or salesy
- Personalize based on their industry/company/deal
- If they haven't been contacted before, write an introduction email
- If there's conversation history, write a natural follow-up

Return JSON: {"subject": "email subject", "body": "email body text"}`
              },
              {
                role: 'user',
                content: `Write a personalized email for this lead. Purpose: ${purpose}

${leadContext}

Sender: ${context.userName || 'The Team'}`
              }
            ],
            response_format: { type: 'json_object' },
            temperature: 0.7,
            max_tokens: 500
          });

          const emailContent = JSON.parse(aiResponse.choices[0].message.content || '{}');
          const subject = emailContent.subject || `Follow-up from ${context.userName || 'our team'}`;
          const body = emailContent.body || '';

          if (!body) {
            throw new Error('AI failed to generate email content');
          }

          // Emit sending step
          emitProgress(i + 1, leadFirstName, 'sending', `Sending email to ${leadFirstName}...`);

          // Send the email
          const sendResult = await emailService.sendEmail({
            to: lead.email!,
            subject,
            html: `<p>${body.replace(/\n/g, '<br>')}</p>`,
            text: body,
          });

          if (sendResult.success) {
            // Update lead record
            await db.update(clients)
              .set({
                lastReachedOut: new Date(),
                totalReachOutAttempts: (lead.totalReachOutAttempts || 0) + 1
              })
              .where(eq(clients.id, lead.id));

            sentCount++;
            results.push({ lead: lead.name, status: 'sent' });
            console.log(`[Bulk CRM Email] ✓ Email sent to ${lead.name}`);
            
            // Emit sent step
            emitProgress(i + 1, leadFirstName, 'sent', `Email sent to ${leadFirstName}!`);
          } else {
            failedCount++;
            results.push({ lead: lead.name, status: 'failed', error: sendResult.error });
            console.log(`[Bulk CRM Email] ✗ Failed to send to ${lead.name}: ${sendResult.error}`);
            
            // Emit failed step
            emitProgress(i + 1, leadFirstName, 'failed', `Failed to send to ${leadFirstName}`, sendResult.error);
          }
        } catch (error) {
          failedCount++;
          results.push({ lead: lead.name, status: 'failed', error: String(error) });
          console.error(`[Bulk CRM Email] ✗ Error processing ${lead.name}:`, error);
          
          // Emit failed step
          emitProgress(i + 1, leadFirstName, 'failed', `Error processing ${leadFirstName}`, String(error));
        }

        // Wait before sending next email
        if (i < leadsToEmail.length - 1) {
          console.log(`[Bulk CRM Email] Waiting ${emailInterval / 1000} seconds before next email...`);
          emitProgress(i + 1, leadFirstName, 'waiting', `Waiting before next email...`);
          await new Promise(resolve => setTimeout(resolve, emailInterval));
        }
      }

      // Emit completed step
      emitProgress(leadsToEmail.length, '', 'completed', `Bulk outreach complete! Sent: ${sentCount}, Failed: ${failedCount}`);

      // Build result message
      const successList = results.filter(r => r.status === 'sent').map(r => `✓ ${r.lead}`).join('\n');
      const failList = results.filter(r => r.status === 'failed').map(r => `✗ ${r.lead}`).join('\n');

      let resultMessage = `Bulk outreach complete!\n\n`;
      resultMessage += `📧 Sent: ${sentCount} | ❌ Failed: ${failedCount}\n\n`;
      
      if (successList) {
        resultMessage += `Successfully emailed:\n${successList}\n\n`;
      }
      if (failList) {
        resultMessage += `Failed to email:\n${failList}`;
      }

      return { success: sentCount > 0, message: resultMessage, sessionId };

    } catch (error) {
      console.error('[ARIA Bulk CRM Email Error]:', error);
      return { success: false, message: "Something went wrong while sending the outreach emails. Please try again." };
    }
  }

  // Execute search_knowledge_base - searches the organization's knowledge base
  private async executeSearchKnowledgeBase(context: AriaContext, slots: Record<string, any>): Promise<{ success: boolean; message: string; visualData?: any[] }> {
    try {
      const { query, category } = slots;
      
      if (!query) {
        return { success: false, message: "What would you like to search for in the knowledge base?" };
      }

      // Import the knowledge base table
      const { ariaKnowledgeBase } = await import('../shared/schema');
      
      // Build the query
      let results;
      if (category && category !== 'all') {
        results = await db.select()
          .from(ariaKnowledgeBase)
          .where(and(
            eq(ariaKnowledgeBase.organizationId, context.organizationId),
            eq(ariaKnowledgeBase.category, category)
          ))
          .limit(10);
      } else {
        results = await db.select()
          .from(ariaKnowledgeBase)
          .where(eq(ariaKnowledgeBase.organizationId, context.organizationId))
          .limit(20);
      }

      // Filter by keyword matching on title, content, keywords
      const searchTerms = query.toLowerCase().split(' ');
      const matchedItems = results.filter((item: any) => {
        const searchableText = `${item.title || ''} ${item.description || ''} ${item.content || ''} ${(item.keywords || []).join(' ')}`.toLowerCase();
        return searchTerms.some(term => searchableText.includes(term));
      }).slice(0, 5);

      if (matchedItems.length === 0) {
        return { 
          success: true, 
          message: `I couldn't find any knowledge base entries matching "${query}". You can add products, services, and policies in Settings > Knowledge Base.` 
        };
      }

      // Format results for display
      const formattedResults = matchedItems.map((item: any) => ({
        title: item.title,
        category: item.category,
        summary: item.summary || (item.content ? item.content.substring(0, 150) + '...' : 'No description'),
        url: item.sourceUrl || null
      }));

      // Build response message
      let responseMessage = `I found ${matchedItems.length} result(s) for "${query}":\n\n`;
      formattedResults.forEach((item: any, i: number) => {
        responseMessage += `${i + 1}. **${item.title}** (${item.category})\n`;
        responseMessage += `   ${item.summary}\n`;
        if (item.url) {
          responseMessage += `   📎 ${item.url}\n`;
        }
        responseMessage += '\n';
      });

      return {
        success: true,
        message: responseMessage,
        visualData: [
          {
            type: 'table',
            content: {
              title: `Knowledge Base Results: "${query}"`,
              headers: ['Title', 'Category', 'Summary'],
              rows: formattedResults.map((item: any) => [
                item.title,
                item.category,
                item.summary.substring(0, 80) + (item.summary.length > 80 ? '...' : '')
              ])
            }
          }
        ]
      };
    } catch (error) {
      console.error('[ARIA Search Knowledge Base Error]:', error);
      return { success: false, message: "I had trouble searching the knowledge base. Please try again." };
    }
  }

  // Execute scrape_inventory_for_email - scrapes inventory URLs to find matching products for client interests
  private async executeScrapeInventoryForEmail(context: AriaContext, slots: Record<string, any>): Promise<{ success: boolean; message: string }> {
    try {
      const { client_email, client_name, client_interest, additional_context } = slots;
      
      if (!client_email || !client_name || !client_interest) {
        return { success: false, message: "I need the client's email, name, and their interest to craft a personalized email." };
      }

      // 1. Search knowledge base for matching inventory items with URLs
      const { ariaKnowledgeBase } = await import('../shared/schema');
      const inventoryItems = await db.select()
        .from(ariaKnowledgeBase)
        .where(eq(ariaKnowledgeBase.organizationId, context.organizationId))
        .limit(50);

      // Find items matching the client's interest
      const interestTerms = client_interest.toLowerCase().split(' ');
      const matchingItems = inventoryItems.filter((item: any) => {
        const searchableText = `${item.title || ''} ${item.description || ''} ${item.content || ''} ${(item.keywords || []).join(' ')}`.toLowerCase();
        return interestTerms.some(term => searchableText.includes(term));
      });

      // 2. Scrape inventory URLs using Tavily to get fresh product info
      let scrapedContent: string[] = [];
      const itemsWithUrls = matchingItems.filter((item: any) => item.sourceUrl);
      
      if (itemsWithUrls.length > 0 && process.env.TAVILY_API_KEY) {
        // Use Tavily to scrape the inventory URLs for up-to-date content
        for (const item of itemsWithUrls.slice(0, 3)) { // Limit to 3 URLs
          try {
            const response = await fetch('https://api.tavily.com/search', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                api_key: process.env.TAVILY_API_KEY,
                query: `${client_interest} site:${new URL(item.sourceUrl).hostname}`,
                search_depth: 'advanced',
                max_results: 3,
                include_answer: true,
                include_raw_content: false,
              }),
            });
            
            if (response.ok) {
              const data = await response.json();
              if (data.answer) {
                scrapedContent.push(`From ${item.title}: ${data.answer}`);
              }
              if (data.results && Array.isArray(data.results)) {
                data.results.slice(0, 2).forEach((result: any) => {
                  if (result.content) {
                    scrapedContent.push(`${item.title}: ${result.content.substring(0, 200)}`);
                  }
                });
              }
            }
          } catch (scrapeError) {
            console.log(`[ARIA] Could not scrape ${item.sourceUrl}:`, scrapeError);
          }
        }
      }

      // 3. Build context for GPT to craft the email
      let productContext = '';
      if (matchingItems.length > 0) {
        productContext = matchingItems.slice(0, 5).map((item: any) => 
          `- ${item.title}: ${item.description || item.content?.substring(0, 100) || 'Available'}${item.sourceUrl ? ` (${item.sourceUrl})` : ''}`
        ).join('\n');
      }
      
      if (scrapedContent.length > 0) {
        productContext += '\n\nAdditional product details:\n' + scrapedContent.join('\n');
      }

      if (!productContext) {
        return { 
          success: false, 
          message: `I couldn't find any inventory items matching "${client_interest}" in your knowledge base. Please add your products/services with URLs in Settings > Knowledge Base first.` 
        };
      }

      // 4. Use GPT to craft personalized email
      const emailPrompt = `You are a professional sales assistant. Craft a personalized follow-up email to a client based on their interests and available inventory.

CLIENT DETAILS:
- Name: ${client_name}
- Interest: ${client_interest}
${additional_context ? `- Additional context: ${additional_context}` : ''}

AVAILABLE PRODUCTS/SERVICES MATCHING THEIR INTEREST:
${productContext}

Write a professional, warm, and personalized email (NOT a subject line, just the body) that:
1. Greets the client by name
2. References their specific interest
3. Highlights 2-3 relevant products/services with brief descriptions
4. Includes any relevant links
5. Ends with a clear call to action

Keep the tone friendly but professional. Make it concise (under 200 words).`;

      const emailResponse = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: emailPrompt }],
        temperature: 0.7,
      });

      const emailBody = emailResponse.choices[0].message.content || '';
      
      // 5. Send the email using business email service
      const { createBusinessEmailService } = await import('./businessEmailService');
      const emailService = await createBusinessEmailService(context.organizationId);
      
      if (!emailService) {
        return { 
          success: true, 
          message: `I've crafted this personalized email for ${client_name}:\n\n---\n${emailBody}\n---\n\nTo send it automatically, please configure your business email in Settings > Connected Apps > Business Email.` 
        };
      }

      const subject = `${client_interest.charAt(0).toUpperCase() + client_interest.slice(1)} - Personalized Recommendations for You`;
      const result = await emailService.sendEmail({
        to: client_email,
        subject,
        html: emailBody.replace(/\n/g, '<br>'),
        text: emailBody,
      });

      if (result.success) {
        return {
          success: true,
          message: `I've sent a personalized email to ${client_name} at ${client_email} about ${client_interest}! The email includes ${matchingItems.length} matching product(s) from your inventory.`
        };
      } else {
        return {
          success: true,
          message: `I crafted the email but couldn't send it (${result.error}). Here's what I prepared:\n\n---\nSubject: ${subject}\n\n${emailBody}\n---`
        };
      }
    } catch (error) {
      console.error('[ARIA Scrape Inventory For Email Error]:', error);
      return { success: false, message: "I had trouble processing the inventory for this email. Please try again." };
    }
  }

  private async executeGetTasks(context: AriaContext, slots: Record<string, any>) {
    const isManager = ['Admin', 'Manager', 'Coordinator', 'Branch Manager', 'Organization Owner'].includes(context.userRole);
    
    // Get team member IDs for the organization
    const teamMemberIds = await db.select({ id: users.id })
      .from(users)
      .where(eq(users.organizationId, context.organizationId));
    const teamIds = teamMemberIds.map(u => u.id);
    
    // Get tasks based on role
    let tasksList;
    if (isManager && slots.scope !== 'my') {
      // Managers see team tasks (filter by assignees in their org)
      tasksList = await db.select({
        id: tasks.id,
        title: tasks.title,
        status: tasks.status,
        priority: tasks.priority,
        dueDate: tasks.dueDate,
        assigneeName: users.name,
      })
      .from(tasks)
      .leftJoin(users, eq(tasks.assigneeId, users.id))
      .where(inArray(tasks.assigneeId, teamIds))
      .orderBy(desc(tasks.createdAt))
      .limit(20);
    } else {
      // Employees see their own tasks
      tasksList = await db.select({
        id: tasks.id,
        title: tasks.title,
        status: tasks.status,
        priority: tasks.priority,
        dueDate: tasks.dueDate,
      })
      .from(tasks)
      .where(eq(tasks.assigneeId, context.userId))
      .orderBy(desc(tasks.createdAt))
      .limit(15);
    }

    // Count by status and priority
    const pending = tasksList.filter(t => t.status === 'Pending').length;
    const inProgress = tasksList.filter(t => t.status === 'In Progress').length;
    const completed = tasksList.filter(t => t.status === 'Completed').length;
    const highPriority = tasksList.filter(t => t.priority === 'High' || t.priority === 'Critical').length;

    if (tasksList.length === 0) {
      return {
        success: true,
        message: isManager ? "No tasks found for your team." : "You have no tasks assigned.",
        visualData: [{
          type: 'chart',
          content: { type: 'metrics', title: 'Tasks', data: [{ label: 'Total Tasks', value: 0 }] }
        }],
      };
    }

    const header = isManager ? 'Team Tasks' : 'Your Tasks';

    return {
      success: true,
      message: `${header}: ${tasksList.length} total - ${pending} pending, ${inProgress} in progress, ${completed} completed.`,
      visualData: [
        {
          type: 'chart',
          content: {
            type: 'metrics',
            title: 'Task Summary',
            data: [
              { label: 'Total', value: tasksList.length },
              { label: 'Pending', value: pending },
              { label: 'In Progress', value: inProgress },
              { label: 'Completed', value: completed },
            ]
          }
        },
        {
          type: 'chart',
          content: {
            type: 'pie',
            title: 'Task Status Distribution',
            xKey: 'name',
            yKey: 'value',
            data: [
              { name: 'Pending', value: pending },
              { name: 'In Progress', value: inProgress },
              { name: 'Completed', value: completed },
            ]
          }
        },
        {
          type: 'chart',
          content: {
            type: 'bar',
            title: 'Priority Breakdown',
            xKey: 'name',
            yKey: 'value',
            data: [
              { name: 'Critical', value: tasksList.filter(t => t.priority === 'Critical').length },
              { name: 'High', value: tasksList.filter(t => t.priority === 'High').length },
              { name: 'Medium', value: tasksList.filter(t => t.priority === 'Medium').length },
              { name: 'Low', value: tasksList.filter(t => t.priority === 'Low').length },
            ]
          }
        }
      ],
    };
  }

  private async executeGetLeads(context: AriaContext, slots: Record<string, any>) {
    const leadsList = await db.select({
      id: clients.id,
      name: clients.name,
      company: clients.company,
      status: clients.status,
      value: clients.value,
      email: clients.email,
    })
    .from(clients)
    .where(eq(clients.organizationId, context.organizationId))
    .orderBy(desc(clients.createdAt))
    .limit(20);

    // Count by status
    const hot = leadsList.filter(l => l.status === 'hot' || l.status === 'qualified').length;
    const warm = leadsList.filter(l => l.status === 'warm' || l.status === 'contacted').length;
    const cold = leadsList.filter(l => l.status === 'cold' || l.status === 'new').length;
    const closed = leadsList.filter(l => l.status === 'closed' || l.status === 'won').length;
    const totalValue = leadsList.reduce((sum, l) => sum + (parseFloat(l.value || '0') || 0), 0);

    if (leadsList.length === 0) {
      return {
        success: true,
        message: "No leads in your CRM yet.",
        visualData: [{
          type: 'chart',
          content: { type: 'metrics', title: 'CRM', data: [{ label: 'Total Leads', value: 0 }] }
        }],
      };
    }

    return {
      success: true,
      message: `CRM has ${leadsList.length} leads with a pipeline value of $${totalValue.toLocaleString()}.`,
      visualData: [
        {
          type: 'chart',
          content: {
            type: 'metrics',
            title: 'Lead Summary',
            data: [
              { label: 'Total Leads', value: leadsList.length },
              { label: 'Hot Leads', value: hot },
              { label: 'Pipeline Value', value: `$${(totalValue / 1000).toFixed(0)}K` },
              { label: 'Closed Won', value: closed },
            ]
          }
        },
        {
          type: 'chart',
          content: {
            type: 'pie',
            title: 'Lead Status Distribution',
            xKey: 'name',
            yKey: 'value',
            data: [
              { name: 'Hot', value: hot },
              { name: 'Warm', value: warm },
              { name: 'Cold', value: cold },
              { name: 'Closed', value: closed },
            ]
          }
        }
      ],
    };
  }

  private async executeGetComplaints(context: AriaContext, slots: Record<string, any>) {
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
    
    if (!isManager) {
      return {
        success: false,
        message: "Complaint reports are only available to managers. If you need to submit a complaint, you can use the anonymous reporting feature.",
        visualData: [],
      };
    }

    // Fetch complaints from anonymous reports
    const reports = await db.select({
      id: anonymousReports.id,
      category: anonymousReports.category,
      summary: anonymousReports.conversationSummary,
      status: anonymousReports.status,
      reportedAt: anonymousReports.reportDate,
    })
    .from(anonymousReports)
    .where(eq(anonymousReports.organizationId, context.organizationId))
    .orderBy(desc(anonymousReports.reportDate))
    .limit(20);

    // Apply filters if provided
    let filteredReports = reports;
    if (slots.category && slots.category !== 'all') {
      filteredReports = reports.filter(r => 
        r.category?.toLowerCase().includes(slots.category.toLowerCase())
      );
    }
    if (slots.status && slots.status !== 'all') {
      filteredReports = filteredReports.filter(r => 
        r.status?.toLowerCase() === slots.status.toLowerCase()
      );
    }

    // Count by category and status
    const categoryCount: Record<string, number> = {};
    let unreadCount = 0;
    for (const r of filteredReports) {
      categoryCount[r.category || 'Other'] = (categoryCount[r.category || 'Other'] || 0) + 1;
      if (r.status === 'unread') unreadCount++;
    }

    if (filteredReports.length === 0) {
      return {
        success: true,
        message: "No complaints have been reported by your team.",
        visualData: [{
          type: 'chart',
          content: { type: 'metrics', title: 'Team Complaints', data: [{ label: 'Total Reports', value: 0 }] }
        }],
      };
    }

    // Build visual cards for complaints (no action buttons until API endpoints exist)
    const complaintCards = filteredReports.map(r => ({
      type: 'card' as const,
      content: {
        title: `[${(r.category || 'OTHER').toUpperCase()}] Report`,
        subtitle: `Status: ${r.status || 'unread'} | ${new Date(r.reportedAt || new Date()).toLocaleDateString()}`,
        description: r.summary || 'No details provided',
        status: r.status === 'unread' ? 'warning' : 'info'
      }
    }));

    // Build category distribution chart
    const categoryData = Object.entries(categoryCount).map(([name, value]) => ({ name, value }));

    // Build complaint list with navigation guidance
    const complaintList = filteredReports.map((r, idx) => 
      `${idx + 1}. **[${(r.category || 'OTHER').toUpperCase()}]** ${r.summary?.substring(0, 100) || 'No details'}...\n   Status: ${r.status || 'unread'} | ${new Date(r.reportedAt || new Date()).toLocaleDateString()}`
    ).join('\n\n');

    return {
      success: true,
      message: `📋 **COMPLAINT OVERVIEW** (${filteredReports.length} total, ${unreadCount} unread)\n\n${complaintList}\n\n---\n\n💡 **To get AI-powered diagnosis and resolution advice for any complaint:**\n\n👉 Go to **All Complaints** page (via sidebar menu) → Click on any complaint → View full AI analysis with prioritized solutions\n\nEach complaint page shows:\n• Root cause analysis\n• Priority level (urgent/high/medium/low)\n• Step-by-step resolution recommendations\n• Best practices for handling the situation`,
      visualData: [
        {
          type: 'chart',
          content: {
            type: 'metrics',
            title: 'Complaint Summary',
            data: [
              { label: 'Total Reports', value: filteredReports.length },
              { label: 'Unread', value: unreadCount },
              { label: 'Read', value: filteredReports.length - unreadCount },
            ]
          }
        },
        {
          type: 'chart',
          content: {
            type: 'pie',
            title: 'Reports by Category',
            xKey: 'name',
            yKey: 'value',
            data: categoryData
          }
        },
        {
          type: 'navigation',
          content: {
            title: 'View Full Diagnosis',
            description: 'Click below to access the full complaint resolution system with AI-powered analysis',
            buttonText: 'Open All Complaints',
            route: '/all-complaints'
          }
        }
      ],
    };
  }

  private async executeGetTeamStats(context: AriaContext, slots: Record<string, any>) {
    const isManager = ['Admin', 'Manager', 'Coordinator', 'Branch Manager', 'Organization Owner'].includes(context.userRole);
    
    // ROLE-BASED DATA FILTERING
    // Employees/Interns only see their own stats - redirect to personal performance
    if (!isManager) {
      return this.executeGetMyPerformance(context, slots);
    }
    
    // Parse time range from slots - default to month if asking about completed tasks
    const timeRange = slots.time_range || 'month';
    const now = new Date();
    let startDate: Date;
    let timeLabel: string;
    
    switch (timeRange) {
      case 'today':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        timeLabel = 'today';
        break;
      case 'week':
        const dayOfWeek = now.getDay();
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - dayOfWeek);
        startOfWeek.setHours(0, 0, 0, 0);
        startDate = startOfWeek;
        timeLabel = 'this week';
        break;
      case 'quarter':
        const quarter = Math.floor(now.getMonth() / 3);
        startDate = new Date(now.getFullYear(), quarter * 3, 1);
        timeLabel = 'this quarter';
        break;
      case 'month':
      default:
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        timeLabel = 'this month';
        break;
    }
    
    // Managers and above see team/org data based on their scope
    let teamList;
    let scopeLabel = 'team';
    
    if (context.userRole === 'Admin' || context.userRole === 'Organization Owner') {
      // Admins see entire org
      teamList = await db.select({
        id: users.id,
        name: users.name,
        role: users.role,
        isActive: users.isActive,
      })
      .from(users)
      .where(eq(users.organizationId, context.organizationId));
      scopeLabel = 'organization';
    } else if (context.userRole === 'Coordinator' && context.departmentId) {
      // Coordinators see their department
      teamList = await db.select({
        id: users.id,
        name: users.name,
        role: users.role,
        isActive: users.isActive,
      })
      .from(users)
      .where(and(
        eq(users.organizationId, context.organizationId),
        eq(users.departmentId, context.departmentId)
      ));
      scopeLabel = 'department';
    } else if (context.branchId) {
      // Branch Managers see their branch team
      teamList = await db.select({
        id: users.id,
        name: users.name,
        role: users.role,
        isActive: users.isActive,
      })
      .from(users)
      .where(and(
        eq(users.organizationId, context.organizationId),
        eq(users.branchId, context.branchId)
      ));
      scopeLabel = 'team';
    } else {
      // Fallback - show org data if no branch/dept
      teamList = await db.select({
        id: users.id,
        name: users.name,
        role: users.role,
        isActive: users.isActive,
      })
      .from(users)
      .where(eq(users.organizationId, context.organizationId));
      scopeLabel = 'organization';
    }

    const teamIds = teamList.map(u => u.id);

    // Get ALL tasks for overall stats
    const allTasks = teamIds.length > 0 
      ? await db.select({ status: tasks.status, completedAt: tasks.completedAt })
          .from(tasks)
          .where(inArray(tasks.assigneeId, teamIds))
      : [];

    // Get tasks COMPLETED within the time range using completedAt field (accurate completion timestamp)
    const completedTasksInRange = teamIds.length > 0
      ? await db.select({ id: tasks.id, completedAt: tasks.completedAt })
          .from(tasks)
          .where(and(
            inArray(tasks.assigneeId, teamIds),
            or(eq(tasks.status, 'Completed'), eq(tasks.status, 'Done')),
            gte(tasks.completedAt, startDate),
            lte(tasks.completedAt, now)
          ))
      : [];
    
    const completedInRange = completedTasksInRange.length;

    // Overall stats
    const pending = allTasks.filter(t => t.status === 'Pending').length;
    const inProgress = allTasks.filter(t => t.status === 'In Progress').length;
    const completed = allTasks.filter(t => t.status === 'Completed' || t.status === 'Done').length;
    const total = allTasks.length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    // Get meeting count for scoped users
    const upcomingMeetings = teamIds.length > 0
      ? await db.select({ id: meetings.id })
          .from(meetings)
          .where(and(
            eq(meetings.organizationId, context.organizationId),
            gte(meetings.startTime, new Date()),
            inArray(meetings.organizerId, teamIds)
          ))
      : [];

    const activeMembers = teamList.filter(t => t.isActive).length;

    // Count by role
    const roleMap: Record<string, number> = {};
    teamList.forEach(t => {
      roleMap[t.role] = (roleMap[t.role] || 0) + 1;
    });
    const roleData = Object.entries(roleMap).slice(0, 5).map(([name, value]) => ({ name, value }));

    // Build a detailed message with the SPECIFIC numbers the user is asking for (plain text, no markdown)
    const message = `Your ${scopeLabel} completed ${completedInRange} tasks ${timeLabel}. Overall, the ${scopeLabel} has ${teamList.length} members with ${completed} total completed tasks (${completionRate}% completion rate). There are currently ${inProgress} tasks in progress and ${pending} pending.`;

    return {
      success: true,
      message,
      visualData: [
        {
          type: 'chart',
          content: {
            type: 'metrics',
            title: `${scopeLabel.charAt(0).toUpperCase() + scopeLabel.slice(1)} Overview (${timeLabel})`,
            data: [
              { label: `Completed ${timeLabel}`, value: completedInRange },
              { label: 'Team Size', value: teamList.length },
              { label: 'Active Members', value: activeMembers },
              { label: 'Overall Completion Rate', value: `${completionRate}%` },
            ]
          }
        },
        {
          type: 'chart',
          content: {
            type: 'pie',
            title: 'Task Status',
            xKey: 'name',
            yKey: 'value',
            data: [
              { name: 'Completed', value: completed },
              { name: 'In Progress', value: inProgress },
              { name: 'Pending', value: pending },
            ]
          }
        },
        {
          type: 'chart',
          content: {
            type: 'bar',
            title: 'Team by Role',
            xKey: 'name',
            yKey: 'value',
            data: roleData
          }
        }
      ],
    };
  }

  // ============ NEW SPECIFIC INTENT HANDLERS ============

  // GET CRITICAL ISSUES - overdue tasks, blocked items, high priority unassigned
  private async executeGetCriticalIssues(context: AriaContext, slots: Record<string, any>) {
    const now = new Date();
    const isManager = ['Admin', 'Manager', 'Coordinator', 'Branch Manager', 'Organization Owner'].includes(context.userRole);
    
    // Get team member IDs
    const teamMemberIds = await db.select({ id: users.id, name: users.name })
      .from(users)
      .where(eq(users.organizationId, context.organizationId));
    const teamIds = teamMemberIds.map(u => u.id);
    const teamMap = new Map(teamMemberIds.map(u => [u.id, u.name]));
    
    // Get overdue tasks
    const overdueTasks = await db.select({
      id: tasks.id,
      title: tasks.title,
      dueDate: tasks.dueDate,
      priority: tasks.priority,
      assigneeId: tasks.assigneeId,
      assigneeName: users.name,
      status: tasks.status,
    })
    .from(tasks)
    .leftJoin(users, eq(tasks.assigneeId, users.id))
    .where(and(
      isManager ? inArray(tasks.assigneeId, teamIds) : eq(tasks.assigneeId, context.userId),
      lt(tasks.dueDate, now),
      not(eq(tasks.status, 'Completed'))
    ))
    .orderBy(tasks.dueDate)
    .limit(15);

    // Get high priority pending tasks
    const highPriorityTasks = await db.select({
      id: tasks.id,
      title: tasks.title,
      priority: tasks.priority,
      dueDate: tasks.dueDate,
      assigneeName: users.name,
    })
    .from(tasks)
    .leftJoin(users, eq(tasks.assigneeId, users.id))
    .where(and(
      isManager ? inArray(tasks.assigneeId, teamIds) : eq(tasks.assigneeId, context.userId),
      eq(tasks.status, 'Pending'),
      or(eq(tasks.priority, 'Critical'), eq(tasks.priority, 'High'))
    ))
    .limit(10);

    // Get tasks stuck in progress for > 7 days
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const stuckTasks = await db.select({
      id: tasks.id,
      title: tasks.title,
      assigneeName: users.name,
      assigneeId: tasks.assigneeId,
      status: tasks.status,
    })
    .from(tasks)
    .leftJoin(users, eq(tasks.assigneeId, users.id))
    .where(and(
      isManager ? inArray(tasks.assigneeId, teamIds) : eq(tasks.assigneeId, context.userId),
      eq(tasks.status, 'In Progress'),
      lt(tasks.updatedAt, sevenDaysAgo)
    ))
    .limit(10);

    // Check for active workload interventions I'm handling
    const activeInterventions = await db.select({
      id: ariaWorkloadInterventions.id,
      employeeId: ariaWorkloadInterventions.employeeId,
      interventionType: ariaWorkloadInterventions.interventionType,
      status: ariaWorkloadInterventions.status,
    })
    .from(ariaWorkloadInterventions)
    .where(and(
      eq(ariaWorkloadInterventions.organizationId, context.organizationId),
      or(
        eq(ariaWorkloadInterventions.status, 'initiated'),
        eq(ariaWorkloadInterventions.status, 'in_progress')
      )
    ))
    .limit(5);

    // Check recent proactive alerts I've raised
    const recentAlerts = await db.select({
      id: ariaProactiveAlerts.id,
      alertType: ariaProactiveAlerts.alertType,
      targetUserId: ariaProactiveAlerts.targetUserId,
      createdAt: ariaProactiveAlerts.createdAt,
    })
    .from(ariaProactiveAlerts)
    .where(and(
      eq(ariaProactiveAlerts.organizationId, context.organizationId),
      gte(ariaProactiveAlerts.createdAt, new Date(now.getTime() - 24 * 60 * 60 * 1000))
    ))
    .limit(10);

    const totalIssues = overdueTasks.length + highPriorityTasks.length + stuckTasks.length;

    // Build ARIA's active handling status - what I'm doing about issues
    const handlingStatus: string[] = [];
    
    // What I'm actively doing
    if (activeInterventions.length > 0) {
      handlingStatus.push(`I'm managing ${activeInterventions.length} workload intervention(s) - helping redistribute work`);
    }
    
    if (recentAlerts.length > 0) {
      handlingStatus.push(`I've raised ${recentAlerts.length} proactive alert(s) in the last 24 hours for attention`);
    }
    
    // What I'm monitoring and ready to handle
    const inProgressTasks = overdueTasks.filter(t => t.status === 'In Progress');
    const pendingOverdue = overdueTasks.filter(t => t.status === 'Pending');
    
    if (inProgressTasks.length > 0) {
      const names = [...new Set(inProgressTasks.map(t => t.assigneeName?.split(' ')[0]).filter(Boolean))].slice(0, 3);
      handlingStatus.push(`I'm monitoring ${inProgressTasks.length} overdue task(s) still in progress - ${names.join(', ')} are working on them`);
    }
    
    if (pendingOverdue.length > 0) {
      handlingStatus.push(`${pendingOverdue.length} overdue task(s) haven't started yet - I can send reminders or redistribute if you'd like`);
    }
    
    if (stuckTasks.length > 0) {
      handlingStatus.push(`${stuckTasks.length} task(s) have been stuck for over 7 days - I can check in with the assignees`);
    }
    
    if (highPriorityTasks.length > 0) {
      handlingStatus.push(`${highPriorityTasks.length} high-priority task(s) are pending - I'll keep them on my radar`);
    }

    // Build a proactive response instead of a to-do list
    let message: string;
    if (totalIssues === 0 && activeRedistributions.length === 0) {
      message = "Everything is running smoothly! No issues require intervention right now. I'm continuously monitoring for any changes.";
    } else if (totalIssues === 0 && activeRedistributions.length > 0) {
      message = `I'm currently handling ${activeRedistributions.length} work redistribution(s). No other critical issues at the moment.`;
    } else {
      message = `Here's my current status:\n\n${handlingStatus.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\nWould you like me to take action on any of these? I can send reminders, redistribute tasks, or follow up with team members.`;
    }

    // Build status table showing ARIA's handling progress
    const statusRows: string[][] = [];
    
    if (activeInterventions.length > 0) {
      activeInterventions.forEach(intervention => {
        const userName = teamMap.get(intervention.employeeId || '')?.split(' ')[0] || 'Unknown';
        statusRows.push(['Workload Intervention', userName, intervention.interventionType || 'Support', '🔄 In Progress']);
      });
    }
    
    if (inProgressTasks.length > 0) {
      inProgressTasks.slice(0, 3).forEach(t => {
        statusRows.push([t.title.slice(0, 20) + '...', t.assigneeName?.split(' ')[0] || 'Unknown', 'Being worked on', '👁️ Monitoring']);
      });
    }

    return {
      success: true,
      message,
      visualData: [
        {
          type: 'chart',
          content: {
            type: 'metrics',
            title: 'Issue Status Overview',
            data: [
              { label: 'Actively Handling', value: activeInterventions.length },
              { label: 'Monitoring', value: inProgressTasks.length },
              { label: 'Ready to Act', value: pendingOverdue.length + stuckTasks.length },
              { label: 'On My Radar', value: highPriorityTasks.length },
            ]
          }
        },
        statusRows.length > 0 ? {
          type: 'table',
          content: {
            headers: ['Item', 'Who', 'Status', 'My Action'],
            rows: statusRows
          }
        } : null,
      ].filter(Boolean),
    };
  }

  // GET WORKLOAD DISTRIBUTION - tasks per person, burnout risk
  private async executeGetWorkloadDistribution(context: AriaContext, slots: Record<string, any>) {
    // Get team members with their task counts
    const teamMembers = await db.select({
      id: users.id,
      name: users.name,
      role: users.role,
    })
    .from(users)
    .where(and(
      eq(users.organizationId, context.organizationId),
      eq(users.isActive, true)
    ));

    // Get task counts per user
    const workloadData = await Promise.all(teamMembers.map(async (member) => {
      const memberTasks = await db.select({ id: tasks.id, status: tasks.status })
        .from(tasks)
        .where(and(
          eq(tasks.assigneeId, member.id),
          not(eq(tasks.status, 'Completed'))
        ));
      
      // Calculate workload risk based on task count
      const taskCount = memberTasks.length;
      const workloadRisk = taskCount > 8 ? 80 : taskCount > 5 ? 50 : taskCount > 3 ? 30 : 10;
      
      return {
        name: member.name.split(' ')[0], // First name only for chart
        tasks: memberTasks.length,
        pending: memberTasks.filter(t => t.status === 'Pending').length,
        inProgress: memberTasks.filter(t => t.status === 'In Progress').length,
        burnoutRisk: workloadRisk,
        workloadRisk: workloadRisk,
      };
    }));

    // Sort by task count descending
    workloadData.sort((a, b) => b.tasks - a.tasks);

    const heaviestWorkload = workloadData.slice(0, 10);
    const atRisk = workloadData.filter(w => w.burnoutRisk > 50 || w.workloadRisk > 70);
    const avgTasks = Math.round(workloadData.reduce((sum, w) => sum + w.tasks, 0) / (workloadData.length || 1));

    // Build table with team member workload details
    const workloadRows = heaviestWorkload.map(w => [
      w.name,
      String(w.tasks),
      String(w.pending),
      String(w.inProgress),
      w.workloadRisk > 70 ? '🔴 High' : w.workloadRisk > 50 ? '🟡 Medium' : '🟢 Normal'
    ]);

    return {
      success: true,
      message: `Team workload analysis: ${heaviestWorkload[0]?.name || 'No one'} has the most tasks (${heaviestWorkload[0]?.tasks || 0}). Average is ${avgTasks} tasks per person.${atRisk.length > 0 ? ` ${atRisk.length} team member(s) at elevated workload.` : ''}`,
      visualData: [
        {
          type: 'chart',
          content: {
            type: 'metrics',
            title: 'Workload Summary',
            data: [
              { label: 'Team Size', value: workloadData.length },
              { label: 'Avg Tasks', value: avgTasks },
              { label: 'Max Tasks', value: heaviestWorkload[0]?.tasks || 0 },
              { label: 'At Risk', value: atRisk.length },
            ]
          }
        },
        {
          type: 'table',
          content: {
            headers: ['Team Member', 'Total Tasks', 'Pending', 'In Progress', 'Load Level'],
            rows: workloadRows.length > 0 ? workloadRows : [['No team members found', '', '', '', '']]
          }
        }
      ],
    };
  }

  // GET PENDING BY PRIORITY - pending tasks grouped by priority - WITH TABLE LIST
  private async executeGetPendingByPriority(context: AriaContext, slots: Record<string, any>) {
    const isManager = ['Admin', 'Manager', 'Coordinator', 'Branch Manager', 'Organization Owner'].includes(context.userRole);
    
    const teamMemberIds = await db.select({ id: users.id })
      .from(users)
      .where(eq(users.organizationId, context.organizationId));
    const teamIds = teamMemberIds.map(u => u.id);

    const pendingTasks = await db.select({
      id: tasks.id,
      title: tasks.title,
      priority: tasks.priority,
      dueDate: tasks.dueDate,
      assigneeName: users.name,
    })
    .from(tasks)
    .leftJoin(users, eq(tasks.assigneeId, users.id))
    .where(and(
      isManager ? inArray(tasks.assigneeId, teamIds) : eq(tasks.assigneeId, context.userId),
      eq(tasks.status, 'Pending')
    ))
    .orderBy(desc(tasks.priority), tasks.dueDate)
    .limit(25);

    const critical = pendingTasks.filter(t => t.priority === 'Critical').length;
    const high = pendingTasks.filter(t => t.priority === 'High').length;
    const medium = pendingTasks.filter(t => t.priority === 'Medium').length;
    const low = pendingTasks.filter(t => t.priority === 'Low').length;
    const none = pendingTasks.filter(t => !t.priority || t.priority === 'Normal').length;

    // Build table rows with actual task data
    const tableRows = pendingTasks.map(t => [
      t.title.slice(0, 30) + (t.title.length > 30 ? '...' : ''),
      t.priority || 'Normal',
      t.assigneeName || 'Unassigned',
      t.dueDate ? new Date(t.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'No due date'
    ]);

    return {
      success: true,
      message: `${pendingTasks.length} pending tasks found: ${critical} critical, ${high} high, ${medium} medium, ${low + none} low/normal priority.`,
      visualData: [
        {
          type: 'chart',
          content: {
            type: 'metrics',
            title: 'Summary',
            data: [
              { label: 'Total Pending', value: pendingTasks.length },
              { label: 'Critical', value: critical },
              { label: 'High', value: high },
              { label: 'Med/Low', value: medium + low + none },
            ]
          }
        },
        {
          type: 'table',
          content: {
            headers: ['Task', 'Priority', 'Assignee', 'Due Date'],
            rows: tableRows.length > 0 ? tableRows : [['No pending tasks found', '', '', '']]
          }
        }
      ],
    };
  }

  // GET LEARNING RESOURCES - Find personalized learning materials using Tavily API
  private async executeGetLearningResources(context: AriaContext, slots: Record<string, any>) {
    const skill = slots.skill || 'professional development';
    const level = slots.level || 'intermediate';
    
    try {
      // Search for resources using Tavily API
      const [youtube, book, article, mentor] = await Promise.all([
        this.searchYouTubeForLearning(skill, level),
        this.searchBookForLearning(skill),
        this.searchArticleForLearning(skill),
        this.findTeamMentor(context.organizationId, context.userId, skill)
      ]);
      
      // Build rich message with recommendations
      let message = `Here are personalized learning resources for ${skill}:\n\n`;
      const visualData: any[] = [];
      const recommendations: any[] = [];
      
      if (youtube) {
        message += `VIDEO: ${youtube.title}\n`;
        recommendations.push({
          type: 'youtube',
          title: youtube.title,
          url: youtube.url,
          thumbnail: youtube.thumbnail,
          channel: youtube.channel
        });
      }
      
      if (book) {
        message += `BOOK: ${book.title} by ${book.author}\n`;
        recommendations.push({
          type: 'book',
          title: book.title,
          url: book.url,
          thumbnail: book.thumbnail,
          author: book.author
        });
      }
      
      if (article) {
        message += `ARTICLE: ${article.title} (${article.source})\n`;
        recommendations.push({
          type: 'article',
          title: article.title,
          url: article.url,
          thumbnail: article.thumbnail,
          source: article.source
        });
      }
      
      if (mentor) {
        message += `MENTOR: ${mentor.name} from your team has relevant skills\n`;
        recommendations.push({
          type: 'mentor',
          name: mentor.name,
          skills: mentor.skills,
          userId: mentor.userId
        });
      }
      
      if (recommendations.length === 0) {
        message = `I couldn't find specific resources for "${skill}" right now. Try being more specific about what you want to learn, or I can help you find a team member with relevant expertise.`;
      } else {
        message += `\nHappy learning! Let me know if you need anything else.`;
      }
      
      // Add visual cards for each recommendation
      if (recommendations.length > 0) {
        visualData.push({
          type: 'learning_resources',
          content: {
            skill,
            level,
            recommendations
          }
        });
      }
      
      return {
        success: true,
        message,
        visualData
      };
    } catch (error) {
      console.error('[ARIA] Learning resources search failed:', error);
      return {
        success: false,
        message: `I encountered an issue finding learning resources. Please try again or ask me to connect you with a team mentor who has ${skill} experience.`,
        visualData: []
      };
    }
  }
  
  // Helper: Search YouTube using Tavily
  private async searchYouTubeForLearning(topic: string, level: string): Promise<{ title: string; url: string; thumbnail: string; channel: string } | null> {
    if (!process.env.TAVILY_API_KEY) return null;
    
    try {
      const response = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query: `site:youtube.com ${topic} ${level} tutorial`,
          search_depth: 'basic',
          max_results: 3,
          include_images: true
        })
      });
      
      const data = await response.json();
      
      if (data.results && data.results.length > 0) {
        const result = data.results[0];
        const videoIdMatch = result.url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
        const videoId = videoIdMatch ? videoIdMatch[1] : null;
        const channelMatch = result.title.match(/- (.+)$/);
        
        return {
          title: result.title || `${topic} Tutorial`,
          url: result.url,
          thumbnail: videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : (result.image || ''),
          channel: channelMatch ? channelMatch[1].trim() : 'YouTube'
        };
      }
    } catch (error) {
      console.error('[ARIA] YouTube search failed:', error);
    }
    return null;
  }
  
  // Helper: Search for books using Tavily
  private async searchBookForLearning(topic: string): Promise<{ title: string; url: string; thumbnail: string; author: string } | null> {
    if (!process.env.TAVILY_API_KEY) return null;
    
    try {
      const response = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query: `best ${topic} book recommendation amazon`,
          search_depth: 'basic',
          max_results: 3,
          include_images: true
        })
      });
      
      const data = await response.json();
      
      if (data.results && data.results.length > 0) {
        const result = data.results.find((r: any) => 
          r.url.includes('amazon') || r.url.includes('goodreads') || r.title.toLowerCase().includes('book')
        ) || data.results[0];
        
        const authorMatch = result.title.match(/by ([^|,\-]+)/i) || result.content?.match(/by ([^|,\-]+)/i);
        
        return {
          title: result.title || `${topic} Book`,
          url: result.url,
          thumbnail: result.image || '',
          author: authorMatch ? authorMatch[1].trim() : 'Various Authors'
        };
      }
    } catch (error) {
      console.error('[ARIA] Book search failed:', error);
    }
    return null;
  }
  
  // Helper: Search for articles using Tavily
  private async searchArticleForLearning(topic: string): Promise<{ title: string; url: string; thumbnail: string; source: string } | null> {
    if (!process.env.TAVILY_API_KEY) return null;
    
    try {
      const response = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query: `${topic} guide article tutorial 2024`,
          search_depth: 'basic',
          max_results: 5,
          include_images: true
        })
      });
      
      const data = await response.json();
      
      if (data.results && data.results.length > 0) {
        const result = data.results.find((r: any) => 
          !r.url.includes('youtube.com') && !r.url.includes('amazon.com')
        ) || data.results[0];
        
        let source = 'Unknown';
        try {
          source = new URL(result.url).hostname.replace('www.', '');
        } catch {}
        
        return {
          title: result.title || `${topic} Guide`,
          url: result.url,
          thumbnail: result.image || '',
          source
        };
      }
    } catch (error) {
      console.error('[ARIA] Article search failed:', error);
    }
    return null;
  }
  
  // Helper: Find team mentor with relevant skills
  private async findTeamMentor(
    organizationId: string,
    excludeUserId: string,
    skill: string
  ): Promise<{ name: string; skills: string[]; userId: string } | null> {
    try {
      const potentialMentors = await db
        .select({
          user: users,
          profile: userProfiles
        })
        .from(users)
        .leftJoin(userProfiles, eq(users.id, userProfiles.userId))
        .where(
          and(
            eq(users.organizationId, organizationId),
            not(eq(users.id, excludeUserId)),
            inArray(users.role, ['Employee', 'Coordinator', 'Branch Manager'])
          )
        );
      
      const skillLower = skill.toLowerCase();
      
      for (const { user, profile } of potentialMentors) {
        const userSkills = (profile?.skills as string[]) || [];
        const hasMatchingSkill = userSkills.some(s => 
          s.toLowerCase().includes(skillLower) || skillLower.includes(s.toLowerCase())
        );
        
        if (hasMatchingSkill) {
          return {
            name: user.name || user.email,
            skills: userSkills.slice(0, 5),
            userId: user.id
          };
        }
      }
      
      // Return a senior team member if no skill match
      const senior = potentialMentors.find(({ user }) => 
        user.role === 'Coordinator' || user.role === 'Branch Manager'
      );
      
      if (senior) {
        const seniorSkills = (senior.profile?.skills as string[]) || [];
        return {
          name: senior.user.name || senior.user.email,
          skills: seniorSkills.slice(0, 5),
          userId: senior.user.id
        };
      }
    } catch (error) {
      console.error('[ARIA] Mentor search failed:', error);
    }
    return null;
  }

  // =====================================================
  // EMAIL INTEGRATION FUNCTIONS (IMAP Business Email)
  // =====================================================

  // GET EMAILS - Fetch user's recent emails via IMAP connection
  private async executeGetEmails(context: AriaContext, slots: Record<string, any>) {
    try {
      const { emailMessages, businessEmailConfigs } = await import("@shared/schema");
      
      // Check if user has IMAP email configured
      const [emailConfig] = await db
        .select()
        .from(businessEmailConfigs)
        .where(and(
          eq(businessEmailConfigs.organizationId, context.organizationId),
          eq(businessEmailConfigs.isActive, true)
        ))
        .limit(1);

      if (!emailConfig) {
        return {
          success: false,
          message: "No email connection found. Please set up your IMAP email connection in settings to use email features.",
          visualData: []
        };
      }

      const filter = slots.filter || 'unread';
      const count = Math.min(slots.count || 5, 10);

      // Fetch emails from database (synced via IMAP)
      let emailQuery = db
        .select()
        .from(emailMessages)
        .where(and(
          eq(emailMessages.configId, emailConfig.id),
          eq(emailMessages.isInbound, true)
        ))
        .orderBy(desc(emailMessages.receivedAt))
        .limit(count);

      if (filter === 'unread') {
        emailQuery = db
          .select()
          .from(emailMessages)
          .where(and(
            eq(emailMessages.configId, emailConfig.id),
            eq(emailMessages.isInbound, true),
            eq(emailMessages.isRead, false)
          ))
          .orderBy(desc(emailMessages.receivedAt))
          .limit(count);
      }

      const emails = await emailQuery;

      if (emails.length === 0) {
        return {
          success: true,
          message: filter === 'unread' 
            ? "You have no unread emails. Your inbox is clear!"
            : "No recent emails found in your inbox.",
          visualData: []
        };
      }

      // Build email summaries
      const emailSummaries: string[] = [];
      for (const email of emails) {
        const senderName = email.fromName || email.fromEmail || 'Unknown';
        const bodyPreview = (email.bodyText || '').replace(/\s+/g, ' ').trim().slice(0, 200);
        emailSummaries.push(
          `${emailSummaries.length + 1}. From ${senderName}\n` +
          `   Subject: ${email.subject || '(No subject)'}\n` +
          `   Says: ${bodyPreview}${(email.bodyText || '').length > 200 ? '...' : ''}`
        );
      }

      const unreadCount = emails.filter(e => !e.isRead).length;
      
      const summaryText = `Here's what's in your inbox:\n\n${emailSummaries.join('\n\n')}`;

      return {
        success: true,
        message: summaryText,
        visualData: [
          {
            type: 'chart',
            content: {
              type: 'metrics',
              title: 'Email Summary',
              data: [
                { label: 'Shown', value: emails.length },
                { label: 'Unread', value: unreadCount },
              ]
            }
          }
        ],
      };
    } catch (error) {
      console.error('[ARIA Get Emails Error]:', error);
      return {
        success: false,
        message: "I couldn't fetch your emails right now. Please make sure your email connection is set up and try again.",
        visualData: []
      };
    }
  }

  // ANALYZE EMAILS - AI analysis of emails via IMAP
  private async executeAnalyzeEmails(context: AriaContext, slots: Record<string, any>) {
    try {
      const { emailMessages, businessEmailConfigs } = await import("@shared/schema");
      
      // Check if user has IMAP email configured
      const [emailConfig] = await db
        .select()
        .from(businessEmailConfigs)
        .where(and(
          eq(businessEmailConfigs.organizationId, context.organizationId),
          eq(businessEmailConfigs.isActive, true)
        ))
        .limit(1);

      if (!emailConfig) {
        return {
          success: false,
          message: "No email connection found. Please set up your IMAP email connection to let me analyze your emails.",
          visualData: []
        };
      }

      const action = slots.action || 'find_important';
      
      // Fetch unread emails from database
      const emails = await db
        .select()
        .from(emailMessages)
        .where(and(
          eq(emailMessages.configId, emailConfig.id),
          eq(emailMessages.isInbound, true),
          eq(emailMessages.isRead, false)
        ))
        .orderBy(desc(emailMessages.sentAt))
        .limit(10);

      if (emails.length === 0) {
        return {
          success: true,
          message: "Your inbox is clear! No unread emails to analyze.",
          visualData: []
        };
      }

      // Build email summaries with content
      const emailsToAnalyze = emails.slice(0, 5);
      const emailSummaries = emailsToAnalyze.map((e, i) => 
        `EMAIL ${i + 1}:\nFROM: ${e.fromName || e.fromEmail}\nSUBJECT: ${e.subject || '(No subject)'}\nDATE: ${e.sentAt ? new Date(e.sentAt).toLocaleDateString() : 'Unknown'}\nCONTENT:\n${(e.bodyText || '').substring(0, 1000)}`
      ).join('\n\n---\n\n');

      const analysisPrompt = action === 'suggest_tasks'
        ? `Analyze these emails and suggest which ones could become tasks. For each potential task, provide: the email subject, suggested task title, and priority level.

IMPORTANT: Do NOT use markdown formatting. No asterisks, no hashtags. Use plain text with clear structure like:
1. Email Subject: [subject]
   Suggested Task: [task title]
   Priority: High/Medium/Low
   
EMAILS:
${emailSummaries}`
        : action === 'summarize'
        ? `Summarize these emails briefly. For each email, give a clear summary of what it's about and if any action is needed.

IMPORTANT: Do NOT use markdown formatting. No asterisks, no hashtags. Use plain text with clear structure like:
1. [Subject] - from [Sender]
   Summary: [one sentence summary]
   Action needed: Yes/No

EMAILS:
${emailSummaries}`
        : `Identify which of these emails are most important and need immediate attention. Rank them by urgency and explain briefly why. Focus on client communications, deadlines, and action items.

IMPORTANT: Do NOT use markdown formatting. No asterisks, no hashtags, no bold text. Use plain text with clear structure like:
1. [Subject] - from [Sender]
   Urgency: High/Medium/Low
   Reason: [brief explanation]

EMAILS:
${emailSummaries}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: "You are an email assistant helping a busy professional. Be concise and actionable. NEVER use markdown formatting like asterisks or hashtags. Use plain text only with clear numbered lists and indentation." },
          { role: "user", content: analysisPrompt }
        ],
        temperature: 0.3,
        max_tokens: 800,
      });

      const analysis = response.choices[0].message.content || "I analyzed your emails but couldn't generate insights.";

      const actionLabels: Record<string, string> = {
        'summarize': 'Email Summary',
        'find_important': 'Priority Emails',
        'suggest_tasks': 'Suggested Tasks from Emails'
      };

      return {
        success: true,
        message: analysis,
        visualData: [
          {
            type: 'chart',
            content: {
              type: 'metrics',
              title: actionLabels[action] || 'Email Analysis',
              data: [
                { label: 'Emails Analyzed', value: emailsToAnalyze.length },
              ]
            }
          }
        ],
      };
    } catch (error) {
      console.error('[ARIA Analyze Emails Error]:', error);
      return {
        success: false,
        message: "I couldn't analyze your emails right now. Please try again later.",
        visualData: []
      };
    }
  }

  private async executeQueryEmailConversations(context: AriaContext, slots: Record<string, any>) {
    try {
      const clientName = slots.client_name || '';
      const action = slots.action || 'full_history';

      let emailQuery = db.select({
        id: emailMessages.id,
        fromEmail: emailMessages.fromEmail,
        fromName: emailMessages.fromName,
        toEmail: emailMessages.toEmail,
        subject: emailMessages.subject,
        bodyText: emailMessages.bodyText,
        sentAt: emailMessages.sentAt,
        isInbound: emailMessages.isInbound,
        linkedClientId: emailMessages.linkedClientId,
      })
      .from(emailMessages)
      .where(eq(emailMessages.organizationId, context.organizationId))
      .orderBy(desc(emailMessages.sentAt))
      .limit(action === 'latest' ? 10 : 30);

      const allEmails = await emailQuery;

      let relevantEmails = allEmails;
      if (clientName) {
        const nameLC = clientName.toLowerCase();
        relevantEmails = allEmails.filter(e => {
          const fromMatch = (e.fromName || '').toLowerCase().includes(nameLC) ||
                            (e.fromEmail || '').toLowerCase().includes(nameLC);
          const toMatch = (e.toEmail || '').toLowerCase().includes(nameLC);
          const subjectMatch = (e.subject || '').toLowerCase().includes(nameLC);
          return fromMatch || toMatch || subjectMatch;
        });

        if (relevantEmails.length === 0) {
          const clientResults = await db.select({ id: clients.id, name: clients.name, email: clients.email })
            .from(clients)
            .where(and(
              eq(clients.organizationId, context.organizationId),
              ilike(clients.name, `%${clientName}%`)
            ))
            .limit(5);

          if (clientResults.length > 0) {
            const clientEmails = clientResults.map(c => c.email?.toLowerCase()).filter(Boolean);
            const clientNames = clientResults.map(c => c.name?.toLowerCase()).filter(Boolean);
            relevantEmails = allEmails.filter(e => {
              return clientEmails.some(ce => ce && ((e.fromEmail || '').toLowerCase().includes(ce) || (e.toEmail || '').toLowerCase().includes(ce))) ||
                     clientNames.some(cn => cn && ((e.fromName || '').toLowerCase().includes(cn)));
            });
          }
        }
      }

      if (relevantEmails.length === 0) {
        return {
          success: true,
          message: clientName
            ? `I couldn't find any email conversations with "${clientName}". They may not have any email exchanges yet, or the name might be spelled differently.`
            : `No recent email conversations found in the system.`
        };
      }

      const sorted = relevantEmails.sort((a, b) => (a.sentAt?.getTime() || 0) - (b.sentAt?.getTime() || 0));

      if (action === 'summary' && openai) {
        const emailContent = sorted.map(e => {
          const dir = e.isInbound ? 'CLIENT' : 'US';
          return `[${dir}] ${e.sentAt?.toISOString().split('T')[0] || 'unknown'} | From: ${e.fromName || e.fromEmail} | Subject: ${e.subject}\n${(e.bodyText || '').substring(0, 600)}`;
        }).join('\n---\n');

        const summaryResponse = await openai.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: "Summarize the email conversation history. Explain what was discussed, what proposals were made, what the client inquired about, and the current status. Use plain text, no markdown. Be specific and detailed." },
            { role: "user", content: emailContent }
          ],
          temperature: 0.3,
          max_tokens: 800,
        });

        return {
          success: true,
          message: summaryResponse.choices[0].message.content || 'Unable to generate summary.'
        };
      }

      const lines: string[] = [];
      lines.push(clientName ? `Email conversation history with ${clientName}:` : `Recent email conversations:`);
      lines.push('');

      for (const email of sorted) {
        const direction = email.isInbound ? 'FROM CLIENT' : 'SENT BY US';
        const date = email.sentAt ? email.sentAt.toISOString().split('T')[0] : 'unknown date';
        const body = (email.bodyText || '').substring(0, 500).trim();
        lines.push(`[${direction}] ${date}`);
        lines.push(`From: ${email.fromName || email.fromEmail} | To: ${email.toEmail}`);
        lines.push(`Subject: ${email.subject || '(no subject)'}`);
        if (body) lines.push(`Content: ${body}`);
        lines.push('---');
      }

      return {
        success: true,
        message: lines.join('\n')
      };
    } catch (error) {
      console.error('[ARIA Query Email Conversations Error]:', error);
      return {
        success: false,
        message: "I had trouble retrieving the email conversations. Please try again."
      };
    }
  }

  // =====================================================
  // CALENDAR INTEGRATION FUNCTIONS (Google Calendar + Outlook)
  // =====================================================

  // GET CALENDAR EVENTS - Fetch from Google Calendar or Outlook using user tokens
  private async executeGetCalendarEvents(context: AriaContext, slots: Record<string, any>) {
    try {
      const userId = context.userId;
      const timeRange = slots.time_range || 'upcoming';
      const source = slots.source || 'auto';

      // Check which calendar is connected for this user
      const googleConnected = await calendarService.isUserCalendarConnected(userId);
      const outlookConnected = await outlookService.isUserOutlookConnected(userId);

      if (!googleConnected && !outlookConnected) {
        return {
          success: false,
          message: "No calendar is connected yet. Please connect Google Calendar or Outlook in settings to see your calendar events.",
          visualData: []
        };
      }

      let events: Array<{ title: string; start: Date; end: Date; location?: string; isAllDay: boolean }> = [];
      let calendarSource = '';

      // Use the requested source, or auto-detect
      if ((source === 'google' || source === 'auto') && googleConnected) {
        const googleEvents = timeRange === 'today' 
          ? await calendarService.getUserTodaysEvents(userId)
          : await calendarService.getUserUpcomingEvents(userId, 10);
        events = googleEvents.map(e => ({
          title: e.title,
          start: e.start,
          end: e.end,
          location: e.location,
          isAllDay: e.isAllDay
        }));
        calendarSource = 'Google Calendar';
      } else if ((source === 'outlook' || source === 'auto') && outlookConnected) {
        const outlookEvents = timeRange === 'today'
          ? await outlookService.getUserTodaysEvents(userId)
          : await outlookService.getUserUpcomingEvents(userId, 10);
        events = outlookEvents.map(e => ({
          title: e.subject,
          start: e.start,
          end: e.end,
          location: e.location,
          isAllDay: e.isAllDay
        }));
        calendarSource = 'Outlook';
      }

      if (events.length === 0) {
        return {
          success: true,
          message: timeRange === 'today' 
            ? `You have no events scheduled for today in ${calendarSource}. Your schedule is clear!`
            : `No upcoming events found in ${calendarSource}.`,
          visualData: []
        };
      }

      const eventRows = events.map(e => {
        const dateStr = e.start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const timeStr = e.isAllDay ? 'All day' : e.start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        return [
          e.title.slice(0, 35) + (e.title.length > 35 ? '...' : ''),
          dateStr,
          timeStr,
          e.location?.slice(0, 20) || 'No location'
        ];
      });

      return {
        success: true,
        message: `You have ${events.length} ${timeRange === 'today' ? "event(s) today" : "upcoming event(s)"} in ${calendarSource}.`,
        visualData: [
          {
            type: 'chart',
            content: {
              type: 'metrics',
              title: `${calendarSource} - ${timeRange === 'today' ? 'Today' : 'Upcoming'}`,
              data: [
                { label: 'Events', value: events.length },
              ]
            }
          },
          {
            type: 'table',
            content: {
              headers: ['Event', 'Date', 'Time', 'Location'],
              rows: eventRows
            }
          }
        ],
      };
    } catch (error: any) {
      console.error('[ARIA Get Calendar Events Error]:', error);
      
      // Check for specific OAuth errors
      const errorMessage = error?.message || '';
      const isTokenRevoked = errorMessage.includes('invalid_grant') || 
                             errorMessage.includes('revoked') || 
                             errorMessage.includes('expired');
      
      return {
        success: false,
        message: isTokenRevoked 
          ? "Your calendar access has expired or been revoked. Please go to Settings > Integrations and reconnect your Google Calendar or Outlook to refresh the connection."
          : "I couldn't fetch your calendar events right now. Please make sure your calendar is connected and try again.",
        visualData: []
      };
    }
  }

  // =====================================================
  // OUTLOOK EMAIL INTEGRATION FUNCTIONS
  // =====================================================

  // GET OUTLOOK EMAILS - Fetch from Outlook/Microsoft 365 with content summaries
  private async executeGetOutlookEmails(context: AriaContext, slots: Record<string, any>) {
    try {
      const userId = context.userId;
      const isConnected = await outlookService.isUserOutlookConnected(userId);
      if (!isConnected) {
        return {
          success: false,
          message: "Outlook is not connected yet. Please connect your Outlook/Microsoft 365 account in settings to use email features.",
          visualData: []
        };
      }

      const filter = slots.filter || 'unread';
      const count = Math.min(slots.count || 5, 10);

      const emails = filter === 'unread' 
        ? await outlookService.getUserUnreadEmails(userId, count)
        : await outlookService.getUserRecentEmails(userId, count);

      if (emails.length === 0) {
        return {
          success: true,
          message: filter === 'unread' 
            ? "You have no unread emails in Outlook. Your inbox is clear!"
            : "No recent emails found in your Outlook inbox.",
          visualData: []
        };
      }

      // Fetch full content for each email and create summaries
      const emailSummaries: string[] = [];
      for (const email of emails.slice(0, 5)) {
        const fullContent = await outlookService.getUserEmailContent(userId, email.id);
        const contentPreview = fullContent 
          ? fullContent.slice(0, 150).trim() + (fullContent.length > 150 ? '...' : '')
          : email.snippet.slice(0, 100);
        
        const fromName = email.from.split('@')[0];
        const dateStr = email.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        emailSummaries.push(`${fromName} (${dateStr}): "${email.subject}" - ${contentPreview}`);
      }

      const unreadCount = emails.filter(e => !e.isRead).length;
      const summaryText = emailSummaries.join('\n\n');

      return {
        success: true,
        message: `You have ${emails.length} ${filter === 'unread' ? 'unread' : 'recent'} email${emails.length !== 1 ? 's' : ''} in Outlook. ${unreadCount > 0 ? `${unreadCount} need your attention.` : ''}\n\nHere's what they say:\n\n${summaryText}`,
        visualData: [
          {
            type: 'chart',
            content: {
              type: 'metrics',
              title: 'Outlook Email Summary',
              data: [
                { label: 'Total Shown', value: emails.length },
                { label: 'Unread', value: unreadCount },
              ]
            }
          }
        ],
      };
    } catch (error) {
      console.error('[ARIA Get Outlook Emails Error]:', error);
      return {
        success: false,
        message: "I couldn't fetch your Outlook emails right now. Please make sure Outlook is connected and try again.",
        visualData: []
      };
    }
  }

  // =====================================================
  // ASANA INTEGRATION FUNCTIONS
  // =====================================================

  // GET ASANA TASKS - Fetch tasks from Asana with content summaries
  private async executeGetAsanaTasks(context: AriaContext, slots: Record<string, any>) {
    try {
      const userId = context.userId;
      const isConnected = await asanaService.isUserAsanaConnected(userId);
      if (!isConnected) {
        return {
          success: false,
          message: "Asana is not connected yet. Please connect your Asana account in settings to view your tasks.",
          visualData: []
        };
      }

      const filter = slots.filter || 'incomplete';

      const asanaTasks = filter === 'incomplete'
        ? await asanaService.getUserIncompleteTasks(userId)
        : await asanaService.getUserMyTasks(userId);

      if (asanaTasks.length === 0) {
        return {
          success: true,
          message: filter === 'incomplete'
            ? "You have no incomplete tasks in Asana. Great job!"
            : "No tasks found in your Asana account.",
          visualData: []
        };
      }

      // Build task summaries with descriptions
      const taskSummaries = asanaTasks.slice(0, 8).map((t, i) => {
        const dueInfo = t.dueOn 
          ? `Due: ${t.dueOn.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
          : 'No due date';
        const notes = t.notes ? t.notes.replace(/\s+/g, ' ').trim().slice(0, 100) : '';
        return `${i + 1}. ${t.name}\n   ${t.projectName ? `Project: ${t.projectName} | ` : ''}${dueInfo}${notes ? `\n   Notes: ${notes}${t.notes && t.notes.length > 100 ? '...' : ''}` : ''}`;
      });

      const incompleteCount = asanaTasks.filter(t => !t.completed).length;
      const overdueCount = asanaTasks.filter(t => !t.completed && t.dueOn && t.dueOn < new Date()).length;

      const summaryText = `Here are your Asana tasks:\n\n${taskSummaries.join('\n\n')}${asanaTasks.length > 8 ? `\n\n...and ${asanaTasks.length - 8} more tasks.` : ''}`;

      return {
        success: true,
        message: summaryText,
        visualData: [
          {
            type: 'chart',
            content: {
              type: 'metrics',
              title: 'Asana Tasks',
              data: [
                { label: 'Total', value: asanaTasks.length },
                { label: 'Incomplete', value: incompleteCount },
                { label: 'Overdue', value: overdueCount },
              ]
            }
          }
        ],
      };
    } catch (error) {
      console.error('[ARIA Get Asana Tasks Error]:', error);
      return {
        success: false,
        message: "I couldn't fetch your Asana tasks right now. Please make sure Asana is connected and try again.",
        visualData: []
      };
    }
  }

  // GET ASANA PROJECTS - Fetch projects from Asana
  private async executeGetAsanaProjects(context: AriaContext, slots: Record<string, any>) {
    try {
      const userId = context.userId;
      const isConnected = await asanaService.isUserAsanaConnected(userId);
      if (!isConnected) {
        return {
          success: false,
          message: "Asana is not connected yet. Please connect your Asana account in settings to view your projects.",
          visualData: []
        };
      }

      const projects = await asanaService.getUserProjects(userId);

      if (projects.length === 0) {
        return {
          success: true,
          message: "No projects found in your Asana workspace.",
          visualData: []
        };
      }

      const projectRows = projects.map(p => [
        p.name.slice(0, 40) + (p.name.length > 40 ? '...' : ''),
        p.notes?.slice(0, 50) || 'No description'
      ]);

      return {
        success: true,
        message: `You have ${projects.length} project${projects.length !== 1 ? 's' : ''} in Asana.`,
        visualData: [
          {
            type: 'chart',
            content: {
              type: 'metrics',
              title: 'Asana Projects',
              data: [
                { label: 'Total Projects', value: projects.length },
              ]
            }
          },
          {
            type: 'table',
            content: {
              headers: ['Project Name', 'Description'],
              rows: projectRows
            }
          }
        ],
      };
    } catch (error) {
      console.error('[ARIA Get Asana Projects Error]:', error);
      return {
        success: false,
        message: "I couldn't fetch your Asana projects right now. Please make sure Asana is connected and try again.",
        visualData: []
      };
    }
  }

  // GET PERFORMANCE ANALYTICS - completion rates, velocity, trends
  private async executePerformanceAnalytics(context: AriaContext, slots: Record<string, any>) {
    const isManager = ['Admin', 'Manager', 'Coordinator', 'Branch Manager', 'Organization Owner'].includes(context.userRole);
    
    const teamMemberIds = await db.select({ id: users.id })
      .from(users)
      .where(eq(users.organizationId, context.organizationId));
    const teamIds = teamMemberIds.map(u => u.id);

    // Get all tasks for calculation
    const allTasks = await db.select({
      id: tasks.id,
      status: tasks.status,
      createdAt: tasks.createdAt,
      completedAt: tasks.completedAt,
      priority: tasks.priority,
    })
    .from(tasks)
    .where(isManager ? inArray(tasks.assigneeId, teamIds) : eq(tasks.assigneeId, context.userId));

    const total = allTasks.length;
    const completed = allTasks.filter(t => t.status === 'Completed').length;
    const inProgress = allTasks.filter(t => t.status === 'In Progress').length;
    const pending = allTasks.filter(t => t.status === 'Pending').length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    // Calculate weekly completions (last 4 weeks)
    const now = new Date();
    const weeklyData = [];
    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date(now.getTime() - (i + 1) * 7 * 24 * 60 * 60 * 1000);
      const weekEnd = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      const weekCompleted = allTasks.filter(t => {
        if (!t.completedAt) return false;
        const completedDate = new Date(t.completedAt);
        return completedDate >= weekStart && completedDate < weekEnd;
      }).length;
      weeklyData.push({ name: `Week ${4 - i}`, value: weekCompleted });
    }

    return {
      success: true,
      message: `Performance overview: ${completionRate}% completion rate (${completed}/${total} tasks). Currently ${inProgress} in progress, ${pending} pending.`,
      visualData: [
        {
          type: 'chart',
          content: {
            type: 'metrics',
            title: 'Performance Metrics',
            data: [
              { label: 'Completion Rate', value: `${completionRate}%` },
              { label: 'Completed', value: completed },
              { label: 'In Progress', value: inProgress },
              { label: 'Pending', value: pending },
            ]
          }
        },
        {
          type: 'chart',
          content: {
            type: 'line',
            title: 'Weekly Completions (Last 4 Weeks)',
            xKey: 'name',
            yKey: 'value',
            data: weeklyData
          }
        }
      ],
    };
  }

  // CONVERSATIONAL ANSWER - for greetings and general questions
  private async executeConversationalAnswer(context: AriaContext, slots: Record<string, any>, message: string) {
    const lowerMessage = message.toLowerCase();
    
    // Get user info
    const [user] = await db.select({ name: users.name, role: users.role })
      .from(users)
      .where(eq(users.id, context.userId))
      .limit(1);
    
    const userName = user?.name?.split(' ')[0] || 'there';
    
    // Greetings
    if (/^(hi|hello|hey|good morning|good afternoon|good evening)/.test(lowerMessage)) {
      return {
        success: true,
        message: `Hey ${userName}! How can I help you today? I can help with tasks, meetings, leads, team performance, or pretty much anything work-related.`,
      };
    }
    
    // Thanks
    if (/thank|thanks|thx/.test(lowerMessage)) {
      return {
        success: true,
        message: `You're welcome! Let me know if there's anything else you need.`,
      };
    }
    
    // What can you do
    if (/what can you (do|help)|how can you help|what are you/.test(lowerMessage)) {
      return {
        success: true,
        message: `I'm Amani, your virtual manager. I can:\n\n• **Tasks** - Create, update, reassign, or find tasks\n• **Meetings** - Schedule, reschedule, or check your calendar\n• **Leads** - Search or manage your sales pipeline\n• **Performance** - Check how you or the team is doing\n• **Research** - Look up information for you\n\nJust tell me what you need in plain English!`,
      };
    }
    
    // Default helpful response
    return {
      success: true,
      message: `I'm here to help! You can ask me about specific tasks, meetings, leads, or team performance. Or just tell me what you need done and I'll take care of it.`,
    };
  }

  // SEARCH TASK - find specific tasks by keyword, title, or ASSIGNEE NAME
  private async executeSearchTask(context: AriaContext, slots: Record<string, any>) {
    const keyword = slots.search_keyword || slots.keyword || slots.name || '';
    
    if (!keyword) {
      return {
        success: false,
        message: `What task are you looking for? Give me a name, client, or keyword to search.`,
      };
    }
    
    // Get org users for filtering
    const orgUsers = await db.select({ id: users.id, name: users.name }).from(users)
      .where(eq(users.organizationId, context.organizationId));
    const userIds = orgUsers.map(u => u.id);
    const userMap = new Map(orgUsers.map(u => [u.id, u.name]));
    const reverseUserMap = new Map(orgUsers.map(u => [u.name.toLowerCase(), u.id]));
    
    // Check if keyword matches an assignee name (search by person)
    const searchLower = keyword.toLowerCase();
    const matchedUser = orgUsers.find(u => 
      u.name.toLowerCase().includes(searchLower) || 
      u.name.toLowerCase().split(' ').some(part => part.includes(searchLower))
    );
    
    // If keyword matches a person's name, get THEIR tasks
    if (matchedUser) {
      const userTasks = await db.select({
        id: tasks.id,
        title: tasks.title,
        description: tasks.description,
        status: tasks.status,
        priority: tasks.priority,
        dueDate: tasks.dueDate,
        assigneeId: tasks.assigneeId,
      })
      .from(tasks)
      .where(eq(tasks.assigneeId, matchedUser.id))
      .orderBy(desc(tasks.createdAt))
      .limit(20);
      
      if (userTasks.length === 0) {
        return {
          success: true,
          message: `${matchedUser.name} doesn't have any tasks assigned right now.`,
        };
      }
      
      // Group by status
      const pendingTasks = userTasks.filter(t => ['Pending', 'Todo', 'In Progress'].includes(t.status));
      const completedTasks = userTasks.filter(t => t.status === 'Completed' || t.status === 'Done');
      
      const taskRows = userTasks.slice(0, 10).map(t => [
        t.title.length > 35 ? t.title.slice(0, 35) + '...' : t.title,
        t.status,
        t.priority,
        t.dueDate ? new Date(t.dueDate).toLocaleDateString() : 'No due date'
      ]);
      
      return {
        success: true,
        message: `Here are ${matchedUser.name}'s tasks: ${pendingTasks.length} active, ${completedTasks.length} completed.`,
        visualData: [
          {
            type: 'table',
            content: {
              title: `${matchedUser.name}'s Tasks`,
              headers: ['Task', 'Status', 'Priority', 'Due Date'],
              rows: taskRows
            }
          }
        ],
      };
    }
    
    // Otherwise, search tasks by title or description
    const allTasks = await db.select({
      id: tasks.id,
      title: tasks.title,
      description: tasks.description,
      status: tasks.status,
      priority: tasks.priority,
      dueDate: tasks.dueDate,
      assigneeId: tasks.assigneeId,
      assignerId: tasks.assignerId,
    })
    .from(tasks)
    .where(inArray(tasks.assignerId, userIds))
    .orderBy(desc(tasks.createdAt))
    .limit(100);
    
    const matchingTasks = allTasks.filter(t => 
      t.title.toLowerCase().includes(searchLower) ||
      (t.description && t.description.toLowerCase().includes(searchLower))
    );
    
    if (matchingTasks.length === 0) {
      return {
        success: true,
        message: `I couldn't find any tasks matching "${keyword}". Try a different search term or check if the task exists.`,
      };
    }
    
    // For single task, give a conversational answer
    if (matchingTasks.length === 1) {
      const t = matchingTasks[0];
      const assignee = t.assigneeId ? userMap.get(t.assigneeId) || 'someone' : 'no one yet';
      const dueInfo = t.dueDate ? `due ${new Date(t.dueDate).toLocaleDateString()}` : 'no due date set';
      
      return {
        success: true,
        message: `Yes, I found it! **"${t.title}"** - it's currently ${t.status.toLowerCase()} with ${t.priority} priority, assigned to ${assignee}, ${dueInfo}.${t.description ? `\n\nDescription: ${t.description}` : ''}`,
      };
    }
    
    // For multiple tasks, give summary + table
    const taskList = matchingTasks.slice(0, 5).map(t => ({
      title: t.title,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate ? new Date(t.dueDate).toLocaleDateString() : 'No due date',
      assignee: t.assigneeId ? userMap.get(t.assigneeId) || 'Unknown' : 'Unassigned',
    }));
    
    return {
      success: true,
      message: `I found ${matchingTasks.length} tasks matching "${keyword}". Here they are:`,
      visualData: [
        {
          type: 'table',
          content: {
            title: `Tasks matching "${keyword}"`,
            columns: ['Title', 'Status', 'Priority', 'Due Date', 'Assigned To'],
            rows: taskList.map(t => [t.title, t.status, t.priority, t.dueDate, t.assignee])
          }
        }
      ],
    };
  }

  // SEARCH LEAD - find specific leads by keyword
  private async executeSearchLead(context: AriaContext, slots: Record<string, any>) {
    const keyword = slots.search_keyword || slots.keyword || slots.name || '';
    
    if (!keyword) {
      return {
        success: false,
        message: `Which lead are you looking for? Give me a name, company, or keyword.`,
      };
    }
    
    // Search leads by name or company
    const allLeads = await db.select()
      .from(clients)
      .where(eq(clients.organizationId, context.organizationId))
      .orderBy(desc(clients.createdAt))
      .limit(100);
    
    const searchLower = keyword.toLowerCase();
    const matchingLeads = allLeads.filter(l => 
      l.name.toLowerCase().includes(searchLower) ||
      l.company.toLowerCase().includes(searchLower) ||
      (l.dealDescription && l.dealDescription.toLowerCase().includes(searchLower))
    );
    
    if (matchingLeads.length === 0) {
      return {
        success: true,
        message: `I couldn't find any leads matching "${keyword}". Try a different search term.`,
      };
    }
    
    if (matchingLeads.length === 1) {
      const l = matchingLeads[0];
      const value = l.value ? `$${parseFloat(l.value).toLocaleString()}` : 'no value set';
      
      let workboardInfo = '';
      try {
        const leadWb = await db
          .select()
          .from(workboards)
          .where(and(
            eq(workboards.crmLeadId, l.id),
            eq(workboards.status, 'active')
          ))
          .limit(1);
        
        if (leadWb.length > 0) {
          const wb = leadWb[0];
          const researchData = Array.isArray(wb.researchData) ? wb.researchData : [];
          const plan = Array.isArray(wb.plan) ? wb.plan : [];
          const progressEntries = Array.isArray(wb.progressEntries) ? wb.progressEntries : [];
          const completedSteps = plan.filter((p: any) => p.completed).length;

          if (researchData.length > 0) {
            const researchParts: string[] = [];
            for (const item of researchData.slice(0, 6)) {
              const content = typeof item === 'string' ? item : (item as any)?.content || (item as any)?.text || JSON.stringify(item);
              if (content && content.length > 5) {
                researchParts.push(content.substring(0, 500));
              }
            }
            if (researchParts.length > 0) {
              workboardInfo += `\n\n**Research Findings:**\n${researchParts.join('\n\n')}`;
            }
          }

          if (plan.length > 0) {
            const planItems = plan.map((step: any) => {
              const done = step?.completed ? '✅' : '⬜';
              return `${done} ${(step?.title || step?.text || '').substring(0, 120)}`;
            }).filter(Boolean);
            if (planItems.length > 0) {
              workboardInfo += `\n\n**Action Plan (${completedSteps}/${plan.length} done):**\n${planItems.join('\n')}`;
            }
          }

          if (progressEntries.length > 0) {
            const latestNotes = progressEntries.slice(-3).map((e: any) => e?.note || e?.text || '').filter(Boolean);
            if (latestNotes.length > 0) {
              workboardInfo += `\n\n**Latest Notes:**\n${latestNotes.join('\n')}`;
            }
          }
        }
      } catch (e) {
        console.error('[SearchLead] Error fetching workboard:', e);
      }
      
      return {
        success: true,
        message: `Found it! **${l.name}** from **${l.company}** - ${l.status} lead with ${l.leadTemperature} temperature, valued at ${value}.${l.dealDescription ? `\n\nDeal: ${l.dealDescription}` : ''}${l.email ? `\nEmail: ${l.email}` : ''}${l.phone ? `\nPhone: ${l.phone}` : ''}${workboardInfo}`,
      };
    }
    
    // For multiple leads
    const leadList = matchingLeads.slice(0, 5).map(l => ({
      name: l.name,
      company: l.company,
      status: l.status,
      temperature: l.leadTemperature,
      value: l.value ? `$${parseFloat(l.value).toLocaleString()}` : '-',
    }));
    
    return {
      success: true,
      message: `Found ${matchingLeads.length} leads matching "${keyword}":`,
      visualData: [
        {
          type: 'table',
          content: {
            title: `Leads matching "${keyword}"`,
            columns: ['Name', 'Company', 'Status', 'Temperature', 'Value'],
            rows: leadList.map(l => [l.name, l.company, l.status, l.temperature, l.value])
          }
        }
      ],
    };
  }

  private async executeGetMyTasks(context: AriaContext, slots: Record<string, any>) {
    // Check if user is asking for most recent task specifically
    const wantsRecent = slots.filter === 'recent' || 
      (slots._originalMessage && /most recent|latest|last task|newest/i.test(slots._originalMessage));
    
    const myTasks = await db.select({
      id: tasks.id,
      title: tasks.title,
      status: tasks.status,
      priority: tasks.priority,
      dueDate: tasks.dueDate,
      createdAt: tasks.createdAt,
    })
    .from(tasks)
    .where(eq(tasks.assigneeId, context.userId))
    .orderBy(desc(tasks.createdAt))
    .limit(wantsRecent ? 1 : 20);

    // If user wants just the most recent task
    if (wantsRecent && myTasks.length > 0) {
      const recent = myTasks[0];
      const dueInfo = recent.dueDate ? ` It's due ${new Date(recent.dueDate).toLocaleDateString()}.` : '';
      return {
        success: true,
        message: `Your most recent task is "${recent.title}" (${recent.status}, ${recent.priority} priority).${dueInfo}`,
        visualData: [
          {
            type: 'table',
            content: {
              title: 'Most Recent Task',
              columns: ['Title', 'Status', 'Priority', 'Due Date'],
              rows: [[recent.title, recent.status, recent.priority, recent.dueDate ? new Date(recent.dueDate).toLocaleDateString() : '-']]
            }
          }
        ],
      };
    }

    const pending = myTasks.filter(t => t.status === 'Pending').length;
    const inProgress = myTasks.filter(t => t.status === 'In Progress').length;
    const completed = myTasks.filter(t => t.status === 'Completed').length;
    const overdue = myTasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'Completed').length;

    // Build table rows with actual task data
    const taskRows = myTasks.map(t => [
      t.title.slice(0, 35) + (t.title.length > 35 ? '...' : ''),
      t.status,
      t.priority || 'Normal',
      t.dueDate ? new Date(t.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '-'
    ]);

    return {
      success: true,
      message: `You have ${myTasks.length} tasks: ${pending} pending, ${inProgress} in progress, ${completed} completed.${overdue > 0 ? ` ${overdue} overdue.` : ''}`,
      visualData: [
        {
          type: 'chart',
          content: {
            type: 'metrics',
            title: 'Your Tasks',
            data: [
              { label: 'Total', value: myTasks.length },
              { label: 'Pending', value: pending },
              { label: 'In Progress', value: inProgress },
              { label: 'Overdue', value: overdue },
            ]
          }
        },
        {
          type: 'table',
          content: {
            title: 'Your Tasks',
            headers: ['Task', 'Status', 'Priority', 'Due Date'],
            rows: taskRows.length > 0 ? taskRows : [['No tasks found', '', '', '']]
          }
        }
      ],
    };
  }

  // GET MY PERFORMANCE - employee's own performance
  private async executeGetMyPerformance(context: AriaContext, slots: Record<string, any>) {
    const [user] = await db.select({
      name: users.name,
    })
    .from(users)
    .where(eq(users.id, context.userId));

    const myTasks = await db.select({
      id: tasks.id,
      status: tasks.status,
      rating: tasks.rating,
      completedAt: tasks.completedAt,
      updatedAt: tasks.updatedAt,
    })
    .from(tasks)
    .where(eq(tasks.assigneeId, context.userId));

    // Calculate current month boundaries
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    const monthName = now.toLocaleString('default', { month: 'long' });

    // Filter tasks completed THIS MONTH (using completedAt or updatedAt for completed tasks)
    const completedThisMonth = myTasks.filter(t => {
      if (t.status !== 'Completed') return false;
      const completionDate = t.completedAt || t.updatedAt;
      if (!completionDate) return false;
      const date = new Date(completionDate);
      return date >= startOfMonth && date <= endOfMonth;
    });

    // All-time stats
    const total = myTasks.length;
    const completedAllTime = myTasks.filter(t => t.status === 'Completed').length;
    const completionRate = total > 0 ? Math.round((completedAllTime / total) * 100) : 0;
    const avgRating = myTasks.filter(t => t.rating).reduce((sum, t) => sum + (t.rating || 0), 0) / (myTasks.filter(t => t.rating).length || 1);

    // This month stats
    const completedThisMonthCount = completedThisMonth.length;
    const activeThisMonth = myTasks.filter(t => t.status === 'In Progress' || t.status === 'Pending').length;
    const overdueCount = myTasks.filter(t => {
      if (t.status === 'Completed') return false;
      return false; // Would need dueDate field
    }).length;

    return {
      success: true,
      message: `This ${monthName}, you've completed ${completedThisMonthCount} tasks. Overall: ${completedAllTime} tasks completed total, ${completionRate}% completion rate, average rating ${avgRating.toFixed(1)}/5. You currently have ${activeThisMonth} active tasks.`,
      visualData: [
        {
          type: 'chart',
          content: {
            type: 'metrics',
            title: `Your Performance - ${monthName}`,
            data: [
              { label: `Completed in ${monthName}`, value: completedThisMonthCount },
              { label: 'Total Completed', value: completedAllTime },
              { label: 'Completion Rate', value: `${completionRate}%` },
              { label: 'Avg Rating', value: avgRating.toFixed(1) },
            ]
          }
        }
      ],
    };
  }

  // GET EMPLOYEE PERFORMANCE - specific employee's performance with visual charts
  private async executeGetEmployeePerformance(context: AriaContext, slots: Record<string, any>) {
    const employeeName = slots.employee_name || slots.employeeName || slots.name || slots.employee || '';
    const employeeId = slots.employee_id || slots.employeeId || '';
    
    // Find the employee by name or ID (fuzzy match)
    const teamMembers = await db.select({
      id: users.id,
      name: users.name,
      role: users.role,
      email: users.email,
    })
    .from(users)
    .where(eq(users.organizationId, context.organizationId));

    // Find matching employee - first by ID, then by name
    let employee = null;
    if (employeeId) {
      employee = teamMembers.find(m => m.id === employeeId);
    }
    if (!employee && employeeName) {
      const searchName = employeeName.toLowerCase();
      employee = teamMembers.find(m => 
        m.name.toLowerCase().includes(searchName) || 
        searchName.includes(m.name.toLowerCase().split(' ')[0])
      );
    }

    if (!employee) {
      return {
        success: true,
        message: `I couldn't find an employee named "${employeeName}" in your organization. Available team members: ${teamMembers.slice(0, 5).map(m => m.name).join(', ')}${teamMembers.length > 5 ? '...' : ''}`,
        visualData: [],
      };
    }

    // Get employee's tasks
    const employeeTasks = await db.select({
      id: tasks.id,
      title: tasks.title,
      status: tasks.status,
      priority: tasks.priority,
      dueDate: tasks.dueDate,
      rating: tasks.rating,
      createdAt: tasks.createdAt,
      completedAt: tasks.completedAt,
    })
    .from(tasks)
    .where(eq(tasks.assigneeId, employee.id));

    const total = employeeTasks.length;
    const completed = employeeTasks.filter(t => t.status === 'Completed').length;
    const pending = employeeTasks.filter(t => t.status === 'Pending').length;
    const inProgress = employeeTasks.filter(t => t.status === 'In Progress').length;
    const overdue = employeeTasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'Completed').length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    
    // Calculate average rating
    const ratedTasks = employeeTasks.filter(t => t.rating && t.rating > 0);
    const avgRating = ratedTasks.length > 0 
      ? (ratedTasks.reduce((sum, t) => sum + (t.rating || 0), 0) / ratedTasks.length).toFixed(1)
      : 'N/A';

    // Priority breakdown
    const critical = employeeTasks.filter(t => t.priority === 'Critical').length;
    const high = employeeTasks.filter(t => t.priority === 'High').length;
    const medium = employeeTasks.filter(t => t.priority === 'Medium').length;
    const low = employeeTasks.filter(t => !t.priority || t.priority === 'Low' || t.priority === 'Normal').length;

    // Weekly completion trend (last 4 weeks)
    const now = new Date();
    const weeklyData = [];
    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date(now.getTime() - (i + 1) * 7 * 24 * 60 * 60 * 1000);
      const weekEnd = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      const weekCompleted = employeeTasks.filter(t => {
        if (!t.completedAt) return false;
        const completedDate = new Date(t.completedAt);
        return completedDate >= weekStart && completedDate < weekEnd;
      }).length;
      weeklyData.push({ name: `Week ${4 - i}`, value: weekCompleted });
    }

    // Build table with employee's recent tasks
    const taskRows = employeeTasks.slice(0, 10).map(t => [
      t.title.slice(0, 30) + (t.title.length > 30 ? '...' : ''),
      t.status || 'Unknown',
      t.priority || 'Normal',
      t.dueDate ? new Date(t.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'No due date'
    ]);

    return {
      success: true,
      message: `${employee.name}'s Performance: ${completionRate}% completion rate, ${completed} tasks completed, ${overdue} overdue.`,
      visualData: [
        {
          type: 'chart',
          content: {
            type: 'metrics',
            title: `${employee.name}'s Performance`,
            data: [
              { label: 'Completion Rate', value: `${completionRate}%` },
              { label: 'Completed', value: completed },
              { label: 'In Progress', value: inProgress },
              { label: 'Overdue', value: overdue },
            ]
          }
        },
        {
          type: 'chart',
          content: {
            type: 'pie',
            title: 'Task Status',
            xKey: 'name',
            yKey: 'value',
            data: [
              { name: 'Completed', value: completed },
              { name: 'In Progress', value: inProgress },
              { name: 'Pending', value: pending },
            ].filter(d => d.value > 0)
          }
        },
        {
          type: 'table',
          content: {
            headers: ['Task', 'Status', 'Priority', 'Due Date'],
            rows: taskRows.length > 0 ? taskRows : [['No tasks found', '', '', '']]
          }
        }
      ],
    };
  }

  // GET MY PRIORITIES - employee's upcoming priorities
  private async executeGetMyPriorities(context: AriaContext, slots: Record<string, any>) {
    const now = new Date();
    const oneWeekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const upcomingTasks = await db.select({
      id: tasks.id,
      title: tasks.title,
      priority: tasks.priority,
      dueDate: tasks.dueDate,
      status: tasks.status,
    })
    .from(tasks)
    .where(and(
      eq(tasks.assigneeId, context.userId),
      not(eq(tasks.status, 'Completed')),
      lte(tasks.dueDate, oneWeekFromNow)
    ))
    .orderBy(tasks.dueDate)
    .limit(10);

    const critical = upcomingTasks.filter(t => t.priority === 'Critical' || t.priority === 'High').length;
    const dueSoon = upcomingTasks.filter(t => {
      if (!t.dueDate) return false;
      const due = new Date(t.dueDate);
      return due <= new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
    }).length;

    return {
      success: true,
      message: `This week's priorities: ${upcomingTasks.length} tasks due, ${critical} high priority, ${dueSoon} due within 2 days.`,
      visualData: [
        {
          type: 'chart',
          content: {
            type: 'metrics',
            title: 'This Week\'s Priorities',
            data: [
              { label: 'Due This Week', value: upcomingTasks.length },
              { label: 'High Priority', value: critical },
              { label: 'Due in 2 Days', value: dueSoon },
              { label: 'In Progress', value: upcomingTasks.filter(t => t.status === 'In Progress').length },
            ]
          }
        }
      ],
    };
  }

  // ============ END DATA LOOKUP HANDLERS ============

  private async executeAddUser(context: AriaContext, slots: Record<string, any>) {
    const crypto = require('crypto');
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&*';
    const randomBytes = crypto.randomBytes(12);
    let tempPassword = '';
    for (let i = 0; i < 12; i++) {
      tempPassword += chars.charAt(randomBytes[i] % chars.length);
    }
    const bcrypt = require('bcrypt');
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const [org] = await db.select({ name: organizations.name })
      .from(organizations)
      .where(eq(organizations.id, context.organizationId));

    const [requester] = await db.select({ name: users.name })
      .from(users)
      .where(eq(users.id, context.userId));

    const [newUser] = await db.insert(users).values({
      name: slots.name,
      email: slots.email,
      passwordHash,
      role: slots.role || 'Employee',
      organizationId: context.organizationId,
      branchId: slots.branchId || context.branchId,
      departmentId: slots.departmentId || context.departmentId,
      isActive: true,
    }).returning();

    const emailSent = await sendTeamMemberWelcomeEmail(
      slots.email,
      slots.name,
      org?.name || 'Your Organization',
      requester?.name || 'Your Manager',
      tempPassword
    );

    await this.logAction(context, 'user_created', 'users', `Added user: ${slots.name}`, {
      inputData: { name: slots.name, role: slots.role, email: slots.email },
      outputData: { userId: newUser.id, emailSent },
      relatedEntityType: 'user',
      relatedEntityId: newUser.id,
    });

    return {
      success: true,
      message: `${slots.name} has been added to the team as ${slots.role || 'Employee'}. ${emailSent ? `I've sent their login credentials to ${slots.email}.` : `Please share their login credentials manually - Email: ${slots.email}, Password: ${tempPassword}`}`,
      entityCreated: { type: 'user', id: newUser.id, name: slots.name },
    };
  }

  private async executeCreateLead(context: AriaContext, slots: Record<string, any>) {
    // Extract name from message if not explicitly provided
    const leadName = slots.name || slots.company || this.extractNameFromMessage(slots._originalMessage || '');
    
    if (!leadName) {
      return {
        success: false,
        message: `What's the name of the lead or company you want to add? Please provide a name.`,
      };
    }
    
    const [newClient] = await db.insert(clients).values({
      name: leadName,
      email: slots.email || '',
      phone: slots.phone || '',
      company: slots.company || leadName,
      status: slots.status || 'prospect',
      value: slots.value ? String(slots.value) : '0',
      organizationId: context.organizationId,
      assignedUserId: context.userId,
      createdByUserId: context.userId,
    }).returning();

    await this.logAction(context, 'lead_created', 'crm', `Created lead: ${leadName}`, {
      inputData: slots,
      outputData: { clientId: newClient.id },
      relatedEntityType: 'lead',
      relatedEntityId: newClient.id,
    });

    return {
      success: true,
      message: `New lead created: ${leadName}. I've added them to your CRM${slots.value ? ` with a potential value of $${slots.value}` : ''}.`,
      entityCreated: { type: 'lead', id: newClient.id, name: leadName },
    };
  }
  
  // Helper to extract a name from a message
  private extractNameFromMessage(message: string): string | null {
    // Try to find patterns like "for [Name]" or "named [Name]" or "called [Name]"
    const patterns = [
      /(?:for|named|called|add)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/,
      /lead\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i,
      /client\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i,
    ];
    
    for (const pattern of patterns) {
      const match = message.match(pattern);
      if (match && match[1]) {
        return match[1];
      }
    }
    return null;
  }

  private async executeSendMessage(context: AriaContext, slots: Record<string, any>) {
    let recipientId = slots.recipient;
    
    // Normalize message content - OpenAI might use 'content' or 'message'
    const messageContent = slots.message || slots.content;
    
    if (!messageContent) {
      return { success: false, message: "I need a message to send. What would you like to say?" };
    }
    
    if (typeof recipientId === 'string' && !recipientId.includes('-')) {
      const [recipient] = await db.select({ id: users.id })
        .from(users)
        .where(and(
          eq(users.organizationId, context.organizationId),
          sql`LOWER(${users.name}) LIKE LOWER(${'%' + recipientId + '%'})`
        ))
        .limit(1);
      recipientId = recipient?.id;
    }

    if (!recipientId) {
      return { success: false, message: "I couldn't find that person. Could you give me their name?" };
    }

    const [newMessage] = await db.insert(messages).values({
      senderId: context.userId,
      receiverId: recipientId,
      content: messageContent,
      messageType: 'text',
    }).returning();

    const [recipient] = await db.select({ name: users.name }).from(users).where(eq(users.id, recipientId)).limit(1);

    await this.logAction(context, 'message_sent', 'tasks', `Sent message to ${recipient?.name}`, {
      outputData: { messageId: newMessage.id },
      targetUserId: recipientId,
    });

    return {
      success: true,
      message: `Message sent to ${recipient?.name || 'them'}!`,
      entityCreated: { type: 'message', id: newMessage.id },
    };
  }

  /**
   * ARIA Broadcast Message - Send targeted announcements to multiple team members
   * ARIA reasons about who should receive the message and delivers it via in-app messaging
   */
  private async executeBroadcastMessage(context: AriaContext, slots: Record<string, any>) {
    // Normalize slots - OpenAI might use 'content' instead of 'message'
    const messageContent = slots.message || slots.content;
    const target = slots.target || 'everyone';
    const priority = slots.priority || 'normal';
    const reasoning = slots.reasoning || '';
    const specificNames = slots.specific_names || slots.specificNames || [];

    if (!messageContent) {
      return { success: false, message: "What message would you like me to broadcast to the team?" };
    }

    // Check if user has authority to broadcast (managers, coordinators, admins, organization owners)
    const authorizedRoles = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator', 'Super Admin'];
    if (!authorizedRoles.includes(context.userRole)) {
      return { 
        success: false, 
        message: "Only managers and above can broadcast messages to the team. Would you like me to send a message to your manager instead?" 
      };
    }

    try {
      // Get the sender's info
      const [sender] = await db.select({ 
        name: users.name, 
        branchId: users.branchId,
        departmentId: users.departmentId 
      })
        .from(users)
        .where(eq(users.id, context.userId))
        .limit(1);

      // Build the recipient query based on target
      let recipientQuery = db.select({ 
        id: users.id, 
        name: users.name,
        role: users.role,
        branchId: users.branchId,
        departmentId: users.departmentId
      })
        .from(users)
        .where(and(
          eq(users.organizationId, context.organizationId),
          eq(users.isActive, true),
          ne(users.id, context.userId) // Don't message yourself
        ));

      let recipients: Array<{ id: string; name: string; role: string; branchId: string | null; departmentId: string | null }> = [];
      let targetDescription = '';

      switch (target) {
        case 'everyone':
          recipients = await recipientQuery;
          targetDescription = 'everyone in the organization';
          break;

        case 'managers':
          recipients = await db.select({ 
            id: users.id, 
            name: users.name,
            role: users.role,
            branchId: users.branchId,
            departmentId: users.departmentId
          })
            .from(users)
            .where(and(
              eq(users.organizationId, context.organizationId),
              eq(users.isActive, true),
              ne(users.id, context.userId),
              sql`${users.role} IN ('Admin', 'Organization Owner', 'Branch Manager', 'Coordinator')`
            ));
          targetDescription = 'all managers and coordinators';
          break;

        case 'employees':
          recipients = await db.select({ 
            id: users.id, 
            name: users.name,
            role: users.role,
            branchId: users.branchId,
            departmentId: users.departmentId
          })
            .from(users)
            .where(and(
              eq(users.organizationId, context.organizationId),
              eq(users.isActive, true),
              ne(users.id, context.userId),
              eq(users.role, 'Employee')
            ));
          targetDescription = 'all employees';
          break;

        case 'branch':
          if (slots.branch_name) {
            // Find the branch by name
            const [branch] = await db.select({ id: branches.id, name: branches.name })
              .from(branches)
              .where(and(
                eq(branches.organizationId, context.organizationId),
                sql`LOWER(${branches.name}) LIKE LOWER(${'%' + slots.branch_name + '%'})`
              ))
              .limit(1);
            
            if (branch) {
              recipients = await db.select({ 
                id: users.id, 
                name: users.name,
                role: users.role,
                branchId: users.branchId,
                departmentId: users.departmentId
              })
                .from(users)
                .where(and(
                  eq(users.organizationId, context.organizationId),
                  eq(users.isActive, true),
                  ne(users.id, context.userId),
                  eq(users.branchId, branch.id)
                ));
              targetDescription = `everyone in ${branch.name} branch`;
            }
          } else if (sender?.branchId) {
            // Default to sender's branch
            recipients = await db.select({ 
              id: users.id, 
              name: users.name,
              role: users.role,
              branchId: users.branchId,
              departmentId: users.departmentId
            })
              .from(users)
              .where(and(
                eq(users.organizationId, context.organizationId),
                eq(users.isActive, true),
                ne(users.id, context.userId),
                eq(users.branchId, sender.branchId)
              ));
            targetDescription = 'everyone in your branch';
          }
          break;

        case 'department':
          if (slots.department_name) {
            // Find the department by name
            const [dept] = await db.select({ id: departments.id, name: departments.name })
              .from(departments)
              .where(and(
                eq(departments.organizationId, context.organizationId),
                sql`LOWER(${departments.name}) LIKE LOWER(${'%' + slots.department_name + '%'})`
              ))
              .limit(1);
            
            if (dept) {
              recipients = await db.select({ 
                id: users.id, 
                name: users.name,
                role: users.role,
                branchId: users.branchId,
                departmentId: users.departmentId
              })
                .from(users)
                .where(and(
                  eq(users.organizationId, context.organizationId),
                  eq(users.isActive, true),
                  ne(users.id, context.userId),
                  eq(users.departmentId, dept.id)
                ));
              targetDescription = `everyone in ${dept.name} department`;
            }
          } else if (sender?.departmentId) {
            // Default to sender's department
            recipients = await db.select({ 
              id: users.id, 
              name: users.name,
              role: users.role,
              branchId: users.branchId,
              departmentId: users.departmentId
            })
              .from(users)
              .where(and(
                eq(users.organizationId, context.organizationId),
                eq(users.isActive, true),
                ne(users.id, context.userId),
                eq(users.departmentId, sender.departmentId)
              ));
            targetDescription = 'everyone in your department';
          }
          break;

        case 'specific_people':
          if (specificNames && Array.isArray(specificNames) && specificNames.length > 0) {
            for (const name of specificNames) {
              const [person] = await db.select({ 
                id: users.id, 
                name: users.name,
                role: users.role,
                branchId: users.branchId,
                departmentId: users.departmentId
              })
                .from(users)
                .where(and(
                  eq(users.organizationId, context.organizationId),
                  eq(users.isActive, true),
                  sql`LOWER(${users.name}) LIKE LOWER(${'%' + name + '%'})`
                ))
                .limit(1);
              if (person) recipients.push(person);
            }
            targetDescription = recipients.map(r => r.name).join(', ');
          }
          break;
      }

      if (recipients.length === 0) {
        return { 
          success: false, 
          message: `I couldn't find anyone matching your target audience "${target}". Would you like to try a different group?` 
        };
      }

      // Format the broadcast message with priority indicator
      let formattedMessage = messageContent;
      if (priority === 'urgent') {
        formattedMessage = `🚨 URGENT: ${messageContent}`;
      } else if (priority === 'important') {
        formattedMessage = `⚠️ IMPORTANT: ${messageContent}`;
      }

      // Clean announcement format without raw tags
      const broadcastMessage = formattedMessage;

      // Send message to each recipient
      let successCount = 0;
      const messageIds: string[] = [];

      for (const recipient of recipients) {
        try {
          const [newMessage] = await db.insert(messages).values({
            senderId: context.userId,
            receiverId: recipient.id,
            content: broadcastMessage,
            messageType: 'broadcast',
          }).returning();
          
          messageIds.push(newMessage.id);
          successCount++;
        } catch (e) {
          console.error(`Failed to send broadcast to ${recipient.name}:`, e);
        }
      }

      // Log the broadcast action
      await this.logAction(context, 'broadcast_sent', 'communication', 
        `Broadcast message to ${successCount} recipients (${targetDescription})`, {
        inputData: { message: messageContent, target, priority },
        outputData: { recipientCount: successCount, messageIds },
        ariaReasoning: reasoning || `Broadcast sent to ${targetDescription}`,
      });

      // Emit announcement notification for each recipient (for Telegram delivery)
      for (const recipient of recipients) {
        notificationEvents.emit(NOTIFICATION_EVENTS.ANNOUNCEMENT, {
          organizationId: context.organizationId,
          recipientId: recipient.id,
          senderName: sender?.name || context.currentUser?.name || 'Manager',
          message: broadcastMessage,
          priority,
          targetDescription,
        });
      }

      const recipientNames = recipients.slice(0, 5).map(r => r.name).join(', ');
      const moreText = recipients.length > 5 ? ` and ${recipients.length - 5} more` : '';

      return {
        success: true,
        message: `Done! I've sent your ${priority !== 'normal' ? priority.toUpperCase() + ' ' : ''}message to ${successCount} people (${targetDescription}): ${recipientNames}${moreText}.${reasoning ? `\n\n💡 ${reasoning}` : ''}`,
      };

    } catch (error) {
      console.error('[ARIA Broadcast Error]:', error);
      return { 
        success: false, 
        message: "I ran into an issue sending the broadcast. Please try again." 
      };
    }
  }

  private async executeCreateSurvey(context: AriaContext, slots: Record<string, any>) {
    const surveyPrompt = `Create a professional survey for this purpose: ${slots.purpose}
    
Generate 5-7 relevant questions in JSON format:
{
  "questions": [
    { "id": "q1", "question": "...", "type": "rating|text|multiple_choice", "options": ["..."] if multiple_choice, "required": true/false }
  ]
}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: surveyPrompt }],
      response_format: { type: "json_object" },
    });

    const surveyData = JSON.parse(response.choices[0].message.content || '{"questions":[]}');

    const [newSurvey] = await db.insert(ariaSurveys).values({
      organizationId: context.organizationId,
      createdBy: context.userId,
      title: slots.title,
      description: slots.purpose,
      purpose: slots.purpose,
      surveyType: 'custom',
      questions: surveyData.questions,
      targetAudience: slots.audience || 'all',
      status: 'active',
    }).returning();

    const teamMembers = await db.select({ id: users.id, name: users.name, email: users.email })
      .from(users)
      .where(and(
        eq(users.organizationId, context.organizationId),
        eq(users.isActive, true)
      ));

    const [org] = await db.select({ name: organizations.name })
      .from(organizations)
      .where(eq(organizations.id, context.organizationId));

    let emailsSent = 0;
    for (const member of teamMembers) {
      try {
        await this.sendSurveyInviteEmail(
          member.email,
          member.name,
          slots.title,
          slots.purpose,
          org?.name || 'Your Organization',
          newSurvey.id
        );
        emailsSent++;
      } catch (e) {
        console.error(`Failed to send survey email to ${member.email}:`, e);
      }
    }

    await this.logAction(context, 'survey_created', 'surveys', `Created survey: ${slots.title}`, {
      inputData: slots,
      outputData: { surveyId: newSurvey.id, questionCount: surveyData.questions.length, emailsSent },
      relatedEntityType: 'survey',
      relatedEntityId: newSurvey.id,
    });

    return {
      success: true,
      message: `Survey "${slots.title}" is live! I created ${surveyData.questions.length} questions and sent invitations to ${emailsSent} team members. Responses will be collected automatically.`,
      entityCreated: { type: 'survey', id: newSurvey.id, name: slots.title },
    };
  }

  private async sendSurveyInviteEmail(
    email: string,
    name: string,
    surveyTitle: string,
    purpose: string,
    orgName: string,
    surveyId: string
  ): Promise<boolean> {
    const surveyUrl = `https://app.teamitsuite.com/surveys/${surveyId}`;
    
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
          <h1 style="margin: 0; font-size: 24px;">📋 Your Feedback Matters!</h1>
          <p style="margin: 10px 0 0; font-size: 14px; opacity: 0.9;">${orgName}</p>
        </div>
        
        <div style="background: #f8fafc; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
          <p style="font-size: 16px; color: #1e293b; margin: 0 0 20px;">Hello <strong>${name}</strong>,</p>
          
          <p style="font-size: 16px; color: #475569; line-height: 1.6; margin: 0 0 25px;">
            You've been invited to share your feedback in a quick survey:
          </p>
          
          <div style="background: white; border-radius: 8px; padding: 25px; border-left: 4px solid #7c3aed; box-shadow: 0 2px 4px rgba(0,0,0,0.1); margin: 25px 0;">
            <h3 style="color: #1e293b; margin: 0 0 10px; font-size: 18px;">${surveyTitle}</h3>
            <p style="color: #64748b; line-height: 1.6; margin: 0; font-size: 14px;">${purpose}</p>
          </div>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${surveyUrl}" style="display: inline-block; background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%); color: white; padding: 14px 35px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px;">
              Take Survey
            </a>
          </div>
          
          <p style="color: #64748b; font-size: 14px; margin: 25px 0 0; text-align: center;">
            Your response helps us improve. Thank you for your time!
          </p>
        </div>
      </div>
    `;

    return sendEmail({
      to: email,
      from: `${orgName} <noreply@${process.env.MAILGUN_DOMAIN || 'teamitsuite.com'}>`,
      subject: `📋 ${surveyTitle} - Your Feedback is Requested`,
      html,
      text: `Hello ${name}, You've been invited to complete a survey: "${surveyTitle}". ${purpose}. Take the survey here: ${surveyUrl}`
    });
  }

  private async executeGenerateReport(context: AriaContext, slots: Record<string, any>) {
    const reportType = slots.report_type || 'performance';
    const scope = slots.scope || 'organization';
    const employeeName = slots.employee_name || slots.employeeName;
    const branchName = slots.branch_name || slots.branchName;
    
    console.log('[ARIA] Generate report - OpenAI extracted:', { reportType, scope, employeeName, branchName });
    
    const crmReportTypes = ['pipeline', 'revenue'];
    if (crmReportTypes.includes(reportType)) {
      console.log(`[ARIA] CRM report type "${reportType}" - using org-level CRM report`);
    } else {
      if (scope === 'individual' && employeeName) {
        return await this.executeEnhancedEmployeeReport(context, { ...slots, employee_name: employeeName });
      }
      
      if (scope === 'team' || scope === 'branch') {
        return await this.executeEnhancedTeamReport(context, { ...slots, report_type: reportType });
      }
    }

    const platformData = await this.getFullPlatformData(context);
    
    // Extract key metrics for visualization
    const tasksTotal = platformData.tasks?.total || 0;
    const tasksCompleted = platformData.tasks?.completed || 0;
    const tasksPending = platformData.tasks?.byStatus?.Pending || 0;
    const tasksInProgress = platformData.tasks?.byStatus?.['In Progress'] || 0;
    const tasksOverdue = platformData.tasks?.overdue || 0;
    const completionRate = platformData.tasks?.completionRate || 0;
    const teamSize = platformData.team?.total || 0;
    const activeMembers = platformData.team?.active || 0;
    const teamMembers = platformData.team?.members || [];
    const totalLeads = platformData.crm?.total || 0;
    const hotLeads = platformData.crm?.hotLeads || 0;
    const warmLeads = platformData.crm?.warmLeads || 0;
    const coldLeads = platformData.crm?.coldLeads || 0;
    const pipelineValue = platformData.crm?.totalPipelineValue || 0;
    const highPriority = platformData.tasks?.byPriority?.High || 0;
    const burnoutRisk = platformData.team?.burnoutRisk || 0;

    await this.logAction(context, 'report_generated', 'reports', `Generated ${reportType} visual report`, {
      inputData: slots,
      outputData: { type: reportType },
    });

    // Generate different reports based on type - all using proper chart types
    switch (reportType) {
      case 'workload':
        // Report Type 2: ENHANCED Team Workload Report with actual wellness data
        const workloadMembers = teamMembers.slice(0, 10).map((m: any) => ({
          name: (m.name || 'Unknown').split(' ')[0],
          pending: Number(m.pendingTasks || 0),
          overdue: Number(m.overdueTasks || 0),
          burnoutRisk: m.burnoutRisk || 0,
          workloadRisk: m.workloadRisk || 0,
          overtimeHours: m.overtimeHours || 0,
        }));
        
        // Task load chart
        const taskLoadData = workloadMembers
          .filter(m => m.pending > 0 || m.overdue > 0)
          .map(m => ({ name: m.name, value: m.pending + m.overdue }));
        
        // Members with overtime
        const overtimeData = workloadMembers
          .filter(m => m.overtimeHours > 0)
          .sort((a, b) => b.overtimeHours - a.overtimeHours)
          .slice(0, 6)
          .map(m => ({ name: m.name, value: Math.round(m.overtimeHours * 10) / 10 }));
        
        // Burnout risk by person
        const burnoutData = workloadMembers
          .filter(m => m.burnoutRisk > 30)
          .sort((a, b) => b.burnoutRisk - a.burnoutRisk)
          .slice(0, 6)
          .map(m => ({ name: m.name, value: m.burnoutRisk }));
        
        const teamOvertime = platformData.team?.totalOvertime || 0;
        const teamHighWorkload = platformData.team?.highWorkload || 0;
        
        return {
          success: true,
          message: `Team Workload Report: ${teamSize} members, ${teamHighWorkload} at high workload, ${burnoutRisk} at burnout risk. Total overtime: ${teamOvertime}h this period.`,
          visualData: [
            {
              type: 'chart',
              content: {
                type: 'metrics',
                title: 'Workload Health Metrics',
                data: [
                  { label: 'Team Size', value: teamSize },
                  { label: 'High Workload', value: teamHighWorkload },
                  { label: 'Burnout Risk', value: burnoutRisk },
                  { label: 'Total Overtime', value: `${teamOvertime}h` },
                ]
              }
            },
            taskLoadData.length > 0 ? {
              type: 'chart',
              content: {
                type: 'bar',
                title: 'Active Tasks per Person',
                xKey: 'name',
                yKey: 'value',
                data: taskLoadData
              }
            } : null,
            overtimeData.length > 0 ? {
              type: 'chart',
              content: {
                type: 'bar',
                title: 'Overtime Hours by Person',
                xKey: 'name',
                yKey: 'value',
                data: overtimeData
              }
            } : null,
            burnoutData.length > 0 ? {
              type: 'chart',
              content: {
                type: 'bar',
                title: 'Burnout Risk Score (0-100)',
                xKey: 'name',
                yKey: 'value',
                data: burnoutData
              }
            } : null,
          ].filter(Boolean),
        };

      case 'pipeline': {
        const staleCount = platformData.crm?.staleLeads || 0;
        const neverContactedCount = platformData.crm?.neverContacted || 0;
        const newLeadsCount = platformData.crm?.newLeads || 0;
        const closedWonCount = platformData.crm?.closedWon || 0;
        const closedLostCount = platformData.crm?.closedLost || 0;
        const openLeadsCount = platformData.crm?.openLeads || 0;
        const wonValueAmt = platformData.crm?.wonValue || 0;
        const openValueAmt = platformData.crm?.openValue || 0;
        const convRate = platformData.crm?.conversionRate || 0;
        const bySource = platformData.crm?.bySource || {};
        const byStatus = platformData.crm?.byStatus || {};

        const temperatureData = [
          { name: 'Hot', value: hotLeads },
          { name: 'Warm', value: warmLeads },
          { name: 'Cold', value: coldLeads },
        ].filter(d => d.value > 0);

        const statusData = Object.entries(byStatus)
          .map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value: value as number }))
          .filter(d => d.value > 0);

        const sourceData = Object.entries(bySource)
          .map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value: value as number }))
          .filter(d => d.value > 0)
          .sort((a, b) => b.value - a.value)
          .slice(0, 6);

        const attentionItems = [];
        if (staleCount > 0) attentionItems.push(`${staleCount} stale leads (no contact 2+ weeks)`);
        if (neverContactedCount > 0) attentionItems.push(`${neverContactedCount} leads never contacted`);
        if (hotLeads > 0) attentionItems.push(`${hotLeads} hot leads ready to convert`);
        const attentionText = attentionItems.length > 0 ? ` Attention: ${attentionItems.join(', ')}.` : '';

        return {
          success: true,
          message: `CRM Pipeline Report: ${totalLeads} total leads | ${openLeadsCount} open | ${closedWonCount} won | ${closedLostCount} lost. Pipeline value: $${pipelineValue.toLocaleString()}. Conversion rate: ${convRate}%.${attentionText}`,
          visualData: [
            {
              type: 'chart',
              content: {
                type: 'metrics',
                title: 'Pipeline Overview',
                data: [
                  { label: 'Total Leads', value: totalLeads },
                  { label: 'Open Pipeline', value: `$${openValueAmt > 1000 ? (openValueAmt / 1000).toFixed(0) + 'K' : openValueAmt}` },
                  { label: 'Won Revenue', value: `$${wonValueAmt > 1000 ? (wonValueAmt / 1000).toFixed(0) + 'K' : wonValueAmt}` },
                  { label: 'Conversion', value: `${convRate}%` },
                ]
              }
            },
            {
              type: 'chart',
              content: {
                type: 'metrics',
                title: 'Leads Health',
                data: [
                  { label: 'Hot Leads', value: hotLeads },
                  { label: 'Stale Leads', value: staleCount },
                  { label: 'Never Contacted', value: neverContactedCount },
                  { label: 'New (30 days)', value: newLeadsCount },
                ]
              }
            },
            {
              type: 'chart',
              content: {
                type: 'pie',
                title: 'Lead Temperature',
                xKey: 'name',
                yKey: 'value',
                data: temperatureData.length > 0 ? temperatureData : [{ name: 'No leads', value: 1 }]
              }
            },
            statusData.length > 0 ? {
              type: 'chart',
              content: {
                type: 'bar',
                title: 'Lead Status Breakdown',
                xKey: 'name',
                yKey: 'value',
                data: statusData
              }
            } : null,
            sourceData.length > 0 ? {
              type: 'chart',
              content: {
                type: 'pie',
                title: 'Leads by Source',
                xKey: 'name',
                yKey: 'value',
                data: sourceData
              }
            } : null,
          ].filter(Boolean),
        };
      }

      case 'trends':
        // Report Type 4: Task Trends Report - line chart + area chart
        // Use actual task status data for trends visualization
        const statusBreakdown = [
          { name: 'Pending', value: tasksPending },
          { name: 'In Progress', value: tasksInProgress },
          { name: 'Completed', value: tasksCompleted },
          { name: 'Overdue', value: tasksOverdue },
        ];
        
        return {
          success: true,
          message: `Task Trends Report: ${completionRate}% completion rate with ${tasksCompleted} tasks completed. Trending ${tasksInProgress > tasksPending ? 'positively' : 'with room for improvement'}.`,
          visualData: [
            {
              type: 'chart',
              content: {
                type: 'metrics',
                title: 'Trend Summary',
                data: [
                  { label: 'Completion Rate', value: `${completionRate}%` },
                  { label: 'Completed', value: tasksCompleted },
                  { label: 'In Progress', value: tasksInProgress },
                  { label: 'Weekly Avg', value: Math.round(tasksCompleted / 4) },
                ]
              }
            },
            {
              type: 'chart',
              content: {
                type: 'bar',
                title: 'Task Status Distribution',
                xKey: 'name',
                yKey: 'value',
                data: statusBreakdown
              }
            },
            {
              type: 'chart',
              content: {
                type: 'area',
                title: 'Work Progress',
                xKey: 'name',
                yKey: 'value',
                data: statusBreakdown
              }
            }
          ],
        };

      case 'issues':
        // Report Type 5: Issues Overview Report - pie + bar + metrics
        const issueTypes = [
          { name: 'Overdue', value: tasksOverdue },
          { name: 'High Priority', value: highPriority },
          { name: 'Burnout Risk', value: burnoutRisk },
        ].filter(d => d.value > 0);
        
        const totalIssues = tasksOverdue + highPriority + burnoutRisk;
        
        return {
          success: true,
          message: `Issues Overview: ${totalIssues} items need attention - ${tasksOverdue} overdue tasks, ${highPriority} high priority items, ${burnoutRisk} members at burnout risk.`,
          visualData: [
            {
              type: 'chart',
              content: {
                type: 'metrics',
                title: 'Critical Issues',
                data: [
                  { label: 'Total Issues', value: totalIssues },
                  { label: 'Overdue Tasks', value: tasksOverdue },
                  { label: 'High Priority', value: highPriority },
                  { label: 'Burnout Risk', value: burnoutRisk },
                ]
              }
            },
            {
              type: 'chart',
              content: {
                type: 'pie',
                title: 'Issue Distribution',
                xKey: 'name',
                yKey: 'value',
                data: issueTypes.length > 0 ? issueTypes : [{ name: 'No issues', value: 1 }]
              }
            },
            {
              type: 'chart',
              content: {
                type: 'bar',
                title: 'Issue Breakdown',
                xKey: 'name',
                yKey: 'value',
                data: [
                  { name: 'Overdue', value: tasksOverdue },
                  { name: 'High Priority', value: highPriority },
                  { name: 'Burnout', value: burnoutRisk },
                ]
              }
            }
          ],
        };

      case 'revenue':
        // Revenue Report - focuses on closed deals, sales performance, conversion
        // Get CRM data with correct schema fields: assignedUserId, value, lastReachedOut
        const crmData = await db.select({
          id: clients.id,
          status: clients.status,
          value: clients.value,
          lastReachedOut: clients.lastReachedOut,
          createdAt: clients.createdAt,
          assignedUserId: clients.assignedUserId,
        })
        .from(clients)
        .where(eq(clients.organizationId, context.organizationId));

        // Status matches: active = won/customer, inactive = lost/closed, lead/prospect = open
        const closedWon = crmData.filter(c => c.status === 'active' || c.status === 'customer' || c.status === 'won');
        const closedLost = crmData.filter(c => c.status === 'inactive' || c.status === 'lost' || c.status === 'not_qualified');
        const activeDeals = crmData.filter(c => c.status === 'lead' || c.status === 'prospect');
        
        const totalRevenue = closedWon.reduce((sum, c) => sum + Number(c.value || 0), 0);
        const lostValue = closedLost.reduce((sum, c) => sum + Number(c.value || 0), 0);
        const openPipeline = activeDeals.reduce((sum, c) => sum + Number(c.value || 0), 0);
        const conversionRate = (closedWon.length + closedLost.length) > 0 
          ? Math.round((closedWon.length / (closedWon.length + closedLost.length)) * 100) 
          : 0;

        // Monthly revenue trend (last 4 months)
        const monthlyRevenue = [];
        for (let i = 3; i >= 0; i--) {
          const monthStart = new Date();
          monthStart.setMonth(monthStart.getMonth() - i, 1);
          const monthEnd = new Date();
          monthEnd.setMonth(monthEnd.getMonth() - i + 1, 0);
          
          const monthlyWon = closedWon.filter(c => {
            const contactDate = c.lastReachedOut ? new Date(c.lastReachedOut) : (c.createdAt ? new Date(c.createdAt) : null);
            return contactDate && contactDate >= monthStart && contactDate <= monthEnd;
          });
          const revenue = monthlyWon.reduce((sum, c) => sum + Number(c.value || 0), 0);
          const monthName = monthStart.toLocaleDateString('en-US', { month: 'short' });
          monthlyRevenue.push({ name: monthName, value: Math.round(revenue / 1000) });
        }

        // Top sales performers - aggregate first, then single query for names
        const ownerRevenueMap: Record<string, number> = {};
        for (const deal of closedWon) {
          if (deal.assignedUserId) {
            ownerRevenueMap[deal.assignedUserId] = (ownerRevenueMap[deal.assignedUserId] || 0) + Number(deal.value || 0);
          }
        }
        const topOwnerIds = Object.entries(ownerRevenueMap)
          .sort(([,a], [,b]) => b - a)
          .slice(0, 5)
          .map(([id]) => id);
        
        // Single query for all top seller names
        const topSellerUsers = topOwnerIds.length > 0 
          ? await db.select({ id: users.id, name: users.name })
              .from(users)
              .where(inArray(users.id, topOwnerIds))
          : [];
        const userNameMap = new Map(topSellerUsers.map(u => [u.id, u.name]));
        const topSellers = topOwnerIds.map(id => ({
          name: (userNameMap.get(id) || 'Unknown').split(' ')[0],
          value: Math.round((ownerRevenueMap[id] || 0) / 1000)
        }));

        return {
          success: true,
          message: `Revenue Report: $${totalRevenue.toLocaleString()} total revenue from ${closedWon.length} closed deals. ${conversionRate}% conversion rate. $${openPipeline.toLocaleString()} in active pipeline.`,
          visualData: [
            {
              type: 'chart',
              content: {
                type: 'metrics',
                title: 'Revenue Overview',
                data: [
                  { label: 'Total Revenue', value: `$${(totalRevenue / 1000).toFixed(0)}K` },
                  { label: 'Deals Closed', value: closedWon.length },
                  { label: 'Conversion Rate', value: `${conversionRate}%` },
                  { label: 'Open Pipeline', value: `$${(openPipeline / 1000).toFixed(0)}K` },
                ]
              }
            },
            {
              type: 'chart',
              content: {
                type: 'line',
                title: 'Monthly Revenue Trend (in $K)',
                xKey: 'name',
                yKey: 'value',
                data: monthlyRevenue.length > 0 ? monthlyRevenue : [{ name: 'No data', value: 0 }]
              }
            },
            {
              type: 'chart',
              content: {
                type: 'pie',
                title: 'Deal Outcomes',
                xKey: 'name',
                yKey: 'value',
                data: [
                  { name: 'Won', value: closedWon.length },
                  { name: 'Lost', value: closedLost.length },
                  { name: 'Active', value: activeDeals.length },
                ].filter(d => d.value > 0)
              }
            },
            topSellers.length > 0 ? {
              type: 'chart',
              content: {
                type: 'bar',
                title: 'Top Performers by Revenue ($K)',
                xKey: 'name',
                yKey: 'value',
                data: topSellers
              }
            } : null
          ].filter(Boolean),
        };

      default: {
        const defStaleCount = platformData.crm?.staleLeads || 0;
        const defNeverContacted = platformData.crm?.neverContacted || 0;
        const defClosedWon = platformData.crm?.closedWon || 0;
        const defOpenLeads = platformData.crm?.openLeads || 0;
        const defConvRate = platformData.crm?.conversionRate || 0;
        const defWonValue = platformData.crm?.wonValue || 0;
        const defByStatus = platformData.crm?.byStatus || {};

        const defTemperatureData = [
          { name: 'Hot', value: hotLeads },
          { name: 'Warm', value: warmLeads },
          { name: 'Cold', value: coldLeads },
        ].filter(d => d.value > 0);

        const defStatusData = Object.entries(defByStatus)
          .map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value: value as number }))
          .filter(d => d.value > 0);

        return {
          success: true,
          message: `Performance Report: ${totalLeads} total leads, ${defClosedWon} converted, ${defOpenLeads} open. Pipeline: $${pipelineValue.toLocaleString()}. Conversion rate: ${defConvRate}%. ${defStaleCount} leads need follow-up. Task completion: ${completionRate}%.`,
          visualData: [
            {
              type: 'chart',
              content: {
                type: 'metrics',
                title: 'CRM Performance',
                data: [
                  { label: 'Total Leads', value: totalLeads },
                  { label: 'Converted', value: defClosedWon },
                  { label: 'Pipeline Value', value: `$${pipelineValue > 1000 ? (pipelineValue / 1000).toFixed(0) + 'K' : pipelineValue}` },
                  { label: 'Conversion', value: `${defConvRate}%` },
                ]
              }
            },
            {
              type: 'chart',
              content: {
                type: 'metrics',
                title: 'Action Items',
                data: [
                  { label: 'Stale Leads', value: defStaleCount },
                  { label: 'Never Contacted', value: defNeverContacted },
                  { label: 'Hot Leads', value: hotLeads },
                  { label: 'Task Completion', value: `${completionRate}%` },
                ]
              }
            },
            defTemperatureData.length > 0 ? {
              type: 'chart',
              content: {
                type: 'pie',
                title: 'Lead Temperature',
                xKey: 'name',
                yKey: 'value',
                data: defTemperatureData
              }
            } : null,
            defStatusData.length > 0 ? {
              type: 'chart',
              content: {
                type: 'bar',
                title: 'Lead Status Breakdown',
                xKey: 'name',
                yKey: 'value',
                data: defStatusData
              }
            } : null,
          ].filter(Boolean),
        };
      }
    }
  }

  // =====================================================
  // TIME-OFF / LEAVE TRACKING
  // =====================================================
  private async executeGetTimeOff(context: AriaContext, slots: Record<string, any>) {
    const timeRange = slots.time_range || 'last_month';
    const employeeName = slots.employee_name;
    const leaveType = slots.type || 'all';
    
    // Determine time range dates
    const now = new Date();
    let startDate: Date;
    switch (timeRange) {
      case 'last_week':
        startDate = new Date(now);
        startDate.setDate(startDate.getDate() - 7);
        break;
      case 'last_month':
        startDate = new Date(now);
        startDate.setMonth(startDate.getMonth() - 1);
        break;
      case 'last_quarter':
        startDate = new Date(now);
        startDate.setMonth(startDate.getMonth() - 3);
        break;
      case 'this_year':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
      default:
        startDate = new Date(0); // All time
    }

    // Determine target user
    let targetUserId = context.userId;
    let targetUserName = 'you';
    
    if (employeeName) {
      // Manager checking on an employee
      const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
      if (isManager) {
        const [employee] = await db.select({ id: users.id, name: users.name })
          .from(users)
          .where(and(
            eq(users.organizationId, context.organizationId),
            sql`LOWER(${users.name}) LIKE ${`%${employeeName.toLowerCase()}%`}`
          ))
          .limit(1);
        
        if (employee) {
          targetUserId = employee.id;
          targetUserName = employee.name;
        } else {
          return { message: `I couldn't find an employee named "${employeeName}" in your organization.`, visualData: null };
        }
      } else {
        return { message: `As an employee, you can only view your own time-off records. Let me show yours instead.`, visualData: null };
      }
    }

    // Query time-off records
    const conditions = [
      eq(timeOffRequests.organizationId, context.organizationId),
      eq(timeOffRequests.userId, targetUserId),
      sql`${timeOffRequests.startDate} >= ${startDate}`,
      eq(timeOffRequests.status, 'approved')
    ];
    
    if (leaveType !== 'all') {
      conditions.push(eq(timeOffRequests.type, leaveType));
    }

    const timeOffRecords = await db.select({
      id: timeOffRequests.id,
      type: timeOffRequests.type,
      startDate: timeOffRequests.startDate,
      endDate: timeOffRequests.endDate,
      totalDays: timeOffRequests.totalDays,
      reason: timeOffRequests.reason,
      status: timeOffRequests.status,
    })
    .from(timeOffRequests)
    .where(and(...conditions))
    .orderBy(timeOffRequests.startDate);

    // Calculate totals
    const totalDays = timeOffRecords.reduce((sum, r) => sum + Number(r.totalDays || 0), 0);
    const byType = timeOffRecords.reduce((acc, r) => {
      acc[r.type] = (acc[r.type] || 0) + Number(r.totalDays || 0);
      return acc;
    }, {} as Record<string, number>);

    const timeRangeLabel = timeRange === 'all' ? 'all time' : timeRange.replace('_', ' ');
    
    if (timeOffRecords.length === 0) {
      return {
        message: `${targetUserName === 'you' ? 'You have' : targetUserName + ' has'} no approved time-off records for ${timeRangeLabel}.`,
        visualData: null
      };
    }

    // Build visual response
    const visualData = [
      {
        type: 'metrics',
        content: {
          title: `Time Off - ${timeRangeLabel.charAt(0).toUpperCase() + timeRangeLabel.slice(1)}`,
          data: [
            { label: 'Total Days Off', value: totalDays },
            { label: 'Vacation', value: byType['vacation'] || 0 },
            { label: 'Sick', value: byType['sick'] || 0 },
            { label: 'Personal', value: byType['personal'] || 0 },
          ]
        }
      },
      {
        type: 'chart',
        content: {
          type: 'pie',
          title: 'Time Off by Type',
          xKey: 'name',
          yKey: 'value',
          data: Object.entries(byType).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))
        }
      }
    ];

    return {
      message: `${targetUserName === 'you' ? 'You took' : targetUserName + ' took'} ${totalDays} day${totalDays !== 1 ? 's' : ''} off ${timeRangeLabel}. Here's the breakdown:`,
      visualData
    };
  }

  // =====================================================
  // MARKETPLACE ADD-ON ACTIVITY
  // =====================================================
  private async executeGetAddonActivity(context: AriaContext, slots: Record<string, any>) {
    const addonName = slots.addon_name?.toLowerCase();
    const timeRange = slots.time_range || 'last_month';
    
    // Determine time range
    const now = new Date();
    let startDate: Date;
    switch (timeRange) {
      case 'last_week':
        startDate = new Date(now);
        startDate.setDate(startDate.getDate() - 7);
        break;
      case 'last_month':
        startDate = new Date(now);
        startDate.setMonth(startDate.getMonth() - 1);
        break;
      case 'last_quarter':
        startDate = new Date(now);
        startDate.setMonth(startDate.getMonth() - 3);
        break;
      default:
        startDate = new Date(0);
    }

    // Get installed add-ons for this organization
    const installedAddons = await db.select({
      id: teamAddonInstallations.id,
      addonId: teamAddonInstallations.addonId,
      installedAt: teamAddonInstallations.installedAt,
      isActive: teamAddonInstallations.isActive,
    })
    .from(teamAddonInstallations)
    .where(eq(teamAddonInstallations.organizationId, context.organizationId));

    if (installedAddons.length === 0) {
      return { message: `No marketplace add-ons are currently installed for your organization. Visit the Marketplace to explore available tools.`, visualData: null };
    }

    const addonResults: any[] = [];
    
    // Filter by addon name if specified
    const targetAddons = addonName 
      ? installedAddons.filter(a => a.addonId.toLowerCase().includes(addonName) || 
          a.addonId.toLowerCase().replace('-', ' ').includes(addonName))
      : installedAddons;

    for (const addon of targetAddons) {
      if (addon.addonId.includes('pulse')) {
        // Pulse Survey Activity
        const pulseResponses = await db.select({
          id: pulseSurveyResponses.id,
          score: pulseSurveyResponses.score,
          createdAt: pulseSurveyResponses.createdAt,
        })
        .from(pulseSurveyResponses)
        .where(and(
          eq(pulseSurveyResponses.installationId, addon.id),
          sql`${pulseSurveyResponses.createdAt} >= ${startDate}`
        ));

        const avgScore = pulseResponses.length > 0 
          ? Math.round(pulseResponses.reduce((sum, r) => sum + Number(r.score || 0), 0) / pulseResponses.length * 10) / 10
          : 0;
        
        addonResults.push({
          name: 'Pulse Survey',
          addonId: addon.addonId,
          totalResponses: pulseResponses.length,
          avgScore,
          isActive: addon.isActive,
        });
      } else if (addon.addonId.includes('journal')) {
        // Team Journal entries
        const journalRecords = await db.select({
          id: teamJournalEntries.id,
        })
        .from(teamJournalEntries)
        .where(and(
          eq(teamJournalEntries.installationId, addon.id),
          sql`${teamJournalEntries.createdAt} >= ${startDate}`
        ));

        addonResults.push({
          name: 'Team Journal',
          addonId: addon.addonId,
          totalEntries: journalRecords.length,
          isActive: addon.isActive,
        });
      } else if (addon.addonId.includes('shoutout')) {
        // Unified Shoutouts
        const shoutoutRecords = await db.select({
          id: shoutouts.id,
        })
        .from(shoutouts)
        .where(and(
          eq(shoutouts.organizationId, context.organizationId),
          sql`${shoutouts.createdAt} >= ${startDate}`
        ));

        addonResults.push({
          name: 'Unified Shoutouts',
          addonId: addon.addonId,
          totalShoutouts: shoutoutRecords.length,
          isActive: addon.isActive,
        });
      } else {
        // Generic add-on info
        addonResults.push({
          name: addon.addonId.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
          addonId: addon.addonId,
          isActive: addon.isActive,
        });
      }
    }

    if (addonResults.length === 0) {
      return { message: `No add-on matching "${addonName}" is installed. Installed add-ons: ${installedAddons.map(a => a.addonId).join(', ')}`, visualData: null };
    }

    // Build response
    const timeRangeLabel = timeRange === 'all' ? 'all time' : timeRange.replace('_', ' ');
    const pulseData = addonResults.find(a => a.name === 'Pulse Survey');
    
    const visualData = [];
    
    if (pulseData) {
      visualData.push({
        type: 'metrics',
        content: {
          title: `Pulse Survey Activity - ${timeRangeLabel}`,
          data: [
            { label: 'Total Responses', value: pulseData.totalResponses },
            { label: 'Avg Score', value: `${pulseData.avgScore}/5` },
            { label: 'Status', value: pulseData.isActive ? 'Active' : 'Inactive' },
          ]
        }
      });
    }

    // Add overall add-on summary
    visualData.push({
      type: 'metrics',
      content: {
        title: 'Installed Add-ons',
        data: addonResults.map(a => ({
          label: a.name,
          value: a.totalResponses || a.totalEntries || a.totalShoutouts || (a.isActive ? 'Active' : 'Inactive')
        }))
      }
    });

    const summaryParts = addonResults.map(a => {
      if (a.name === 'Pulse Survey') return `Pulse Survey: ${a.totalResponses} responses, avg score ${a.avgScore}/5`;
      if (a.name === 'Team Journal') return `Team Journal: ${a.totalEntries} entries`;
      if (a.name === 'Unified Shoutouts') return `Shoutouts: ${a.totalShoutouts} given`;
      return `${a.name}: ${a.isActive ? 'Active' : 'Inactive'}`;
    });

    return {
      message: `Here's the add-on activity for ${timeRangeLabel}:\n${summaryParts.join('\n')}`,
      visualData
    };
  }

  // =====================================================
  // ORGANIZATION INFO & HIERARCHY
  // =====================================================
  private async executeGetOrganizationInfo(context: AriaContext, slots: Record<string, any>) {
    const infoType = slots.info_type || 'all';
    
    // Get organization details
    const [org] = await db.select({
      id: organizations.id,
      name: organizations.name,
      email: organizations.email,
      plan: organizations.plan,
      createdAt: organizations.createdAt,
    })
    .from(organizations)
    .where(eq(organizations.id, context.organizationId));

    if (!org) {
      return { message: `I couldn't find organization information.`, visualData: null };
    }

    // Get all users and their roles - find the org owner (first admin or earliest user)
    const allUsers = await db.select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      jobTitle: users.jobTitle,
      branchId: users.branchId,
      departmentId: users.departmentId,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.organizationId, context.organizationId))
    .orderBy(users.createdAt);

    // The org owner is the earliest admin or the first user created
    const admins = allUsers.filter(u => u.role === 'Admin' || u.role === 'Organization Owner');
    const orgOwner = admins.find(u => u.role === 'Organization Owner') || admins[0] || allUsers[0];

    // Get branches
    const orgBranches = await db.select({
      id: branches.id,
      name: branches.name,
      managerId: branches.managerId,
    })
    .from(branches)
    .where(eq(branches.organizationId, context.organizationId));

    // Get departments
    const orgDepartments = await db.select({
      id: departments.id,
      name: departments.name,
      branchId: departments.branchId,
      coordinatorId: departments.coordinatorId,
    })
    .from(departments)
    .where(eq(departments.organizationId, context.organizationId));

    const visualData: any[] = [];
    let message = '';

    // Owner info
    if (infoType === 'owner' || infoType === 'all') {
      visualData.push({
        type: 'metrics',
        content: {
          title: 'Organization Owner',
          data: [
            { label: 'Name', value: orgOwner?.name || 'Unknown' },
            { label: 'Email', value: orgOwner?.email || 'Not set' },
            { label: 'Role', value: orgOwner?.role || 'Admin' },
            { label: 'Since', value: org.createdAt ? new Date(org.createdAt).toLocaleDateString() : 'N/A' },
          ]
        }
      });
      message += `The organization "${org.name}" was created by ${orgOwner?.name || 'the admin'}. `;
      message += `As the owner, they have full authority over all branches and departments. `;
    }

    // Hierarchy/structure
    if (infoType === 'hierarchy' || infoType === 'all') {
      const hierarchy = {
        owner: orgOwner?.name || 'Admin',
        admins: admins.length,
        branchManagers: allUsers.filter(u => u.role === 'Branch Manager').length,
        coordinators: allUsers.filter(u => u.role === 'Coordinator').length,
        employees: allUsers.filter(u => u.role === 'Employee').length,
      };

      visualData.push({
        type: 'chart',
        content: {
          type: 'bar',
          title: 'Organization Hierarchy',
          xKey: 'role',
          yKey: 'count',
          data: [
            { role: 'Admins', count: hierarchy.admins },
            { role: 'Branch Mgrs', count: hierarchy.branchManagers },
            { role: 'Coordinators', count: hierarchy.coordinators },
            { role: 'Employees', count: hierarchy.employees },
          ]
        }
      });
      message += `The organization has ${allUsers.length} members across ${orgBranches.length} branch(es) and ${orgDepartments.length} department(s). `;
    }

    // Branches
    if (infoType === 'branches' || infoType === 'all') {
      if (orgBranches.length > 0) {
        const branchManagerIds = orgBranches.map(b => b.managerId).filter(Boolean);
        const branchManagers = branchManagerIds.length > 0 
          ? await db.select({ id: users.id, name: users.name }).from(users).where(sql`${users.id} = ANY(${branchManagerIds})`)
          : [];
        const managerMap = new Map(branchManagers.map(m => [m.id, m.name]));

        visualData.push({
          type: 'metrics',
          content: {
            title: 'Branches',
            data: orgBranches.map(b => ({
              label: b.name,
              value: b.managerId ? managerMap.get(b.managerId) || 'Unassigned' : 'Owner-led'
            }))
          }
        });
      }
    }

    // Departments
    if (infoType === 'departments' || infoType === 'all') {
      if (orgDepartments.length > 0) {
        const coordinatorIds = orgDepartments.map(d => d.coordinatorId).filter(Boolean);
        const coordinators = coordinatorIds.length > 0 
          ? await db.select({ id: users.id, name: users.name }).from(users).where(sql`${users.id} = ANY(${coordinatorIds})`)
          : [];
        const coordMap = new Map(coordinators.map(c => [c.id, c.name]));
        
        // Get branch names for departments
        const branchMap = new Map(orgBranches.map(b => [b.id, b.name]));

        visualData.push({
          type: 'metrics',
          content: {
            title: 'Departments',
            data: orgDepartments.slice(0, 8).map(d => ({
              label: d.name,
              value: d.coordinatorId 
                ? `${coordMap.get(d.coordinatorId) || 'Unassigned'} (${branchMap.get(d.branchId) || 'HQ'})`
                : branchMap.get(d.branchId) || 'HQ'
            }))
          }
        });
      }
    }

    // Admins
    if (infoType === 'admins' || infoType === 'all') {
      visualData.push({
        type: 'metrics',
        content: {
          title: 'Organization Admins',
          data: admins.slice(0, 5).map(a => ({
            label: a.name,
            value: a.role
          }))
        }
      });
    }

    // Special note for the current user if they are the owner
    if (context.userId === orgOwner?.id) {
      message += `\n\nNote: You are the organization owner with full administrative authority. Your email (${orgOwner.email}) is the primary contact for this organization and can be updated in your profile settings.`;
    }

    return { message: message.trim(), visualData };
  }

  // Parse timeframe from user message (e.g., "this week", "last month", "last 30 days")
  private parseTimeframe(message: string): { startDate: Date; endDate: Date; label: string } {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    if (message.includes('today')) {
      return { startDate: today, endDate: now, label: 'Today' };
    }
    if (message.includes('this week')) {
      const weekStart = new Date(today);
      weekStart.setDate(today.getDate() - today.getDay());
      return { startDate: weekStart, endDate: now, label: 'This Week' };
    }
    if (message.includes('last week')) {
      const weekEnd = new Date(today);
      weekEnd.setDate(today.getDate() - today.getDay() - 1);
      const weekStart = new Date(weekEnd);
      weekStart.setDate(weekEnd.getDate() - 6);
      return { startDate: weekStart, endDate: weekEnd, label: 'Last Week' };
    }
    if (message.includes('this month')) {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      return { startDate: monthStart, endDate: now, label: 'This Month' };
    }
    if (message.includes('last month')) {
      const monthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
      const monthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return { startDate: monthStart, endDate: monthEnd, label: 'Last Month' };
    }
    // Check for "last X days" pattern
    const daysMatch = message.match(/last\s+(\d+)\s+days?/i);
    if (daysMatch) {
      const days = parseInt(daysMatch[1]);
      const startDate = new Date(today);
      startDate.setDate(today.getDate() - days);
      return { startDate, endDate: now, label: `Last ${days} Days` };
    }
    // Default: last 30 days
    const defaultStart = new Date(today);
    defaultStart.setDate(today.getDate() - 30);
    return { startDate: defaultStart, endDate: now, label: 'Last 30 Days' };
  }

  // Enhanced Employee Report with meetings, burnout, behavioral data, and timeframe support
  private async executeEnhancedEmployeeReport(context: AriaContext, slots: Record<string, any>) {
    const employeeName = slots.employee_name || slots.employeeName || slots.name || slots.employee || '';
    const employeeId = slots.employee_id || slots.employeeId || '';
    const originalMessage = (slots._originalMessage || '').toLowerCase();
    
    // Parse timeframe from message
    const timeframe = this.parseTimeframe(originalMessage);
    
    // Find the employee
    const teamMembers = await db.select({
      id: users.id,
      name: users.name,
      role: users.role,
      email: users.email,
      jobTitle: users.jobTitle,
      bio: users.bio,
      skills: users.skills,
    })
    .from(users)
    .where(eq(users.organizationId, context.organizationId));

    let employee = null;
    if (employeeId) {
      employee = teamMembers.find(m => m.id === employeeId);
    }
    if (!employee && employeeName) {
      const searchName = employeeName.toLowerCase();
      employee = teamMembers.find(m => 
        m.name.toLowerCase().includes(searchName) || 
        searchName.includes(m.name.toLowerCase().split(' ')[0])
      );
    }

    if (!employee) {
      return {
        success: true,
        message: `I couldn't find an employee named "${employeeName}". Available team members: ${teamMembers.slice(0, 5).map(m => m.name).join(', ')}`,
        visualData: [],
      };
    }

    // Get tasks within timeframe
    const employeeTasks = await db.select({
      id: tasks.id,
      title: tasks.title,
      status: tasks.status,
      priority: tasks.priority,
      dueDate: tasks.dueDate,
      rating: tasks.rating,
      createdAt: tasks.createdAt,
      completedAt: tasks.completedAt,
    })
    .from(tasks)
    .where(and(
      eq(tasks.assigneeId, employee.id),
      gte(tasks.createdAt, timeframe.startDate)
    ));

    // Get meetings within timeframe
    const employeeMeetings = await db.select({
      id: meetings.id,
      title: meetings.title,
      startTime: meetings.startTime,
      endTime: meetings.endTime,
      status: meetings.status,
    })
    .from(meetings)
    .innerJoin(meetingAttendees, eq(meetings.id, meetingAttendees.meetingId))
    .where(and(
      or(
        eq(meetings.organizerId, employee.id),
        eq(meetingAttendees.userId, employee.id)
      ),
      gte(meetings.startTime, timeframe.startDate),
      lte(meetings.startTime, timeframe.endDate)
    ));

    // Get wellness metrics
    const [wellnessData] = await db.select()
      .from(wellnessMetrics)
      .where(eq(wellnessMetrics.userId, employee.id))
      .orderBy(desc(wellnessMetrics.date))
      .limit(1);

    // Calculate metrics
    const total = employeeTasks.length;
    const completed = employeeTasks.filter(t => t.status === 'Completed').length;
    const pending = employeeTasks.filter(t => t.status === 'Pending').length;
    const inProgress = employeeTasks.filter(t => t.status === 'In Progress').length;
    const overdue = employeeTasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'Completed').length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    
    // Meetings summary
    const totalMeetings = employeeMeetings.length;
    const meetingHours = employeeMeetings.reduce((sum, m) => {
      const duration = (new Date(m.endTime).getTime() - new Date(m.startTime).getTime()) / (1000 * 60 * 60);
      return sum + duration;
    }, 0);

    // Burnout risk assessment
    const burnoutRisk = wellnessData?.burnoutRisk || 0;
    const workloadRisk = wellnessData?.workloadRisk || 0;
    const overtimeHours = Number(wellnessData?.overtimeHours || 0);
    
    let riskLevel = 'Low';
    let riskColor = '#22c55e';
    if (burnoutRisk > 70 || workloadRisk > 70) {
      riskLevel = 'High';
      riskColor = '#ef4444';
    } else if (burnoutRisk > 40 || workloadRisk > 40) {
      riskLevel = 'Medium';
      riskColor = '#f59e0b';
    }

    // Weekly trend data
    const weeklyData = [];
    for (let i = 3; i >= 0; i--) {
      const weekStart = new Date(new Date().getTime() - (i + 1) * 7 * 24 * 60 * 60 * 1000);
      const weekEnd = new Date(new Date().getTime() - i * 7 * 24 * 60 * 60 * 1000);
      const weekCompleted = employeeTasks.filter(t => {
        if (!t.completedAt) return false;
        const completedDate = new Date(t.completedAt);
        return completedDate >= weekStart && completedDate < weekEnd;
      }).length;
      weeklyData.push({ name: `Wk ${4 - i}`, value: weekCompleted });
    }

    // Average rating
    const ratedTasks = employeeTasks.filter(t => t.rating && t.rating > 0);
    const avgRating = ratedTasks.length > 0 
      ? (ratedTasks.reduce((sum, t) => sum + (t.rating || 0), 0) / ratedTasks.length).toFixed(1)
      : 'N/A';

    return {
      success: true,
      message: `${employee.name}'s Report (${timeframe.label}): ${completionRate}% completion rate, ${completed}/${total} tasks done, ${totalMeetings} meetings (${meetingHours.toFixed(1)}h). Burnout risk: ${riskLevel}.`,
      visualData: [
        {
          type: 'chart',
          content: {
            type: 'metrics',
            title: `${employee.name} - ${timeframe.label}`,
            data: [
              { label: 'Completion Rate', value: `${completionRate}%` },
              { label: 'Tasks Completed', value: completed },
              { label: 'Meetings', value: totalMeetings },
              { label: 'Burnout Risk', value: riskLevel },
            ]
          }
        },
        {
          type: 'chart',
          content: {
            type: 'pie',
            title: 'Task Status',
            xKey: 'name',
            yKey: 'value',
            data: [
              { name: 'Completed', value: completed },
              { name: 'In Progress', value: inProgress },
              { name: 'Pending', value: pending },
              { name: 'Overdue', value: overdue },
            ].filter(d => d.value > 0)
          }
        },
        {
          type: 'chart',
          content: {
            type: 'line',
            title: 'Weekly Completion Trend',
            xKey: 'name',
            yKey: 'value',
            data: weeklyData
          }
        },
        {
          type: 'chart',
          content: {
            type: 'bar',
            title: 'Workload Breakdown',
            xKey: 'name',
            yKey: 'value',
            data: [
              { name: 'Tasks', value: total },
              { name: 'Meetings', value: totalMeetings },
              { name: 'Overtime (h)', value: overtimeHours },
            ]
          }
        }
      ],
    };
  }

  // Enhanced Team Report with branch comparison, top performers, burnout stats
  private async executeEnhancedTeamReport(context: AriaContext, slots: Record<string, any>) {
    try {
      console.log('[Team Report] Starting with context:', context.organizationId);
      const originalMessage = (slots._originalMessage || '').toLowerCase();
      const timeframe = this.parseTimeframe(originalMessage);
      
      // Calculate previous period for comparison
      const periodMs = timeframe.endDate.getTime() - timeframe.startDate.getTime();
      const prevStartDate = new Date(timeframe.startDate.getTime() - periodMs);
      const prevEndDate = new Date(timeframe.startDate);
      
      console.log('[Team Report] Fetching departments...');
      // Get departments for aggregation (avoid listing individual names)
      const deptList = await db.select().from(departments)
        .where(eq(departments.organizationId, context.organizationId));
      
      console.log('[Team Report] Fetching branches...');
      // Get branches for aggregation
      const branchList = await db.select().from(branches)
        .where(eq(branches.organizationId, context.organizationId));
      
      console.log('[Team Report] Fetching tasks...');
      // Get all users in this org first, then filter tasks by those users
      const orgUsers = await db.select({ id: users.id })
        .from(users)
        .where(eq(users.organizationId, context.organizationId));
      const orgUserIds = orgUsers.map(u => u.id);
      
      // Get tasks where assigner belongs to the organization
      const allTasks = orgUserIds.length > 0 
        ? await db.select()
            .from(tasks)
            .where(inArray(tasks.assignerId, orgUserIds))
        : [];
      console.log('[Team Report] Got', allTasks.length, 'tasks');
    
    const startTime = timeframe.startDate.getTime();
    const endTime = timeframe.endDate.getTime();
    const prevStartTime = prevStartDate.getTime();
    const prevEndTime = prevEndDate.getTime();
    
    // Filter in JS to avoid SQL issues with date comparisons
    const receivedCount = allTasks.filter(t => {
      const created = t.createdAt ? new Date(t.createdAt).getTime() : 0;
      return created >= startTime && created <= endTime;
    }).length;
    
    const executedCount = allTasks.filter(t => {
      if (t.status !== 'Completed') return false;
      const completed = t.completedAt ? new Date(t.completedAt).getTime() : 0;
      return completed >= startTime && completed <= endTime;
    }).length;
    
    const prevReceivedCount = allTasks.filter(t => {
      const created = t.createdAt ? new Date(t.createdAt).getTime() : 0;
      return created >= prevStartTime && created < prevEndTime;
    }).length;
    
    const prevExecutedCount = allTasks.filter(t => {
      if (t.status !== 'Completed') return false;
      const completed = t.completedAt ? new Date(t.completedAt).getTime() : 0;
      return completed >= prevStartTime && completed < prevEndTime;
    }).length;
    
    // Get all users for department mapping
    const allUsers = await db.select()
      .from(users)
      .where(eq(users.organizationId, context.organizationId));
    
    // Aggregate by department (for large teams - no individual names)
    const deptStats = deptList.map(dept => {
      const deptUserIds = allUsers.filter(u => u.departmentId === dept.id).map(u => u.id);
      
      if (deptUserIds.length === 0) {
        return { name: dept.name.slice(0, 15), received: 0, executed: 0, members: 0 };
      }
      
      const received = allTasks.filter(t => 
        deptUserIds.includes(t.assigneeId || '') && 
        t.createdAt && new Date(t.createdAt).getTime() >= startTime
      ).length;
      
      const executed = allTasks.filter(t => 
        deptUserIds.includes(t.assigneeId || '') && 
        t.status === 'Completed' &&
        t.completedAt && new Date(t.completedAt).getTime() >= startTime
      ).length;
      
      return {
        name: dept.name.slice(0, 15),
        received,
        executed,
        members: deptUserIds.length
      };
    });
    
    // Aggregate by branch using JS filtering (avoid complex SQL)
    const branchStats = branchList.map(branch => {
      const branchUserIds = allUsers.filter(u => u.branchId === branch.id).map(u => u.id);
      
      if (branchUserIds.length === 0) {
        return { name: branch.name.slice(0, 15), received: 0, executed: 0, members: 0 };
      }
      
      const received = allTasks.filter(t => 
        branchUserIds.includes(t.assigneeId || '') && 
        t.createdAt && new Date(t.createdAt).getTime() >= startTime
      ).length;
      
      const executed = allTasks.filter(t => 
        branchUserIds.includes(t.assigneeId || '') && 
        t.status === 'Completed' &&
        t.completedAt && new Date(t.completedAt).getTime() >= startTime
      ).length;
      
      return {
        name: branch.name.slice(0, 15),
        received,
        executed,
        members: branchUserIds.length
      };
    });
    
    // CRM Leads by status - use JS grouping
    const allClients = await db.select().from(clients)
      .where(eq(clients.organizationId, context.organizationId));
    
    const leadsByStatusMap = allClients.reduce((acc, c) => {
      const status = c.status || 'Unknown';
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const leadsByStatus = Object.entries(leadsByStatusMap).map(([status, count]) => ({ status, count }));
    
    // Team size and wellness from already-fetched data
    const totalTeam = allUsers.length;
    
    // Wellness aggregates (burnout risk counts)
    const wellnessData = await db.select()
      .from(wellnessMetrics)
      .innerJoin(users, eq(wellnessMetrics.userId, users.id))
      .where(eq(users.organizationId, context.organizationId));
    
    const highRiskCount = wellnessData.filter(w => 
      (w.wellness_metrics?.burnoutRisk || 0) > 70 || (w.wellness_metrics?.workloadRisk || 0) > 70
    ).length;
    
    // Progress comparison labels
    const periodLabel = timeframe.label === 'Today' ? 'Today' : 'Current';
    const prevPeriodLabel = timeframe.label === 'Today' ? 'Yesterday' : 'Previous';
    
    // Build visual charts
    const charts: any[] = [
      {
        type: 'chart',
        content: {
          type: 'metrics',
          title: `Team Overview - ${timeframe.label}`,
          data: [
            { label: 'Team Size', value: totalTeam },
            { label: 'Tasks Received', value: receivedCount },
            { label: 'Tasks Completed', value: executedCount },
            { label: 'High Burnout Risk', value: highRiskCount },
          ]
        }
      },
      {
        type: 'chart',
        content: {
          type: 'bar',
          title: 'Workload: Received vs Executed',
          xKey: 'name',
          yKey: 'value',
          data: [
            { name: 'Received', value: receivedCount },
            { name: 'Executed', value: executedCount },
          ]
        }
      },
      {
        type: 'chart',
        content: {
          type: 'bar',
          title: `Progress Comparison (${periodLabel} vs ${prevPeriodLabel})`,
          xKey: 'name',
          yKey: 'value',
          data: [
            { name: `${periodLabel} Received`, value: receivedCount },
            { name: `${prevPeriodLabel} Received`, value: prevReceivedCount },
            { name: `${periodLabel} Done`, value: executedCount },
            { name: `${prevPeriodLabel} Done`, value: prevExecutedCount },
          ]
        }
      },
    ];
    
    // Department breakdown (aggregated - no individual names)
    if (deptStats.filter(d => d.members > 0).length > 0) {
      charts.push({
        type: 'chart',
        content: {
          type: 'bar',
          title: 'By Department (Executed)',
          xKey: 'name',
          yKey: 'executed',
          data: deptStats.filter(d => d.members > 0)
        }
      });
    }
    
    // Branch breakdown (aggregated)
    if (branchStats.filter(b => b.members > 0).length > 1) {
      charts.push({
        type: 'chart',
        content: {
          type: 'bar',
          title: 'By Branch (Executed)',
          xKey: 'name',
          yKey: 'executed',
          data: branchStats.filter(b => b.members > 0)
        }
      });
    }
    
    // CRM Leads by Status
    if (leadsByStatus.length > 0) {
      charts.push({
        type: 'chart',
        content: {
          type: 'pie',
          title: 'CRM Leads by Status',
          xKey: 'status',
          yKey: 'count',
          data: leadsByStatus.map(l => ({ status: l.status || 'Unknown', count: Number(l.count) }))
        }
      });
    }
    
    const changeReceived = prevReceivedCount > 0 ? Math.round(((receivedCount - prevReceivedCount) / prevReceivedCount) * 100) : 0;
    const changeExecuted = prevExecutedCount > 0 ? Math.round(((executedCount - prevExecutedCount) / prevExecutedCount) * 100) : 0;
    
    return {
      success: true,
      message: `Team Report (${timeframe.label}): ${totalTeam} members. Workload received: ${receivedCount} (${changeReceived >= 0 ? '+' : ''}${changeReceived}% vs ${prevPeriodLabel.toLowerCase()}). Tasks executed: ${executedCount} (${changeExecuted >= 0 ? '+' : ''}${changeExecuted}% vs ${prevPeriodLabel.toLowerCase()}). ${highRiskCount} employee(s) at high burnout risk.`,
      visualData: charts,
    };
    } catch (error) {
      console.error('[Team Report] Error:', error);
      throw error;
    }
  }

  // Get meeting-aware availability for a user (considers both tasks and meetings)
  private async getMeetingAwareWorkload(userId: string, startDate: Date, endDate: Date): Promise<{
    pendingTasks: number;
    upcomingMeetings: number;
    meetingHours: number;
    totalWorkload: number;
    availabilityScore: number;
  }> {
    // Get pending tasks
    const [taskCount] = await db.select({ count: count() })
      .from(tasks)
      .where(and(
        eq(tasks.assigneeId, userId),
        not(eq(tasks.status, 'Completed'))
      ));

    // Get upcoming meetings
    const upcomingMeetingsData = await db.select({
      startTime: meetings.startTime,
      endTime: meetings.endTime,
    })
    .from(meetings)
    .innerJoin(meetingAttendees, eq(meetings.id, meetingAttendees.meetingId))
    .where(and(
      or(
        eq(meetings.organizerId, userId),
        eq(meetingAttendees.userId, userId)
      ),
      gte(meetings.startTime, startDate),
      lte(meetings.startTime, endDate),
      eq(meetings.status, 'scheduled')
    ));

    const meetingHours = upcomingMeetingsData.reduce((sum, m) => {
      const duration = (new Date(m.endTime).getTime() - new Date(m.startTime).getTime()) / (1000 * 60 * 60);
      return sum + duration;
    }, 0);

    const pendingTasks = Number(taskCount?.count || 0);
    const upcomingMeetings = upcomingMeetingsData.length;
    
    // Calculate total workload (tasks + meeting hours equivalent)
    // 1 meeting hour = roughly 0.5 task equivalents for workload calculation
    const totalWorkload = pendingTasks + (meetingHours * 0.5);
    
    // Availability score: 100 = very free, 0 = overloaded
    // Based on having more than 10 tasks + 20 hours meetings = 0 availability
    const availabilityScore = Math.max(0, Math.min(100, 100 - (totalWorkload * 5)));

    return {
      pendingTasks,
      upcomingMeetings,
      meetingHours,
      totalWorkload,
      availabilityScore
    };
  }

  private async executeAnalysis(context: AriaContext, slots: Record<string, any>, intentId: string) {
    const platformData = await this.getFullPlatformData(context);
    const isManager = ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'].includes(context.userRole);
    
    // Create a concise summary instead of dumping raw data
    const teamMembers = platformData.team?.members || [];
    const productivityTrends = platformData.productivity?.trends || [];
    
    const dataSummary = {
      tasksMetrics: {
        total: platformData.tasks?.total || 0,
        pending: platformData.tasks?.byStatus?.Pending || 0,
        inProgress: platformData.tasks?.byStatus?.['In Progress'] || 0,
        completed: platformData.tasks?.completed || 0,
        overdue: platformData.tasks?.overdue || 0,
        completionRate: platformData.tasks?.completionRate || 0,
      },
      teamMetrics: {
        totalMembers: platformData.team?.total || teamMembers.length || 0,
        activeMembers: platformData.team?.active || 0,
        topPerformers: teamMembers.slice(0, 3).map((t: any) => t.name).join(', ') || 'N/A',
      },
      crmMetrics: platformData.crm ? {
        totalLeads: platformData.crm.total || 0,
        hotLeads: platformData.crm.hotLeads || 0,
        pipelineValue: platformData.crm.totalPipelineValue || 0,
      } : null,
      productivitySummary: `${productivityTrends.length} trend records`,
      recentMessages: (platformData.messages?.totalMessages || 0) + ' messages',
      recentMeetings: (platformData.meetings?.upcoming || 0) + ' upcoming meetings',
    };
    
    // Generate both text insight AND visual charts
    const analysisPrompt = `You are Amani, a helpful business analyst. Provide ${intentId === 'get_insights' ? 'key insights' : 'performance analysis'} with visual data.

ORGANIZATION METRICS:
${JSON.stringify(dataSummary, null, 2)}

${slots.focus ? `Focus area: ${slots.focus}` : 'Provide a general overview'}

Return JSON with this structure:
{
  "textResponse": "Brief 2-3 sentence insight (no markdown formatting)",
  "charts": [
    {"type": "pie", "title": "Task Status", "xKey": "name", "yKey": "value", "data": [{"name": "Completed", "value": ${dataSummary.tasksMetrics.completed}}, {"name": "In Progress", "value": ${dataSummary.tasksMetrics.inProgress}}, {"name": "Pending", "value": ${dataSummary.tasksMetrics.pending}}, {"name": "Overdue", "value": ${dataSummary.tasksMetrics.overdue}}]},
    {"type": "metrics", "title": "Key Metrics", "data": [{"label": "Total Tasks", "value": ${dataSummary.tasksMetrics.total}}, {"label": "Completion Rate", "value": "${dataSummary.tasksMetrics.completionRate}%"}, {"label": "Team Size", "value": ${dataSummary.teamMetrics.totalMembers}}, {"label": "Hot Leads", "value": ${dataSummary.crmMetrics?.hotLeads || 0}}]}
  ]
}

IMPORTANT: Generate charts with REAL numbers from the data above. Keep textResponse brief and actionable.`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: analysisPrompt }],
      response_format: { type: "json_object" },
      temperature: 0.5,
      max_tokens: 800,
    });

    try {
      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      const visualElements = (result.charts || []).map((chart: any) => ({
        type: 'chart' as const,
        content: {
          type: chart.type || 'bar',
          title: chart.title,
          xKey: chart.xKey || 'name',
          yKey: chart.yKey || 'value',
          data: chart.data || [],
          colors: chart.colors
        }
      }));

      return {
        success: true,
        message: result.textResponse || 'Here is your analysis.',
        visualData: visualElements,
      };
    } catch {
      // Fallback with hardcoded charts from real data
      const fallbackVisuals = [
        {
          type: 'chart' as const,
          content: {
            type: 'pie' as const,
            title: 'Task Distribution',
            xKey: 'name',
            yKey: 'value',
            data: [
              { name: 'Completed', value: dataSummary.tasksMetrics.completed },
              { name: 'In Progress', value: dataSummary.tasksMetrics.inProgress },
              { name: 'Pending', value: dataSummary.tasksMetrics.pending },
              { name: 'Overdue', value: dataSummary.tasksMetrics.overdue }
            ]
          }
        },
        {
          type: 'chart' as const,
          content: {
            type: 'metrics' as const,
            title: 'Quick Stats',
            data: [
              { label: 'Total Tasks', value: dataSummary.tasksMetrics.total },
              { label: 'Completion Rate', value: `${dataSummary.tasksMetrics.completionRate}%` },
              { label: 'Team Members', value: dataSummary.teamMetrics.totalMembers },
              { label: 'Hot Leads', value: dataSummary.crmMetrics?.hotLeads || 0 }
            ]
          }
        }
      ];

      return {
        success: true,
        message: `Your team has ${dataSummary.tasksMetrics.total} tasks with a ${dataSummary.tasksMetrics.completionRate}% completion rate. ${dataSummary.tasksMetrics.overdue} tasks are overdue and need attention.`,
        visualData: fallbackVisuals,
      };
    }
  }

  // Pre-lookup entities mentioned in the message to provide context to GPT
  // This prevents ARIA from asking unnecessary clarification questions
  private async preDiscoverEntities(
    context: AriaContext,
    message: string,
    conversationHistory: Array<{ role: string; content: string }> = []
  ): Promise<{
    matchingTasks: Array<{ id: string; title: string; assigneeId: string | null; status: string }>;
    matchingLeads: Array<{ id: string; name: string; company: string | null; status: string | null }>;
    matchingMeetings: Array<{ id: string; title: string; startTime: Date }>;
    recentlyMentionedTask?: { id: string; title: string };
    recentlyMentionedLead?: { id: string; name: string };
    recentlyMentionedMeeting?: { id: string; title: string };
  }> {
    // Extract potential keywords from the message (names, keywords after common prepositions)
    const messageLower = message.toLowerCase();
    const words = message.split(/\s+/).filter(w => w.length > 2);
    
    // Look for recent conversation context ("it", "that task", "the lead", etc.)
    const recentContext = conversationHistory.slice(-4);
    let recentlyMentionedTask: { id: string; title: string } | undefined;
    let recentlyMentionedLead: { id: string; name: string } | undefined;
    let recentlyMentionedMeeting: { id: string; title: string } | undefined;

    // Check if user is referring to something from conversation ("it", "that", "the task")
    const refersToRecent = /\b(it|that|the task|the lead|the meeting|this one)\b/i.test(message);
    
    if (refersToRecent && recentContext.length > 0) {
      // Look through recent assistant messages for entity references
      for (const msg of recentContext.reverse()) {
        if (msg.role === 'assistant') {
          // Extract task reference (look for patterns like "created X" or "task X")
          const taskMatch = msg.content.match(/(?:created|assigned|task)\s+["']([^"']+)["']/i);
          if (taskMatch) {
            const foundTask = await db.select({ id: tasks.id, title: tasks.title })
              .from(tasks)
              .innerJoin(users, eq(tasks.assignerId, users.id))
              .where(and(
                eq(users.organizationId, context.organizationId),
                sql`LOWER(${tasks.title}) LIKE LOWER(${'%' + taskMatch[1] + '%'})`
              ))
              .limit(1);
            if (foundTask.length > 0) {
              recentlyMentionedTask = foundTask[0];
              break;
            }
          }
          // Extract lead reference
          const leadMatch = msg.content.match(/(?:lead|client)\s+["']([^"']+)["']/i);
          if (leadMatch) {
            const foundLead = await db.select({ id: clients.id, name: clients.name })
              .from(clients)
              .where(and(
                eq(clients.organizationId, context.organizationId),
                sql`LOWER(${clients.name}) LIKE LOWER(${'%' + leadMatch[1] + '%'})`
              ))
              .limit(1);
            if (foundLead.length > 0) {
              recentlyMentionedLead = foundLead[0];
              break;
            }
          }
        }
      }
    }

    // Search for matching entities using keywords from the message
    let matchingTasks: Array<{ id: string; title: string; assigneeId: string | null; status: string }> = [];
    let matchingLeads: Array<{ id: string; name: string; company: string | null; status: string | null }> = [];
    let matchingMeetings: Array<{ id: string; title: string; startTime: Date }> = [];

    // Only search if there are meaningful keywords (proper nouns, significant words)
    const significantWords = words.filter(w => 
      w.length > 3 && 
      !/^(the|and|for|with|from|this|that|have|will|what|when|where|which|should|could|would|about|make|need|want|help|please)$/i.test(w)
    );

    for (const keyword of significantWords.slice(0, 3)) { // Check top 3 keywords
      // Search tasks
      if (matchingTasks.length < 3) {
        const taskResults = await db.select({ 
          id: tasks.id, 
          title: tasks.title, 
          assigneeId: tasks.assigneeId,
          status: tasks.status 
        })
        .from(tasks)
        .innerJoin(users, eq(tasks.assignerId, users.id))
        .where(and(
          eq(users.organizationId, context.organizationId),
          sql`LOWER(${tasks.title}) LIKE LOWER(${'%' + keyword + '%'})`
        ))
        .limit(3);
        matchingTasks = [...matchingTasks, ...taskResults].slice(0, 3);
      }

      // Search leads
      if (matchingLeads.length < 3) {
        const leadResults = await db.select({ 
          id: clients.id, 
          name: clients.name, 
          company: clients.company,
          status: clients.status 
        })
        .from(clients)
        .where(and(
          eq(clients.organizationId, context.organizationId),
          or(
            sql`LOWER(${clients.name}) LIKE LOWER(${'%' + keyword + '%'})`,
            sql`LOWER(${clients.company}) LIKE LOWER(${'%' + keyword + '%'})`
          )
        ))
        .limit(3);
        matchingLeads = [...matchingLeads, ...leadResults].slice(0, 3);
      }

      // Search meetings
      if (matchingMeetings.length < 3) {
        const meetingResults = await db.select({ 
          id: meetings.id, 
          title: meetings.title, 
          startTime: meetings.startTime
        })
        .from(meetings)
        .where(and(
          eq(meetings.organizationId, context.organizationId),
          sql`LOWER(${meetings.title}) LIKE LOWER(${'%' + keyword + '%'})`
        ))
        .limit(3);
        matchingMeetings = [...matchingMeetings, ...meetingResults].slice(0, 3);
      }
    }

    return { 
      matchingTasks, 
      matchingLeads, 
      matchingMeetings,
      recentlyMentionedTask,
      recentlyMentionedLead,
      recentlyMentionedMeeting
    };
  }

  // Detect if message contains action keywords that require execution
  private detectActionKeywords(message: string): { hasAction: boolean; actionType: string | null } {
    const messageLower = message.toLowerCase();
    
    if (/\b(reassign|re-assign)\b/.test(messageLower)) {
      return { hasAction: true, actionType: 'reassign' };
    }
    if (/\b(update|change|modify|edit)\b/.test(messageLower)) {
      return { hasAction: true, actionType: 'update' };
    }
    if (/\b(reschedule|move|postpone)\b/.test(messageLower)) {
      return { hasAction: true, actionType: 'reschedule' };
    }
    if (/\b(create|make|add|schedule)\b/.test(messageLower)) {
      return { hasAction: true, actionType: 'create' };
    }
    if (/\b(delete|remove|cancel)\b/.test(messageLower)) {
      return { hasAction: true, actionType: 'delete' };
    }
    return { hasAction: false, actionType: null };
  }

  async processUniversalCommand(
    context: AriaContext,
    message: string,
    conversationHistory: Array<{ role: string; content: string }> = []
  ): Promise<{
    response: string;
    actionTaken: boolean;
    entityCreated?: { type: string; id: string; name?: string };
    needsMoreInfo: boolean;
    visualData?: any;
  }> {
    const teamMembers = await db.select({ id: users.id, name: users.name, role: users.role })
      .from(users)
      .where(eq(users.organizationId, context.organizationId))
      .limit(15);

    const currentUser = await db.select({ name: users.name, role: users.role, jobTitle: users.jobTitle }).from(users)
      .where(eq(users.id, context.userId)).limit(1);
    const userName = currentUser[0]?.name || 'User';
    const userRole = currentUser[0]?.role || context.userRole;
    const userJobTitle = currentUser[0]?.jobTitle || '';

    // Pre-discover entities mentioned in the message
    const discoveredEntities = await this.preDiscoverEntities(context, message, conversationHistory);
    const { hasAction, actionType } = this.detectActionKeywords(message);

    // Build entity context for the prompt
    let entityContext = '';
    if (discoveredEntities.recentlyMentionedTask) {
      entityContext += `\n** RECENTLY MENTIONED TASK (from conversation): "${discoveredEntities.recentlyMentionedTask.title}" (ID: ${discoveredEntities.recentlyMentionedTask.id}) - Use this if user says "it", "that task", etc.`;
    }
    if (discoveredEntities.recentlyMentionedLead) {
      entityContext += `\n** RECENTLY MENTIONED LEAD (from conversation): "${discoveredEntities.recentlyMentionedLead.name}" (ID: ${discoveredEntities.recentlyMentionedLead.id})`;
    }
    if (discoveredEntities.matchingTasks.length > 0) {
      entityContext += `\n** MATCHING TASKS IN SYSTEM:\n${discoveredEntities.matchingTasks.map(t => `  - "${t.title}" (Status: ${t.status}, ID: ${t.id})`).join('\n')}`;
    }
    if (discoveredEntities.matchingLeads.length > 0) {
      entityContext += `\n** MATCHING LEADS IN SYSTEM:\n${discoveredEntities.matchingLeads.map(l => `  - "${l.name}" ${l.company ? `@ ${l.company}` : ''} (Status: ${l.status || 'lead'}, ID: ${l.id})`).join('\n')}`;
    }
    if (discoveredEntities.matchingMeetings.length > 0) {
      entityContext += `\n** MATCHING MEETINGS IN SYSTEM:\n${discoveredEntities.matchingMeetings.map(m => `  - "${m.title}" on ${m.startTime.toLocaleDateString()} (ID: ${m.id})`).join('\n')}`;
    }

    const fulfillmentPrompt = `You are Amani, an intelligent virtual manager with COMPLETE ACCESS to all work data. You NEVER ask clarifying questions when you can look up the answer yourself - you already have access to everything.

CRITICAL: You have real-time access to ALL tasks, leads, meetings, and team data. NEVER ask "is X a lead?" or "which task?" - just look it up and act.

USER REQUEST: "${message}"

CONVERSATION HISTORY:
${conversationHistory.slice(-6).map(m => `${m.role}: ${m.content}`).join('\n')}

CURRENT USER: ${userName} (${userRole}${userJobTitle ? `, ${userJobTitle}` : ''})

TEAM MEMBERS:
${teamMembers.map(m => `- ${m.name} (${m.role}, ID: ${m.id})`).join('\n')}

TODAY'S DATE: ${new Date().toISOString().split('T')[0]}
${entityContext ? `\n## ENTITIES FOUND IN DATABASE (use these, don't ask user to clarify!) ##${entityContext}` : ''}

## FIRST: UNDERSTAND THE REQUEST TYPE ##

Before deciding what to do, classify the request:

1. **QUESTION about something existing** (ends with "?", "right?", "you know...", "do you see...", "what about...")
   → User is ASKING about something that exists, NOT asking you to create it
   → Use search_task, search_lead, or chat intent
   
2. **COMMAND to create/do something** ("create a task to...", "schedule a meeting for...", "add...")
   → User is telling you to CREATE or DO something new
   → Use create_task, schedule_meeting, etc.

**CRITICAL EXAMPLES:**
- "you know the task for Mrs. Panelle right?" → search_task (search_keyword: "panelle") - IT'S A QUESTION!
- "do you see the task I have to migrate the website?" → search_task (search_keyword: "migrate") - IT'S A QUESTION!
- "what about that Johnson lead?" → search_lead (search_keyword: "johnson") - IT'S A QUESTION!
- "create a task to migrate Mrs. Panelle's website" → create_task - IT'S A COMMAND!

## SUPPORTED ACTIONS ##

**SEARCH/FIND SPECIFIC ITEMS (HIGHEST PRIORITY - use when user mentions a specific name/keyword):**
- search_task: Find a SPECIFIC task by keyword, client, or name. Required slots: search_keyword
- search_lead: Find a SPECIFIC lead/client by name or company. Required slots: search_keyword

**CONVERSATION (greetings, questions, thanks):**
- conversational_answer: Greetings, general questions, "thanks", "what can you do"
- chat: General conversation that needs a thoughtful response

**DATA LOOKUP (show lists/overview):**
- get_meetings: Show upcoming meetings
- get_tasks: Show tasks list overview  
- get_leads: Show CRM leads overview
- get_team_stats: Show team overview

**SPECIFIC DATA QUERIES:**
- get_critical_issues: Issues needing attention
- get_workload_distribution: Team workload analysis
- get_pending_by_priority: Pending tasks by priority
- get_employee_performance: Specific employee's data (extract employee_name)
- get_my_performance: Current user's performance
- get_my_priorities: Current user's priorities

**CREATE/MODIFY (ONLY when user explicitly wants to CREATE something NEW):**
- create_task: Create a NEW task (user says "create", "add", "make a task")
- update_task: Update an EXISTING task
- reassign_task: Reassign task to someone else
- schedule_meeting: Schedule a NEW meeting
- update_meeting: Update/reschedule an EXISTING meeting
- create_lead: Add a new CRM lead
- update_lead: Update an existing lead
- reassign_lead: Reassign lead to someone else
- add_user: Add a new team member
- send_message: Send a message
- create_survey: Create a survey

**ANALYSIS:**
- generate_report: Generate a detailed report
- analyze_performance: Deep performance analysis
- get_insights: Strategic insights

**EXTERNAL:**
- do_research: Research external topics

RETURN JSON:
{
  "intent": "the_action_type",
  "confidence": 0.0-1.0,
  "shouldExecute": true/false,
  "slots": {
    // ALL fields needed to execute, with AI-generated values for anything missing
    // For tasks: title (required), description (generate from title), assignee (default to current user ID: ${context.userId}), priority, dueDate, type
    // For meetings: title (generate from topic), description (generate), date, time, duration (default 60)
    // For leads: name, company (use name if not given), email, phone, status, value
    // etc.
  },
  "reasoning": "Brief explanation of what you're doing",
  "generatedFields": ["list", "of", "fields", "you", "auto-generated"]
}

RULES:
1. **QUESTION vs COMMAND**: If it sounds like a question (ends with "?", "right?", uses "you know...", "do you see..."), treat it as a SEARCH or CHAT, not a CREATE action.
2. For search_task/search_lead: Extract the key name/keyword they're asking about into search_keyword.
3. Only use create_task when user explicitly says "create", "make", "add a task", etc.
4. For greetings ("hi", "hello", "thanks") use conversational_answer.
5. For chat/questions that need a thoughtful response but no database action, use chat intent.
6. If creating something: generate descriptions, assign to current user if no assignee, pick sensible due dates.
7. Be conversational and helpful - understand what the user MEANS, not just what they literally say.

RESPOND WITH VALID JSON ONLY.`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: fulfillmentPrompt }],
        response_format: { type: "json_object" },
        temperature: 0.3,
        max_tokens: 500,
      });

      let fulfillment = JSON.parse(response.choices[0].message.content || '{}');
      
      // RETRY LOGIC: If GPT returns chat/low confidence but message has action keywords, try again with force-execute
      if ((fulfillment.intent === 'chat' || !fulfillment.shouldExecute || fulfillment.confidence < 0.4) && hasAction) {
        console.log(`[ARIA] Detected action keyword "${actionType}" but GPT returned chat intent. Retrying with force-execute...`);
        
        // Determine the forced intent based on discovered entities and action type
        let forcedIntent = '';
        let forcedSlots: Record<string, any> = {};
        
        if (actionType === 'reassign') {
          if (discoveredEntities.recentlyMentionedTask || discoveredEntities.matchingTasks.length > 0) {
            const targetTask = discoveredEntities.recentlyMentionedTask || discoveredEntities.matchingTasks[0];
            forcedIntent = 'reassign_task';
            forcedSlots = { task_identifier: targetTask.title, new_assignee: 'AUTO' };
          } else if (discoveredEntities.recentlyMentionedLead || discoveredEntities.matchingLeads.length > 0) {
            const targetLead = discoveredEntities.recentlyMentionedLead || discoveredEntities.matchingLeads[0];
            forcedIntent = 'reassign_lead';
            forcedSlots = { lead_identifier: targetLead.name, new_owner: 'AUTO' };
          }
        } else if (actionType === 'reschedule' || actionType === 'update') {
          if (discoveredEntities.matchingMeetings.length > 0) {
            forcedIntent = 'update_meeting';
            forcedSlots = { meeting_identifier: discoveredEntities.matchingMeetings[0].title };
          } else if (discoveredEntities.matchingTasks.length > 0) {
            forcedIntent = 'update_task';
            forcedSlots = { task_identifier: discoveredEntities.matchingTasks[0].title };
          }
        }
        
        if (forcedIntent) {
          console.log(`[ARIA] Force-executing ${forcedIntent} with slots:`, forcedSlots);
          fulfillment = {
            intent: forcedIntent,
            confidence: 0.9,
            shouldExecute: true,
            slots: { ...forcedSlots, _originalMessage: message },
            reasoning: 'Detected action keyword with matching entity'
          };
        }
      }
      
      // Final fallback to chat if still no action
      if (fulfillment.intent === 'chat' || !fulfillment.shouldExecute || fulfillment.confidence < 0.4) {
        const chatResponse = await this.processAriaChat(context, message, conversationHistory);
        return {
          response: chatResponse.response,
          actionTaken: false,
          needsMoreInfo: false,
          visualData: chatResponse.visualElements,
        };
      }

      // Add original message to slots for fallback keyword matching
      const slotsWithMessage = {
        ...fulfillment.slots,
        _originalMessage: message
      };
      
      const result = await this.executeCommand(
        context,
        fulfillment.intent,
        slotsWithMessage
      );

      let responseMessage = result.message;
      if (result.success && fulfillment.generatedFields?.length > 0) {
        responseMessage += ` (I filled in: ${fulfillment.generatedFields.join(', ')})`;
      }

      await this.logAction(context, fulfillment.intent, 'command', `Executed: ${fulfillment.intent}`, {
        inputData: { userMessage: message, slots: fulfillment.slots },
        ariaReasoning: fulfillment.reasoning,
        outputData: { generatedFields: fulfillment.generatedFields },
      });

      return {
        response: responseMessage,
        actionTaken: result.success,
        entityCreated: result.entityCreated,
        needsMoreInfo: false,
        visualData: result.visualData,
      };

    } catch (error: any) {
      console.error('Universal command error:', error);
      const chatResponse = await this.processAriaChat(context, message, conversationHistory);
      return {
        response: chatResponse.response,
        actionTaken: false,
        needsMoreInfo: false,
      };
    }
  }

  /**
   * Auto-resolution: Validates pending alerts and approvals, closing those where the issue is resolved
   */
  async autoResolveStaleIssues(organizationId: string): Promise<{ resolvedAlerts: number; resolvedApprovals: number }> {
    let resolvedAlerts = 0;
    let resolvedApprovals = 0;

    try {
      // Get current org data for validation
      const orgUsers = await db.select({
        id: users.id,
        name: users.name
      })
        .from(users)
        .where(and(
          eq(users.organizationId, organizationId),
          eq(users.isActive, true)
        ));

      const employeeProfiles = await db.select()
        .from(ariaEmployeeProfiles)
        .where(eq(ariaEmployeeProfiles.organizationId, organizationId));

      const now = new Date();

      // Get all pending task reassignment approvals
      const pendingApprovals = await db.select()
        .from(ariaApprovalQueue)
        .where(and(
          eq(ariaApprovalQueue.organizationId, organizationId),
          eq(ariaApprovalQueue.status, 'pending'),
          eq(ariaApprovalQueue.requestType, 'task_reassignment')
        ));

      for (const approval of pendingApprovals) {
        // Check if the affected user still has high workload
        const affectedUserIds = approval.affectedUserIds || [];
        const primaryUserId = affectedUserIds[0];
        
        if (primaryUserId) {
          const profile = employeeProfiles.find(p => p.userId === primaryUserId);
          const currentWorkload = profile?.currentWorkload || 0;
          const availability = profile?.availabilityStatus;
          
          // If workload is now normal (<=10 tasks and not marked overloaded), auto-resolve
          if (currentWorkload <= 10 && availability !== 'overloaded') {
            const user = orgUsers.find(u => u.id === primaryUserId);
            await db.update(ariaApprovalQueue)
              .set({
                status: 'auto_resolved',
                resolvedAt: now,
                resolvedBy: 'system',
                resolutionNote: `Issue auto-resolved: ${user?.name || 'User'}'s workload is now ${currentWorkload} tasks (normal level).`
              })
              .where(eq(ariaApprovalQueue.id, approval.id));
            resolvedApprovals++;
            console.log(`[ARIA] Auto-resolved approval ${approval.id} - workload now normal for user ${primaryUserId}`);
          }
        }
      }

      // Get unread burnout risk alerts and validate them
      const pendingAlerts = await db.select()
        .from(ariaProactiveAlerts)
        .where(and(
          eq(ariaProactiveAlerts.organizationId, organizationId),
          eq(ariaProactiveAlerts.isRead, false),
          eq(ariaProactiveAlerts.alertType, 'burnout_risk')
        ));

      for (const alert of pendingAlerts) {
        const aboutUserId = alert.aboutUserId;
        if (aboutUserId) {
          const profile = employeeProfiles.find(p => p.userId === aboutUserId);
          const currentWorkload = profile?.currentWorkload || 0;
          const availability = profile?.availabilityStatus;
          
          // If workload is now normal, mark alert as resolved
          if (currentWorkload <= 10 && availability !== 'overloaded') {
            await db.update(ariaProactiveAlerts)
              .set({
                isRead: true,
                isActionable: false
              })
              .where(eq(ariaProactiveAlerts.id, alert.id));
            resolvedAlerts++;
            console.log(`[ARIA] Auto-resolved burnout alert ${alert.id} - workload now normal for user ${aboutUserId}`);
          }
        }
      }

      // Also check for overdue task alerts - if user no longer has overdue tasks, resolve
      const overdueAlerts = await db.select()
        .from(ariaProactiveAlerts)
        .where(and(
          eq(ariaProactiveAlerts.organizationId, organizationId),
          eq(ariaProactiveAlerts.isRead, false),
          eq(ariaProactiveAlerts.alertType, 'overdue_tasks')
        ));

      for (const alert of overdueAlerts) {
        const aboutUserId = alert.aboutUserId;
        if (aboutUserId) {
          // Check if user still has overdue tasks
          const overdueCount = await db.select({ count: count() })
            .from(tasks)
            .where(and(
              eq(tasks.assigneeId, aboutUserId),
              eq(tasks.status, 'Pending'),
              lte(tasks.dueDate, now)
            ));
          
          if (overdueCount[0]?.count === 0) {
            await db.update(ariaProactiveAlerts)
              .set({
                isRead: true,
                isActionable: false
              })
              .where(eq(ariaProactiveAlerts.id, alert.id));
            resolvedAlerts++;
            console.log(`[ARIA] Auto-resolved overdue alert ${alert.id} - no more overdue tasks for user ${aboutUserId}`);
          }
        }
      }

      if (resolvedAlerts > 0 || resolvedApprovals > 0) {
        console.log(`[ARIA] Auto-resolution complete: ${resolvedAlerts} alerts, ${resolvedApprovals} approvals resolved`);
      }

    } catch (error) {
      console.error('[ARIA] Auto-resolution error:', error);
    }

    return { resolvedAlerts, resolvedApprovals };
  }

  async runProactiveScan(organizationId: string): Promise<{
    alerts: Array<{ type: string; severity: string; message: string; targetUserId?: string; data?: any }>;
    emailsSent: number;
    autoResolved?: { alerts: number; approvals: number };
  }> {
    const alerts: Array<{ type: string; severity: string; message: string; targetUserId?: string; data?: any }> = [];
    let emailsSent = 0;
    let autoResolvedResult = { resolvedAlerts: 0, resolvedApprovals: 0 };

    try {
      // FIRST: Auto-resolve any issues that have been fixed since last scan
      autoResolvedResult = await this.autoResolveStaleIssues(organizationId);
      
      const now = new Date();
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const hourFromNow = new Date(now.getTime() + 60 * 60 * 1000);

      const orgUsers = await db.select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        lastLogin: users.lastLogin
      })
        .from(users)
        .where(and(
          eq(users.organizationId, organizationId),
          eq(users.isActive, true)
        ));

      const employeeProfiles = await db.select()
        .from(ariaEmployeeProfiles)
        .where(eq(ariaEmployeeProfiles.organizationId, organizationId));

      for (const profile of employeeProfiles) {
        const user = orgUsers.find(u => u.id === profile.userId);
        if (!user) continue;

        const workload = profile.currentWorkload || 0;
        const availability = profile.availabilityStatus;
        const isOverloaded = workload > 10 || availability === 'overloaded';
        
        if (isOverloaded) {
          alerts.push({
            type: 'burnout_risk',
            severity: 'high',
            message: `${user.name} appears overloaded with ${workload} active tasks. Consider redistributing some work.`,
            targetUserId: user.id,
            data: { workload, availability }
          });

          const context: AriaContext = { userId: user.id, organizationId, userRole: user.role };
          await this.createProactiveAlert(
            context,
            user.id,
            'burnout_risk',
            'wellness',
            'critical',
            'Workload Overload Detected',
            `${user.name} has ${workload} active tasks and appears overloaded. Consider redistributing work or checking in with them.`,
            'Schedule a wellness check-in meeting',
            { workload, availability, userId: user.id }
          );
        }
      }

      const overdueTasks = await db.select({
        id: tasks.id,
        title: tasks.title,
        assigneeId: tasks.assigneeId,
        dueDate: tasks.dueDate,
        assignerId: tasks.assignerId
      })
        .from(tasks)
        .innerJoin(users, eq(tasks.assignerId, users.id))
        .where(and(
          eq(users.organizationId, organizationId),
          eq(tasks.status, 'Pending'),
          lte(tasks.dueDate, now)
        ));

      if (overdueTasks.length > 0) {
        const assigneeMap: Record<string, number> = {};
        for (const task of overdueTasks) {
          if (task.assigneeId) {
            assigneeMap[task.assigneeId] = (assigneeMap[task.assigneeId] || 0) + 1;
          }
        }

        for (const [assigneeId, count] of Object.entries(assigneeMap)) {
          const assignee = orgUsers.find(u => u.id === assigneeId);
          if (assignee && count >= 3) {
            alerts.push({
              type: 'overdue_tasks',
              severity: 'high',
              message: `${assignee.name} has ${count} overdue tasks that need attention.`,
              targetUserId: assigneeId,
              data: { overdueCount: count }
            });

            try {
              await this.sendOverdueTasksReminderEmail(assignee.email, assignee.name, count);
              emailsSent++;
            } catch (e) {
              console.error(`Failed to send overdue reminder to ${assignee.email}`);
            }
          }
        }
      }

      const upcomingMeetings = await db.select({
        id: meetings.id,
        title: meetings.title,
        startTime: meetings.startTime,
        organizerId: meetings.organizerId
      })
        .from(meetings)
        .where(and(
          eq(meetings.organizationId, organizationId),
          gte(meetings.startTime, now),
          lte(meetings.startTime, hourFromNow)
        ));

      for (const meeting of upcomingMeetings) {
        const organizer = orgUsers.find(u => u.id === meeting.organizerId);
        if (organizer) {
          try {
            await this.sendMeetingReminderEmail(organizer.email, organizer.name, meeting.title, meeting.startTime);
            emailsSent++;
          } catch (e) {
            console.error(`Failed to send meeting reminder to ${organizer.email}`);
          }
        }

        const attendees = await db.select({ userId: meetingAttendees.userId })
          .from(meetingAttendees)
          .where(and(
            eq(meetingAttendees.meetingId, meeting.id),
            sql`${meetingAttendees.userId} IS NOT NULL`
          ))
          .limit(10);

        for (const attendee of attendees) {
          if (attendee.userId) {
            const participant = orgUsers.find(u => u.id === attendee.userId);
            if (participant) {
              try {
                await this.sendMeetingReminderEmail(participant.email, participant.name, meeting.title, meeting.startTime);
                emailsSent++;
              } catch (e) {
                console.error(`Failed to send meeting reminder to ${participant.email}`);
              }
            }
          }
        }
      }

      // POST-MEETING FOLLOW-UP: Detect recently completed meetings and create follow-up prompts
      const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
      const recentlyEndedMeetings = await db.select({
        id: meetings.id,
        title: meetings.title,
        endTime: meetings.endTime,
        organizerId: meetings.organizerId,
        status: meetings.status,
      })
        .from(meetings)
        .where(and(
          eq(meetings.organizationId, organizationId),
          eq(meetings.status, 'scheduled'),
          isNotNull(meetings.endTime), // Guard: only process meetings with valid endTime
          lte(meetings.endTime, now),
          gte(meetings.endTime, twoHoursAgo)
        ));

      for (const meeting of recentlyEndedMeetings) {
        // Get all attendees for this meeting
        const attendeeList = await db.select({
          userId: meetingAttendees.userId,
          externalName: meetingAttendees.externalName,
        })
          .from(meetingAttendees)
          .where(eq(meetingAttendees.meetingId, meeting.id));

        // Create follow-up prompt for each internal attendee
        for (const attendee of attendeeList) {
          if (attendee.userId) {
            const user = orgUsers.find(u => u.id === attendee.userId);
            if (user) {
              // Create a post-meeting follow-up alert
              const context: AriaContext = { userId: user.id, organizationId, userRole: user.role };
              await this.createProactiveAlert(
                context,
                user.id,
                'meeting_follow_up',
                'meetings',
                'info',
                `How was your meeting?`,
                `Your meeting "${meeting.title}" just ended. Any notes or action items to capture? I can help you create follow-up tasks or document key decisions.`,
                'Share meeting notes with ARIA',
                { meetingId: meeting.id, meetingTitle: meeting.title }
              );
              
              alerts.push({
                type: 'meeting_follow_up',
                severity: 'info',
                message: `Post-meeting follow-up prompt sent to ${user.name} for "${meeting.title}"`,
                targetUserId: user.id,
                data: { meetingId: meeting.id, meetingTitle: meeting.title }
              });
            }
          }
        }

        // Also prompt the organizer
        if (meeting.organizerId) {
          const organizer = orgUsers.find(u => u.id === meeting.organizerId);
          if (organizer) {
            const context: AriaContext = { userId: organizer.id, organizationId, userRole: organizer.role };
            await this.createProactiveAlert(
              context,
              organizer.id,
              'meeting_follow_up',
              'meetings',
              'info',
              `Meeting "${meeting.title}" complete`,
              `Your meeting just ended. Would you like to capture action items, send follow-up notes to attendees, or schedule a follow-up meeting?`,
              'Create follow-up tasks from meeting',
              { meetingId: meeting.id, meetingTitle: meeting.title, isOrganizer: true }
            );
          }
        }

        // Mark meeting as completed
        await db.update(meetings)
          .set({ status: 'completed' })
          .where(eq(meetings.id, meeting.id));
      }

      const coldLeads = await db.select({
        id: clients.id,
        name: clients.name,
        assignedUserId: clients.assignedUserId,
        updatedAt: clients.updatedAt
      })
        .from(clients)
        .where(and(
          eq(clients.organizationId, organizationId),
          eq(clients.status, 'active'),
          lte(clients.updatedAt, weekAgo)
        ));

      if (coldLeads.length > 5) {
        alerts.push({
          type: 'cold_leads',
          severity: 'medium',
          message: `${coldLeads.length} leads haven't been contacted in over a week and may be going cold.`,
          data: { coldLeadCount: coldLeads.length }
        });
      }

      // Inactivity check: 48 hours since last login, max 1 email per 48 hours
      const INACTIVITY_THRESHOLD_MS = 48 * 60 * 60 * 1000; // 48 hours
      const inactiveUsers = orgUsers.filter(u => {
        if (!u.lastLogin) return true;
        const lastLogin = new Date(u.lastLogin);
        return (now.getTime() - lastLogin.getTime()) > INACTIVITY_THRESHOLD_MS;
      });

      for (const inactiveUser of inactiveUsers.slice(0, 5)) {
        try {
          // Check if user wants email notifications
          const wantsEmail = await shouldSendEmail(inactiveUser.id);
          if (!wantsEmail) {
            console.log(`[ARIA] User ${inactiveUser.email} prefers Telegram-only notifications, skipping email`);
            continue;
          }
          
          // Check if we already sent an inactivity email in the last 48 hours
          const profile = await db.select()
            .from(userProfiles)
            .where(eq(userProfiles.userId, inactiveUser.id))
            .limit(1);
          
          const preferences = (profile[0]?.preferences as Record<string, any>) || {};
          const lastInactivityEmail = preferences.lastInactivityEmailSent;
          
          if (lastInactivityEmail) {
            const lastSent = new Date(lastInactivityEmail);
            const hoursSinceLastEmail = (now.getTime() - lastSent.getTime()) / (60 * 60 * 1000);
            if (hoursSinceLastEmail < 48) {
              console.log(`[ARIA] Skipping inactivity email for ${inactiveUser.email} - already sent ${hoursSinceLastEmail.toFixed(1)}h ago`);
              continue; // Skip, already sent recently
            }
          }
          
          await this.sendInactivityReminderEmail(inactiveUser.email, inactiveUser.name);
          emailsSent++;
          
          // Update the lastInactivityEmailSent timestamp
          const updatedPrefs = { ...preferences, lastInactivityEmailSent: now.toISOString() };
          if (profile[0]) {
            await db.update(userProfiles)
              .set({ preferences: updatedPrefs, updatedAt: now })
              .where(eq(userProfiles.userId, inactiveUser.id));
          } else {
            // Create profile if it doesn't exist
            await db.insert(userProfiles).values({
              userId: inactiveUser.id,
              organizationId: organizationId,
              preferences: updatedPrefs
            });
          }
          
        } catch (e) {
          console.error(`Failed to send inactivity reminder to ${inactiveUser.email}`, e);
        }
      }

      console.log(`[ARIA Proactive Scan] Org ${organizationId}: ${alerts.length} new alerts, ${emailsSent} emails sent, auto-resolved: ${autoResolvedResult.resolvedAlerts} alerts + ${autoResolvedResult.resolvedApprovals} approvals`);

    } catch (error) {
      console.error('Proactive scan error:', error);
    }

    return { 
      alerts, 
      emailsSent, 
      autoResolved: { 
        alerts: autoResolvedResult.resolvedAlerts, 
        approvals: autoResolvedResult.resolvedApprovals 
      } 
    };
  }

  private async sendMeetingReminderEmail(
    email: string,
    name: string,
    meetingTitle: string,
    meetingTime: Date
  ): Promise<boolean> {
    const timeStr = meetingTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: white; padding: 25px; border-radius: 10px 10px 0 0; text-align: center;">
          <h2 style="margin: 0; font-size: 20px;">⏰ Meeting Starting Soon!</h2>
        </div>
        <div style="background: #f8fafc; padding: 25px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
          <p style="font-size: 16px; color: #1e293b; margin: 0 0 15px;">Hi ${name},</p>
          <p style="font-size: 16px; color: #475569;">Your meeting <strong>"${meetingTitle}"</strong> is starting in less than an hour at <strong>${timeStr}</strong>.</p>
          <div style="text-align: center; margin: 25px 0;">
            <a href="https://app.teamitsuite.com/calendar" style="display: inline-block; background: #2563eb; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">
              View Meeting Details
            </a>
          </div>
        </div>
      </div>
    `;

    return sendEmail({
      to: email,
      from: `Al Basel Real Estate Brokers <noreply@${process.env.MAILGUN_DOMAIN || 'teamitsuite.com'}>`,
      subject: `⏰ Reminder: "${meetingTitle}" starting soon`,
      html,
      text: `Hi ${name}, Your meeting "${meetingTitle}" is starting soon at ${timeStr}. Don't forget to join!`
    });
  }

  private async sendOverdueTasksReminderEmail(
    email: string,
    name: string,
    overdueCount: number
  ): Promise<boolean> {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%); color: white; padding: 25px; border-radius: 10px 10px 0 0; text-align: center;">
          <h2 style="margin: 0; font-size: 20px;">⚠️ Overdue Tasks Need Attention</h2>
        </div>
        <div style="background: #f8fafc; padding: 25px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
          <p style="font-size: 16px; color: #1e293b; margin: 0 0 15px;">Hi ${name},</p>
          <p style="font-size: 16px; color: #475569;">You have <strong style="color: #dc2626;">${overdueCount} overdue task${overdueCount > 1 ? 's' : ''}</strong> that need your attention.</p>
          <p style="font-size: 14px; color: #64748b;">Please review and update these tasks or reach out to your manager if you need help prioritizing.</p>
          <div style="text-align: center; margin: 25px 0;">
            <a href="https://app.teamitsuite.com/tasks" style="display: inline-block; background: #dc2626; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">
              View My Tasks
            </a>
          </div>
        </div>
      </div>
    `;

    return sendEmail({
      to: email,
      from: `Al Basel Real Estate Brokers <noreply@${process.env.MAILGUN_DOMAIN || 'teamitsuite.com'}>`,
      subject: `⚠️ ${overdueCount} Overdue Task${overdueCount > 1 ? 's' : ''} Need Your Attention`,
      html,
      text: `Hi ${name}, You have ${overdueCount} overdue task(s) that need your attention. Please log in to review them.`
    });
  }

  private async sendInactivityReminderEmail(
    email: string,
    name: string
  ): Promise<boolean> {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%); color: white; padding: 25px; border-radius: 10px 10px 0 0; text-align: center;">
          <h2 style="margin: 0; font-size: 20px;">👋 We Miss You!</h2>
        </div>
        <div style="background: #f8fafc; padding: 25px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
          <p style="font-size: 16px; color: #1e293b; margin: 0 0 15px;">Hi ${name},</p>
          <p style="font-size: 16px; color: #475569;">We noticed you haven't logged in for a few days. Your team might have updates waiting for you!</p>
          <p style="font-size: 14px; color: #64748b;">Check in to see new tasks, messages, and team activities.</p>
          <div style="text-align: center; margin: 25px 0;">
            <a href="https://app.teamitsuite.com/dashboard" style="display: inline-block; background: #7c3aed; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">
              Check In Now
            </a>
          </div>
        </div>
      </div>
    `;

    return sendEmail({
      to: email,
      from: `Al Basel Real Estate Brokers <noreply@${process.env.MAILGUN_DOMAIN || 'teamitsuite.com'}>`,
      subject: `👋 Your Team Misses You - Check In Today!`,
      html,
      text: `Hi ${name}, We noticed you haven't logged in for a few days. Check in to see updates from your team!`
    });
  }

  async sendApprovalRequestEmail(
    managerEmail: string,
    managerName: string,
    requesterName: string,
    actionType: string,
    details: string
  ): Promise<boolean> {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: white; padding: 25px; border-radius: 10px 10px 0 0; text-align: center;">
          <h2 style="margin: 0; font-size: 20px;">🔔 Approval Request</h2>
        </div>
        <div style="background: #f8fafc; padding: 25px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
          <p style="font-size: 16px; color: #1e293b; margin: 0 0 15px;">Hi ${managerName},</p>
          <p style="font-size: 16px; color: #475569;"><strong>${requesterName}</strong> has requested your approval for:</p>
          <div style="background: white; border-radius: 8px; padding: 20px; border-left: 4px solid #f59e0b; margin: 20px 0;">
            <p style="color: #1e293b; margin: 0; font-weight: bold;">${actionType}</p>
            <p style="color: #64748b; margin: 10px 0 0; font-size: 14px;">${details}</p>
          </div>
          <div style="text-align: center; margin: 25px 0;">
            <a href="https://app.teamitsuite.com/dashboard" style="display: inline-block; background: #f59e0b; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">
              Review Request
            </a>
          </div>
        </div>
      </div>
    `;

    return sendEmail({
      to: managerEmail,
      from: `Al Basel Real Estate Brokers <noreply@${process.env.MAILGUN_DOMAIN || 'teamitsuite.com'}>`,
      subject: `🔔 Approval Needed: ${actionType} from ${requesterName}`,
      html,
      text: `Hi ${managerName}, ${requesterName} has requested your approval for: ${actionType}. ${details}. Please log in to review.`
    });
  }

  // =====================================================
  // AUTONOMOUS MANAGER ACTIONS (AI-POWERED)
  // =====================================================

  /**
   * AUTONOMOUS ACTION 1: AI-Powered Task Redistribution
   * Uses ARIA's intelligence to analyze workload, skills, past performance, and work patterns
   * to intelligently detect overload AND match tasks to the BEST person (not just anyone with capacity)
   */
  async detectAndProposeTaskReassignment(organizationId: string): Promise<{
    proposalsCreated: number;
    overloadedUsers: string[];
  }> {
    let proposalsCreated = 0;
    const overloadedUsers: string[] = [];

    try {
      // Get all active users with their data
      const orgUsers = await db.select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        jobTitle: users.jobTitle,
        departmentId: users.departmentId,
        branchId: users.branchId
      })
        .from(users)
        .where(and(
          eq(users.organizationId, organizationId),
          eq(users.isActive, true)
        ));

      if (orgUsers.length < 2) return { proposalsCreated: 0, overloadedUsers: [] };

      // Get employee profiles with skills, strengths, and work patterns
      const employeeProfiles = await db.select()
        .from(ariaEmployeeProfiles)
        .where(eq(ariaEmployeeProfiles.organizationId, organizationId));

      // Build comprehensive user data
      const userWorkloadData: Record<string, {
        user: typeof orgUsers[0];
        tasks: any[];
        pendingCount: number;
        inProgressCount: number;
        overdueCount: number;
        totalWorkload: number;
        skills: string[];
        strengths: string[];
        avgCompletionTime: number;
        availabilityStatus: string;
        pastTaskTypes: string[];
        qualityScore: number;
      }> = {};

      for (const user of orgUsers) {
        // Get user's active tasks
        const userTasks = await db.select()
          .from(tasks)
          .where(and(
            eq(tasks.assigneeId, user.id),
            or(
              eq(tasks.status, 'Pending'),
              eq(tasks.status, 'In Progress'),
              eq(tasks.status, 'Todo')
            )
          ));

        // Get user's completed tasks for quality analysis
        const completedTasks = await db.select()
          .from(tasks)
          .where(and(
            eq(tasks.assigneeId, user.id),
            eq(tasks.status, 'Completed')
          ))
          .orderBy(desc(tasks.completedAt))
          .limit(20);

        const now = new Date();
        const pendingCount = userTasks.filter(t => t.status === 'Pending' || t.status === 'Todo').length;
        const inProgressCount = userTasks.filter(t => t.status === 'In Progress').length;
        const overdueCount = userTasks.filter(t => t.dueDate && new Date(t.dueDate) < now).length;

        // Get employee profile data
        const profile = employeeProfiles.find(p => p.userId === user.id);
        let skills: string[] = [];
        let strengths: string[] = [];
        
        if (profile?.skills) {
          try {
            const skillsData = typeof profile.skills === 'string' ? JSON.parse(profile.skills) : profile.skills;
            if (Array.isArray(skillsData)) {
              skills = skillsData.map((s: any) => {
                if (typeof s === 'string') return s;
                if (s && typeof s === 'object') return String(s.name || s.skill || s.label || '');
                return '';
              }).filter(Boolean).slice(0, 10);
            }
          } catch { skills = []; }
        }
        
        if (profile?.strengths) {
          try {
            const strengthsData = typeof profile.strengths === 'string' ? JSON.parse(profile.strengths) : profile.strengths;
            if (Array.isArray(strengthsData)) {
              strengths = strengthsData.map((s: any) => {
                if (typeof s === 'string') return s;
                if (s && typeof s === 'object') return String(s.name || s.strength || '');
                return '';
              }).filter(Boolean).slice(0, 10);
            }
          } catch { strengths = []; }
        }

        // Calculate quality score from past ratings
        const ratedTasks = completedTasks.filter(t => t.rating);
        const qualityScore = ratedTasks.length > 0 
          ? ratedTasks.reduce((sum, t) => sum + (t.rating || 0), 0) / ratedTasks.length 
          : 3.5;

        // Get past task types for matching
        const pastTaskTypes = [...new Set(completedTasks.map(t => t.type).filter(Boolean))];

        userWorkloadData[user.id] = {
          user,
          tasks: userTasks,
          pendingCount,
          inProgressCount,
          overdueCount,
          totalWorkload: pendingCount + inProgressCount,
          skills,
          strengths,
          avgCompletionTime: Number(profile?.avgCompletionTime) || 0,
          availabilityStatus: profile?.availabilityStatus || 'available',
          pastTaskTypes,
          qualityScore
        };
      }

      // Calculate team average workload
      const workloadValues = Object.values(userWorkloadData).map(d => d.totalWorkload);
      const avgWorkload = workloadValues.reduce((a, b) => a + b, 0) / workloadValues.length;

      // Identify users who need intervention (AI will analyze deeper)
      const usersNeedingAnalysis = Object.values(userWorkloadData).filter(data => {
        const hasHighWorkload = data.totalWorkload > avgWorkload * 1.5 || data.totalWorkload > 8;
        const hasOverdue = data.overdueCount > 2;
        const isOverloaded = data.availabilityStatus === 'overloaded';
        return (hasHighWorkload || hasOverdue || isOverloaded) && 
               ['Employee', 'Intern', 'Coordinator'].includes(data.user.role);
      });

      if (usersNeedingAnalysis.length === 0) {
        console.log('[ARIA AI] No users needing workload intervention');
        return { proposalsCreated: 0, overloadedUsers: [] };
      }

      // For each user needing analysis, use AI to intelligently analyze and propose redistribution
      for (const overloadedData of usersNeedingAnalysis) {
        const userId = overloadedData.user.id;
        overloadedUsers.push(overloadedData.user.name);

        // Get potential recipients (same org, not overloaded)
        const potentialRecipients = Object.values(userWorkloadData)
          .filter(r => 
            r.user.id !== userId &&
            r.totalWorkload < avgWorkload * 1.2 &&
            r.availabilityStatus !== 'overloaded' &&
            ['Employee', 'Intern'].includes(r.user.role)
          );

        if (potentialRecipients.length === 0) continue;
        if (overloadedData.tasks.length === 0) continue;

        // Prepare data for ARIA AI analysis
        const aiAnalysisPrompt = `You are Amani, an intelligent workload balancer. Analyze this situation and recommend the best task redistributions.

OVERLOADED EMPLOYEE:
Name: ${overloadedData.user.name}
Role: ${overloadedData.user.jobTitle || overloadedData.user.role}
Current workload: ${overloadedData.totalWorkload} tasks (${overloadedData.overdueCount} overdue)
Skills: ${overloadedData.skills.join(', ') || 'Not specified'}
Strengths: ${overloadedData.strengths.join(', ') || 'Not specified'}

THEIR PENDING TASKS (select which to redistribute):
${overloadedData.tasks.slice(0, 10).map((t, i) => 
  `${i + 1}. "${t.title}" - Priority: ${t.priority}, Type: ${t.type || 'operations'}, Due: ${t.dueDate ? new Date(t.dueDate).toLocaleDateString() : 'No date'}`
).join('\n')}

AVAILABLE TEAM MEMBERS (match tasks based on skills, workload, and fit):
${potentialRecipients.slice(0, 6).map((r, i) => 
  `${i + 1}. ${r.user.name} (${r.user.jobTitle || r.user.role})
   - Current workload: ${r.totalWorkload} tasks
   - Skills: ${r.skills.join(', ') || 'General'}
   - Strengths: ${r.strengths.join(', ') || 'Not specified'}
   - Past task types: ${r.pastTaskTypes.join(', ') || 'Various'}
   - Quality score: ${r.qualityScore.toFixed(1)}/5`
).join('\n\n')}

INSTRUCTIONS:
1. Select 2-4 tasks that make sense to redistribute (don't move critical tasks close to deadline)
2. Match each task to the BEST person based on skills, past experience, and current capacity
3. Explain why each match is good (skill fit, experience, availability)
4. Provide an overall assessment of why this redistribution will help

Return JSON:
{
  "shouldRedistribute": true/false,
  "urgencyLevel": "high" | "normal" | "low",
  "redistributions": [
    {
      "taskIndex": 1-based index from task list,
      "taskTitle": "task title",
      "toRecipientIndex": 1-based index from team members list,
      "toRecipientName": "name",
      "matchReason": "Brief reason why this person is best for this task",
      "confidenceScore": 0.0-1.0
    }
  ],
  "overallReasoning": "Paragraph explaining the redistribution strategy",
  "deadlineRiskAssessment": "Brief assessment of missed deadline risk if we don't intervene"
}`;

        try {
          const aiResponse = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [
              { role: "system", content: "You are Amani, an intelligent virtual manager that understands people, their skills, work patterns, and how to create balanced teams. Make smart decisions based on who is BEST for each task, not just who has capacity." },
              { role: "user", content: aiAnalysisPrompt }
            ],
            response_format: { type: "json_object" },
            temperature: 0.3,
            max_tokens: 800
          });

          const aiResult = JSON.parse(aiResponse.choices[0].message.content || '{}');

          if (!aiResult.shouldRedistribute || !aiResult.redistributions?.length) {
            console.log(`[ARIA AI] Decided not to redistribute for ${overloadedData.user.name}`);
            continue;
          }

          // Build the redistribution proposals based on AI recommendations
          const proposedReassignments: Array<{
            taskId: string;
            taskTitle: string;
            fromUserId: string;
            fromUserName: string;
            toUserId: string;
            toUserName: string;
            matchReason: string;
            confidenceScore: number;
          }> = [];

          for (const redistribution of aiResult.redistributions) {
            const taskIdx = (redistribution.taskIndex || 1) - 1;
            const recipientIdx = (redistribution.toRecipientIndex || 1) - 1;
            
            const task = overloadedData.tasks[taskIdx];
            const recipient = potentialRecipients[recipientIdx];
            
            if (!task || !recipient) continue;

            proposedReassignments.push({
              taskId: task.id,
              taskTitle: task.title,
              fromUserId: userId,
              fromUserName: overloadedData.user.name,
              toUserId: recipient.user.id,
              toUserName: recipient.user.name,
              matchReason: redistribution.matchReason || 'AI-recommended match',
              confidenceScore: redistribution.confidenceScore || 0.8
            });
          }

          if (proposedReassignments.length === 0) continue;

          // Find manager to approve
          const managers = orgUsers.filter(u => 
            ['Admin', 'Branch Manager', 'Coordinator'].includes(u.role) &&
            (u.departmentId === overloadedData.user.departmentId || 
             u.branchId === overloadedData.user.branchId || 
             u.role === 'Admin')
          );
          
          const approver = managers[0];
          if (!approver) continue;

          // DEDUPLICATION: Check if a similar pending approval already exists for this user
          const existingApproval = await db.select()
            .from(ariaApprovalQueue)
            .where(and(
              eq(ariaApprovalQueue.organizationId, organizationId),
              eq(ariaApprovalQueue.requestType, 'task_reassignment'),
              eq(ariaApprovalQueue.status, 'pending'),
              sql`${userId} = ANY(${ariaApprovalQueue.affectedUserIds})`
            ))
            .limit(1);

          if (existingApproval.length > 0) {
            console.log(`[ARIA] Skipping duplicate Smart Redistribution for user ${overloadedData.user.name}`);
            continue;
          }

          // Create approval request with AI-powered reasoning
          await db.insert(ariaApprovalQueue).values({
            organizationId,
            requestedForId: approver.id,
            requestedForRole: approver.role,
            requestType: 'task_reassignment',
            title: `Smart Redistribution: ${proposedReassignments.length} task(s) from ${overloadedData.user.name}`,
            description: aiResult.deadlineRiskAssessment || `${overloadedData.user.name} has ${overloadedData.totalWorkload} tasks (${overloadedData.overdueCount} overdue). ARIA analyzed skills and workload to find the best matches.`,
            urgency: aiResult.urgencyLevel || (overloadedData.overdueCount > 3 ? 'high' : 'normal'),
            proposedAction: {
              type: 'task_reassignment',
              reassignments: proposedReassignments
            },
            ariaReasoning: aiResult.overallReasoning || `AI-powered analysis: Redistributing ${proposedReassignments.length} tasks based on skill matching and workload balance.`,
            affectedUserIds: [userId, ...proposedReassignments.map(r => r.toUserId)],
            previewData: {
              overloadedUser: { 
                name: overloadedData.user.name, 
                taskCount: overloadedData.totalWorkload, 
                overdueCount: overloadedData.overdueCount,
                skills: overloadedData.skills.slice(0, 5)
              },
              proposedRecipients: proposedReassignments.map(r => ({
                name: r.toUserName,
                matchReason: r.matchReason,
                confidenceScore: r.confidenceScore
              })),
              tasksToMove: proposedReassignments.map(r => ({
                title: r.taskTitle,
                toName: r.toUserName,
                reason: r.matchReason
              })),
              aiAnalysis: {
                urgency: aiResult.urgencyLevel,
                deadlineRisk: aiResult.deadlineRiskAssessment
              }
            },
            status: 'pending',
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
          });

          proposalsCreated++;

          // Notify manager with AI reasoning
          try {
            await this.sendApprovalRequestEmail(
              approver.email,
              approver.name,
              'ARIA Virtual Manager',
              'Smart Task Redistribution',
              `${overloadedData.user.name} needs help - ${overloadedData.totalWorkload} tasks, ${overloadedData.overdueCount} overdue. ARIA found ${proposedReassignments.length} smart matches based on skills and availability.`
            );
          } catch (e) {
            console.error('Failed to send approval email:', e);
          }

        } catch (aiError) {
          console.error(`[ARIA AI] Analysis failed for ${overloadedData.user.name}:`, aiError);
          // Continue to next user
        }
      }

      console.log(`[ARIA AI Autonomous] Task redistribution: ${proposalsCreated} AI-powered proposals for ${overloadedUsers.length} users`);

    } catch (error) {
      console.error('AI task reassignment detection error:', error);
    }

    return { proposalsCreated, overloadedUsers };
  }

  /**
   * AUTONOMOUS ACTION 2: Launch pulse surveys when morale dips
   * Detects low team morale and automatically creates/deploys pulse surveys
   */
  async detectAndLaunchMoraleSurvey(organizationId: string): Promise<{
    surveysLaunched: number;
    teamsAffected: string[];
  }> {
    let surveysLaunched = 0;
    const teamsAffected: string[] = [];

    try {
      // Get all departments
      const orgDepartments = await db.select()
        .from(departments)
        .where(eq(departments.organizationId, organizationId));

      for (const dept of orgDepartments) {
        // Get users in this department
        const deptUsers = await db.select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role
        })
          .from(users)
          .where(and(
            eq(users.departmentId, dept.id),
            eq(users.isActive, true)
          ));

        if (deptUsers.length < 2) continue;

        // Calculate morale signals for this department
        let moraleScore = 100;
        const signals: string[] = [];

        // Signal 1: Burnout flags from employee profiles
        const deptProfiles = await db.select()
          .from(ariaEmployeeProfiles)
          .where(and(
            eq(ariaEmployeeProfiles.organizationId, organizationId),
            inArray(ariaEmployeeProfiles.userId, deptUsers.map(u => u.id))
          ));

        const burnoutCount = deptProfiles.filter(p => 
          p.availabilityStatus === 'overloaded' || (p.currentWorkload && p.currentWorkload > 10)
        ).length;
        
        if (burnoutCount > 0) {
          moraleScore -= burnoutCount * 10;
          signals.push(`${burnoutCount} team member(s) showing burnout signs`);
        }

        // Signal 2: Anonymous complaints in last 30 days
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const recentComplaints = await db.select({ count: count() })
          .from(anonymousReports)
          .where(and(
            eq(anonymousReports.organizationId, organizationId),
            gte(anonymousReports.createdAt, thirtyDaysAgo)
          ));

        const complaintCount = recentComplaints[0]?.count || 0;
        if (complaintCount > 3) {
          moraleScore -= complaintCount * 5;
          signals.push(`${complaintCount} anonymous reports filed recently`);
        }

        // Signal 3: Task completion rate dropping
        const deptTasks = await db.select()
          .from(tasks)
          .where(and(
            inArray(tasks.assigneeId, deptUsers.map(u => u.id)),
            gte(tasks.createdAt, thirtyDaysAgo)
          ));

        const completedTasks = deptTasks.filter(t => t.status === 'Completed' || t.status === 'Done').length;
        const completionRate = deptTasks.length > 0 ? completedTasks / deptTasks.length : 1;
        
        if (completionRate < 0.5) {
          moraleScore -= 20;
          signals.push(`Low task completion rate (${Math.round(completionRate * 100)}%)`);
        }

        // Signal 4: Overdue tasks piling up
        const now = new Date();
        const overdueTasks = deptTasks.filter(t => 
          t.dueDate && new Date(t.dueDate) < now && 
          t.status !== 'Completed' && t.status !== 'Done'
        );
        
        if (overdueTasks.length > deptUsers.length * 2) {
          moraleScore -= 15;
          signals.push(`${overdueTasks.length} overdue tasks across team`);
        }

        // Check if morale is low enough to warrant a survey
        if (moraleScore < 60 && signals.length >= 2) {
          teamsAffected.push(dept.name);

          // Check if we already sent a survey recently
          const recentSurvey = await db.select()
            .from(ariaSurveys)
            .where(and(
              eq(ariaSurveys.organizationId, organizationId),
              eq(ariaSurveys.surveyType, 'pulse'),
              gte(ariaSurveys.createdAt, new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)) // 2 weeks
            ))
            .limit(1);

          if (recentSurvey.length > 0) {
            console.log(`[ARIA] Skipping pulse survey for ${dept.name} - one was sent recently`);
            continue;
          }

          // Create and launch pulse survey
          const surveyQuestions = [
            {
              id: '1',
              question: 'How would you rate your overall job satisfaction this week?',
              type: 'rating',
              options: ['1', '2', '3', '4', '5'],
              required: true
            },
            {
              id: '2',
              question: 'Do you feel you have the support you need to do your job effectively?',
              type: 'rating',
              options: ['1', '2', '3', '4', '5'],
              required: true
            },
            {
              id: '3',
              question: 'How manageable is your current workload?',
              type: 'choice',
              options: ['Too light', 'Just right', 'Slightly heavy', 'Overwhelming'],
              required: true
            },
            {
              id: '4',
              question: 'Is there anything we can do to better support you? (Optional)',
              type: 'text',
              required: false
            }
          ];

          const [survey] = await db.insert(ariaSurveys).values({
            organizationId,
            title: `${dept.name} Team Wellness Check`,
            description: 'A quick 2-minute check-in to understand how the team is doing.',
            purpose: `ARIA detected low morale signals: ${signals.join(', ')}`,
            surveyType: 'pulse',
            questions: surveyQuestions,
            targetAudience: 'department',
            targetDepartments: [dept.id],
            targetUserIds: deptUsers.map(u => u.id),
            isAnonymous: true,
            status: 'active',
            startDate: new Date(),
            endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
          }).returning();

          // Send survey emails to team members
          for (const user of deptUsers) {
            try {
              await this.sendPulseSurveyEmail(user.email, user.name, dept.name, survey.id);
            } catch (e) {
              console.error(`Failed to send survey email to ${user.email}:`, e);
            }
          }

          // Log the action
          const context: AriaContext = { userId: deptUsers[0].id, organizationId, userRole: 'system' };
          await this.logAction(context, 'survey_deployed', 'surveys', `Auto-deployed wellness survey to ${dept.name}`, {
            inputData: { moraleScore, signals },
            outputData: { surveyId: survey.id, recipientCount: deptUsers.length },
            ariaReasoning: `Morale score of ${moraleScore}/100 with ${signals.length} warning signals triggered automatic wellness survey.`,
            wasAutomatic: true
          });

          surveysLaunched++;
        }
      }

      console.log(`[ARIA Autonomous] Morale surveys: ${surveysLaunched} launched for ${teamsAffected.length} teams`);

    } catch (error) {
      console.error('Morale survey detection error:', error);
    }

    return { surveysLaunched, teamsAffected };
  }

  /**
   * Send pulse survey email
   */
  private async sendPulseSurveyEmail(
    email: string,
    name: string,
    teamName: string,
    surveyId: string
  ): Promise<boolean> {
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%); color: white; padding: 25px; border-radius: 10px 10px 0 0; text-align: center;">
          <h2 style="margin: 0; font-size: 20px;">💜 Quick Team Check-In</h2>
        </div>
        <div style="background: #f8fafc; padding: 25px; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0;">
          <p style="font-size: 16px; color: #1e293b; margin: 0 0 15px;">Hi ${name},</p>
          <p style="font-size: 16px; color: #475569;">We'd love to hear how you're doing! This quick 2-minute survey helps us understand how the ${teamName} team is feeling.</p>
          <p style="font-size: 14px; color: #64748b;">Your responses are completely anonymous - we only see aggregate results.</p>
          <div style="text-align: center; margin: 25px 0;">
            <a href="https://app.teamitsuite.com/surveys/${surveyId}" style="display: inline-block; background: #8b5cf6; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold;">
              Take 2-Minute Survey
            </a>
          </div>
          <p style="font-size: 12px; color: #94a3b8; text-align: center;">Survey closes in 7 days</p>
        </div>
      </div>
    `;

    return sendEmail({
      to: email,
      from: `Al Basel Real Estate Brokers <noreply@${process.env.MAILGUN_DOMAIN || 'teamitsuite.com'}>`,
      subject: `💜 Quick check-in: How's the ${teamName} team doing?`,
      html,
      text: `Hi ${name}, We'd love to hear how you're doing! Take our quick 2-minute anonymous survey to help us understand how the team is feeling. Visit: https://app.teamitsuite.com/surveys/${surveyId}`
    });
  }

  /**
   * AUTONOMOUS ACTION 3: Redistribute leads when rep goes inactive
   * Detects inactive sales reps and proposes lead redistribution to managers
   */
  async detectAndProposeLeadRedistribution(organizationId: string): Promise<{
    proposalsCreated: number;
    inactiveReps: string[];
  }> {
    let proposalsCreated = 0;
    const inactiveReps: string[] = [];

    try {
      const now = new Date();
      const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      // Get all users with their login status
      const orgUsers = await db.select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        lastLogin: users.lastLogin,
        departmentId: users.departmentId,
        branchId: users.branchId
      })
        .from(users)
        .where(and(
          eq(users.organizationId, organizationId),
          eq(users.isActive, true)
        ));

      // Get leads per user
      const allLeads = await db.select()
        .from(clients)
        .where(and(
          eq(clients.organizationId, organizationId),
          or(
            eq(clients.status, 'active'),
            eq(clients.status, 'prospect'),
            eq(clients.status, 'lead')
          )
        ));

      // Group leads by assignee
      const leadsByUser: Record<string, { user: typeof orgUsers[0]; leads: typeof allLeads; coldLeads: typeof allLeads }> = {};
      
      for (const lead of allLeads) {
        if (!lead.assignedUserId) continue;
        const user = orgUsers.find(u => u.id === lead.assignedUserId);
        if (!user) continue;

        if (!leadsByUser[user.id]) {
          leadsByUser[user.id] = { user, leads: [], coldLeads: [] };
        }
        leadsByUser[user.id].leads.push(lead);
        
        // Check if lead is cold (not updated in 7 days)
        if (lead.updatedAt && new Date(lead.updatedAt) < sevenDaysAgo) {
          leadsByUser[user.id].coldLeads.push(lead);
        }
      }

      // Detect inactive reps
      for (const [userId, data] of Object.entries(leadsByUser)) {
        const isInactive = !data.user.lastLogin || new Date(data.user.lastLogin) < threeDaysAgo;
        const hasColdLeads = data.coldLeads.length >= 3;
        const hasHotLeads = data.leads.length >= 5;

        if ((isInactive || hasColdLeads) && hasHotLeads) {
          inactiveReps.push(data.user.name);

          // Find active reps to redistribute to
          const activeReps = Object.values(leadsByUser)
            .filter(rep => 
              rep.user.id !== userId &&
              rep.user.lastLogin && 
              new Date(rep.user.lastLogin) > threeDaysAgo &&
              rep.leads.length < 15 // Not already overloaded with leads
            )
            .sort((a, b) => a.leads.length - b.leads.length)
            .slice(0, 3);

          if (activeReps.length === 0) continue;

          // Select leads to redistribute (prioritize cold leads)
          const leadsToRedistribute = [...data.coldLeads]
            .slice(0, Math.min(data.coldLeads.length, Math.ceil(data.leads.length / 2)));

          if (leadsToRedistribute.length === 0) continue;

          // Find manager to approve
          const managers = orgUsers.filter(u => 
            ['Admin', 'Branch Manager'].includes(u.role)
          );
          
          const approver = managers[0];
          if (!approver) continue;

          // Create redistribution proposal
          const proposedRedistributions = leadsToRedistribute.map((lead, idx) => ({
            leadId: lead.id,
            leadName: lead.name,
            leadCompany: lead.company,
            fromUserId: userId,
            fromUserName: data.user.name,
            toUserId: activeReps[idx % activeReps.length].user.id,
            toUserName: activeReps[idx % activeReps.length].user.name,
            daysSinceContact: lead.updatedAt ? 
              Math.floor((now.getTime() - new Date(lead.updatedAt).getTime()) / (24 * 60 * 60 * 1000)) : 0
          }));

          await db.insert(ariaApprovalQueue).values({
            organizationId,
            requestedForId: approver.id,
            requestedForRole: approver.role,
            requestType: 'lead_redistribution',
            title: `Redistribute ${leadsToRedistribute.length} lead(s) from ${data.user.name}`,
            description: isInactive 
              ? `${data.user.name} hasn't logged in for ${Math.floor((now.getTime() - (data.user.lastLogin ? new Date(data.user.lastLogin).getTime() : 0)) / (24 * 60 * 60 * 1000))} days and has ${leadsToRedistribute.length} leads going cold. ARIA suggests redistributing to active team members.`
              : `${data.user.name} has ${data.coldLeads.length} leads that haven't been contacted in over a week. ARIA suggests redistributing to active team members.`,
            urgency: isInactive ? 'high' : 'normal',
            proposedAction: {
              type: 'lead_redistribution',
              redistributions: proposedRedistributions
            },
            ariaReasoning: `${isInactive ? 'User inactive' : 'Cold leads detected'}. ${leadsToRedistribute.length} leads at risk of going cold. Redistributing to ${activeReps.length} active reps to maintain pipeline health.`,
            affectedUserIds: [userId, ...activeReps.map(r => r.user.id)],
            previewData: {
              inactiveRep: { 
                name: data.user.name, 
                lastLogin: data.user.lastLogin,
                totalLeads: data.leads.length,
                coldLeads: data.coldLeads.length
              },
              proposedRecipients: activeReps.map(r => ({ 
                name: r.user.name, 
                currentLeads: r.leads.length 
              })),
              leadsToMove: leadsToRedistribute.map(l => ({ 
                name: l.name, 
                company: l.company 
              }))
            },
            status: 'pending',
            expiresAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) // Expires in 3 days (more urgent)
          });

          proposalsCreated++;

          // Notify manager
          try {
            await this.sendApprovalRequestEmail(
              approver.email,
              approver.name,
              'ARIA Virtual Manager',
              'Lead Redistribution',
              `${data.user.name} ${isInactive ? 'is inactive' : 'has cold leads'}. ARIA suggests redistributing ${leadsToRedistribute.length} leads to active reps.`
            );
          } catch (e) {
            console.error('Failed to send approval email:', e);
          }
        }
      }

      console.log(`[ARIA Autonomous] Lead redistribution: ${proposalsCreated} proposals for ${inactiveReps.length} inactive reps`);

    } catch (error) {
      console.error('Lead redistribution detection error:', error);
    }

    return { proposalsCreated, inactiveReps };
  }

  /**
   * Execute approved action from approval queue (standalone version for API routes)
   */
  async executeApprovalById(approvalId: string, approvedBy: string): Promise<{
    success: boolean;
    message: string;
    affectedEntities?: any[];
  }> {
    try {
      // Get the approval request
      const [approval] = await db.select()
        .from(ariaApprovalQueue)
        .where(eq(ariaApprovalQueue.id, approvalId))
        .limit(1);

      if (!approval) {
        return { success: false, message: 'Approval request not found' };
      }

      if (approval.status !== 'pending') {
        return { success: false, message: `Request already ${approval.status}` };
      }

      const proposedAction = approval.proposedAction as any;
      const affectedEntities: any[] = [];

      // Execute based on action type
      if ((proposedAction.type === 'task_reassignment' || proposedAction.type === 'workload_balance') && proposedAction.reassignments) {
        for (const reassignment of proposedAction.reassignments) {
          await db.update(tasks)
            .set({ 
              assigneeId: reassignment.toUserId,
              updatedAt: new Date()
            })
            .where(eq(tasks.id, reassignment.taskId));
          
          affectedEntities.push({
            type: 'task',
            id: reassignment.taskId,
            title: reassignment.taskTitle,
            from: reassignment.fromUserName,
            to: reassignment.toUserName
          });
        }
      } else if (proposedAction.type === 'lead_redistribution' && proposedAction.redistributions) {
        for (const redistribution of proposedAction.redistributions) {
          await db.update(clients)
            .set({ 
              assignedUserId: redistribution.toUserId,
              updatedAt: new Date()
            })
            .where(eq(clients.id, redistribution.leadId));
          
          affectedEntities.push({
            type: 'lead',
            id: redistribution.leadId,
            name: redistribution.leadName,
            from: redistribution.fromUserName,
            to: redistribution.toUserName
          });
        }
      }

      // Update approval status
      await db.update(ariaApprovalQueue)
        .set({ 
          status: 'approved',
          respondedAt: new Date(),
          respondedBy: approvedBy,
          updatedAt: new Date()
        })
        .where(eq(ariaApprovalQueue.id, approvalId));

      // Log the action
      await db.insert(ariaActionLogs).values({
        organizationId: approval.organizationId,
        initiatedBy: approvedBy,
        actionType: proposedAction.type,
        actionCategory: proposedAction.type === 'task_reassignment' ? 'tasks' : 'crm',
        description: `Executed ${proposedAction.type}: ${affectedEntities.length} items updated`,
        inputData: { approvalId, proposedAction },
        outputData: { affectedEntities },
        ariaReasoning: approval.ariaReasoning,
        status: 'completed',
        wasAutomatic: false,
        approvalStatus: 'approved',
        completedAt: new Date()
      });

      return { 
        success: true, 
        message: `Successfully processed ${affectedEntities.length} ${proposedAction.type === 'task_reassignment' ? 'task(s)' : 'lead(s)'}`,
        affectedEntities
      };

    } catch (error) {
      console.error('Execute approved action error:', error);
      return { success: false, message: 'Failed to execute action' };
    }
  }

  /**
   * Reject an approval request
   */
  async rejectApprovalRequest(approvalId: string, rejectedBy: string, reason?: string): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      await db.update(ariaApprovalQueue)
        .set({ 
          status: 'rejected',
          respondedAt: new Date(),
          respondedBy: rejectedBy,
          responseNote: reason || 'Rejected by manager',
          updatedAt: new Date()
        })
        .where(eq(ariaApprovalQueue.id, approvalId));

      return { success: true, message: 'Request rejected' };
    } catch (error) {
      console.error('Reject approval error:', error);
      return { success: false, message: 'Failed to reject request' };
    }
  }

  /**
   * Enhanced proactive scan that includes autonomous actions
   */
  async runAutonomousManagerScan(organizationId: string): Promise<{
    alerts: Array<{ type: string; severity: string; message: string; targetUserId?: string; data?: any }>;
    emailsSent: number;
    autonomousActions: {
      taskReassignments: number;
      surveysLaunched: number;
      leadRedistributions: number;
    };
  }> {
    // Run standard proactive scan
    const baseResult = await this.runProactiveScan(organizationId);

    // Run autonomous manager actions
    const taskResult = await this.detectAndProposeTaskReassignment(organizationId);
    const surveyResult = await this.detectAndLaunchMoraleSurvey(organizationId);
    const leadResult = await this.detectAndProposeLeadRedistribution(organizationId);

    return {
      alerts: baseResult.alerts,
      emailsSent: baseResult.emailsSent,
      autonomousActions: {
        taskReassignments: taskResult.proposalsCreated,
        surveysLaunched: surveyResult.surveysLaunched,
        leadRedistributions: leadResult.proposalsCreated
      }
    };
  }
}

export const aria360Service = new Aria360Service();
