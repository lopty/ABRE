export interface SmartSuggestion {
  id: string;
  type: 'deadline' | 'workload' | 'priority' | 'collaboration' | 'completion' | 'optimization';
  title: string;
  description: string;
  urgency: 'low' | 'medium' | 'high';
  actionable: boolean;
  data?: any;
  timestamp?: number; // For real-time tracking
  isResolved?: boolean; // Dynamic resolution check
}

import { PriorityEngine } from './priorityEngine';

export class SmartSuggestionEngine {
  private tasks: any[];
  private users: any[];
  private branches: any[];
  private departments: any[];
  private currentUser: any;
  private priorityEngine: PriorityEngine;

  constructor(tasks: any[], users: any[], currentUser: any, branches: any[] = [], departments: any[] = []) {
    this.tasks = tasks || [];
    this.users = users || [];
    this.branches = branches || [];
    this.departments = departments || [];
    this.currentUser = currentUser;
    this.priorityEngine = new PriorityEngine(tasks, users, currentUser);
  }

  generateSuggestions(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    const timestamp = Date.now();

    // Generate role-specific suggestions
    if (this.isManagerRole()) {
      // Manager suggestions: team oversight and optimization
      suggestions.push(...this.analyzeDeadlines());
      suggestions.push(...this.analyzeWorkloadDistribution());
      suggestions.push(...this.analyzePriorityOptimization());
      suggestions.push(...this.analyzeAutoAssignmentOpportunities());
      suggestions.push(...this.analyzeCollaborationOpportunities());
      suggestions.push(...this.analyzeCompletionTrends());
    } else if (this.isEmployeeRole()) {
      // Employee/Intern suggestions: personal productivity and growth
      suggestions.push(...this.analyzePersonalTasks());
      suggestions.push(...this.analyzePersonalProductivity());
      suggestions.push(...this.analyzeNextTaskRecommendation());
      suggestions.push(...this.analyzeSkillDevelopment());
      suggestions.push(...this.analyzePersonalDeadlines());
    } else if (this.isAdminRole()) {
      // Admin suggestions: organizational insights and oversight
      suggestions.push(...this.analyzeOrganizationalHealth());
      suggestions.push(...this.analyzeSystemPerformance());
      suggestions.push(...this.analyzeResourceAllocation());
      suggestions.push(...this.analyzeOrganizationPriorityOptimization());
      suggestions.push(...this.analyzeComplianceAndQuality());
    }

    // Add timestamp and perform real-time validation
    const validSuggestions = suggestions
      .map(suggestion => ({ ...suggestion, timestamp }))
      .filter(suggestion => this.validateSuggestionRelevance(suggestion))
      .filter(suggestion => !this.isSuggestionResolved(suggestion));

    // Sort by urgency and limit to top 5
    return validSuggestions
      .sort((a, b) => this.getUrgencyWeight(b.urgency) - this.getUrgencyWeight(a.urgency))
      .slice(0, 5);
  }

  // Real-time validation methods
  private validateSuggestionRelevance(suggestion: SmartSuggestion): boolean {
    // Check if the conditions that created this suggestion still exist
    switch (suggestion.id) {
      case 'overdue-tasks':
        const currentOverdue = this.tasks.filter(task => 
          task.status !== 'Completed' && 
          new Date(task.dueDate) < new Date()
        );
        return currentOverdue.length > 0;

      case 'overloaded-users':
        const currentOverloaded = this.users.filter(user => {
          const activeTasks = this.tasks.filter(task => 
            task.assigneeId === user.id && task.status !== 'Completed'
          );
          return activeTasks.length > 5;
        });
        return currentOverloaded.length > 0;

      case 'stalled-high-priority':
        const stalledTasks = this.tasks.filter(task => 
          task.priority === 'High' && 
          task.status === 'Pending' &&
          this.isTaskOld(task, 3)
        );
        return stalledTasks.length > 0;

      case 'urgent-personal-deadlines':
        const myTasks = this.tasks.filter(task => task.assigneeId === this.currentUser?.id);
        const urgentTasks = myTasks.filter(task => {
          const dueDate = new Date(task.dueDate);
          const timeDiff = dueDate.getTime() - new Date().getTime();
          const daysDiff = timeDiff / (1000 * 3600 * 24);
          return task.status !== 'Completed' && daysDiff <= 1 && daysDiff > 0;
        });
        return urgentTasks.length > 0;

      default:
        return true; // Keep suggestion if no specific validation
    }
  }

  private isSuggestionResolved(suggestion: SmartSuggestion): boolean {
    // Check if the issue has been resolved since last check
    switch (suggestion.type) {
      case 'deadline':
        // Check if deadline issues have been resolved
        if (suggestion.id === 'overdue-tasks') {
          return !suggestion.data?.tasks?.some((task: any) => 
            this.tasks.find(t => t.id === task.id && t.status !== 'Completed')
          );
        }
        break;

      case 'workload':
        // Check if workload issues have been resolved
        if (suggestion.id === 'overloaded-users') {
          return !suggestion.data?.users?.some((userWorkload: any) => {
            const currentTasks = this.tasks.filter(task => 
              task.assigneeId === userWorkload.user.id && task.status !== 'Completed'
            );
            return currentTasks.length > 5;
          });
        }
        break;

      case 'priority':
        // Check if priority issues have been resolved
        if (suggestion.id === 'stalled-high-priority') {
          return !suggestion.data?.tasks?.some((task: any) => 
            this.tasks.find(t => t.id === task.id && t.status === 'Pending')
          );
        }
        break;
    }
    return false; // Don't resolve if no specific rule
  }

  private isManagerRole(): boolean {
    return ['Manager', 'Super Admin', 'Branch Manager', 'Coordinator'].includes(this.currentUser?.role);
  }

  private isEmployeeRole(): boolean {
    return ['Employee', 'Intern'].includes(this.currentUser?.role);
  }

  private isAdminRole(): boolean {
    return ['Admin'].includes(this.currentUser?.role);
  }

  private getUrgencyWeight(urgency: string): number {
    switch (urgency) {
      case 'high': return 3;
      case 'medium': return 2;
      case 'low': return 1;
      default: return 0;
    }
  }

  private analyzeDeadlines(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    const now = new Date();
    const twoDaysFromNow = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);

    // Find overdue tasks
    const overdueTasks = this.tasks.filter(task => 
      task.status !== 'Completed' && 
      new Date(task.dueDate) < now
    );

    if (overdueTasks.length > 0) {
      suggestions.push({
        id: 'overdue-tasks',
        type: 'deadline',
        title: `${overdueTasks.length} Overdue Tasks Need Attention`,
        description: `There are ${overdueTasks.length} tasks past their deadline. Consider reassigning or extending deadlines.`,
        urgency: 'high',
        actionable: true,
        data: { tasks: overdueTasks }
      });
    }

    // Find tasks due soon
    const soonDueTasks = this.tasks.filter(task => 
      task.status !== 'Completed' && 
      new Date(task.dueDate) >= now && 
      new Date(task.dueDate) <= twoDaysFromNow
    );

    if (soonDueTasks.length > 2) {
      suggestions.push({
        id: 'upcoming-deadlines',
        type: 'deadline',
        title: `${soonDueTasks.length} Tasks Due Within 2 Days`,
        description: 'Multiple tasks are approaching their deadlines. Consider checking progress and providing support.',
        urgency: 'medium',
        actionable: true,
        data: { tasks: soonDueTasks }
      });
    }

    // Find weekend deadlines
    const weekendTasks = this.tasks.filter(task => {
      const dueDate = new Date(task.dueDate);
      const dayOfWeek = dueDate.getDay();
      return task.status !== 'Completed' && (dayOfWeek === 0 || dayOfWeek === 6);
    });

    if (weekendTasks.length > 0) {
      suggestions.push({
        id: 'weekend-deadlines',
        type: 'deadline',
        title: `${weekendTasks.length} Tasks Due on Weekends`,
        description: 'Consider moving weekend deadlines to weekdays for better work-life balance.',
        urgency: 'low',
        actionable: true,
        data: { tasks: weekendTasks }
      });
    }

    return suggestions;
  }

  private analyzeWorkloadDistribution(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    const userWorkloads = new Map();

    // Calculate current workload for each user
    this.users.forEach(user => {
      const activeTasks = this.tasks.filter(task => 
        task.assigneeId === user.id && 
        task.status !== 'Completed'
      );
      userWorkloads.set(user.id, { user, activeTasks, count: activeTasks.length });
    });

    // Find overloaded users (>5 active tasks)
    const overloadedUsers = Array.from(userWorkloads.values())
      .filter(workload => workload.count > 5);

    if (overloadedUsers.length > 0) {
      suggestions.push({
        id: 'overloaded-users',
        type: 'workload',
        title: `${overloadedUsers.length} Team Members Are Overloaded`,
        description: `Some team members have more than 5 active tasks. Consider redistributing workload.`,
        urgency: 'high',
        actionable: true,
        data: { users: overloadedUsers }
      });
    }

    // Find underutilized users (<2 active tasks)
    const underutilizedUsers = Array.from(userWorkloads.values())
      .filter(workload => workload.count < 2 && workload.user.role !== 'Admin');

    if (underutilizedUsers.length > 0) {
      suggestions.push({
        id: 'underutilized-users',
        type: 'workload',
        title: `${underutilizedUsers.length} Team Members Have Light Workload`,
        description: 'Some team members have fewer than 2 active tasks and could take on more work.',
        urgency: 'medium',
        actionable: true,
        data: { users: underutilizedUsers }
      });
    }

    return suggestions;
  }

  private analyzePriorityOptimization(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];

    // Find stalled high-priority tasks
    const stalledHighPriority = this.tasks.filter(task => 
      task.priority === 'High' && 
      task.status === 'Pending' &&
      this.isTaskOld(task, 3) // 3 days old
    );

    if (stalledHighPriority.length > 0) {
      suggestions.push({
        id: 'stalled-high-priority',
        type: 'priority',
        title: `${stalledHighPriority.length} High-Priority Tasks Are Stalled`,
        description: 'High-priority tasks have been pending for over 3 days. Consider immediate action.',
        urgency: 'high',
        actionable: true,
        data: { tasks: stalledHighPriority }
      });
    }

    // Find aging low-priority tasks
    const agingLowPriority = this.tasks.filter(task => 
      task.priority === 'Low' && 
      task.status === 'Pending' &&
      this.isTaskOld(task, 14) // 2 weeks old
    );

    if (agingLowPriority.length > 3) {
      suggestions.push({
        id: 'aging-low-priority',
        type: 'priority',
        title: `${agingLowPriority.length} Low-Priority Tasks Are Aging`,
        description: 'Several low-priority tasks have been pending for over 2 weeks. Consider reviewing or archiving.',
        urgency: 'low',
        actionable: true,
        data: { tasks: agingLowPriority }
      });
    }

    return suggestions;
  }

  private analyzeCollaborationOpportunities(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];

    // Find users working in isolation
    const recentTasks = this.tasks.filter(task => 
      this.isTaskRecent(task, 7) // Last 7 days
    );

    const userCollaboration = new Map();
    this.users.forEach(user => {
      const userRecentTasks = recentTasks.filter(task => task.assigneeId === user.id);
      userCollaboration.set(user.id, { user, taskCount: userRecentTasks.length });
    });

    const isolatedUsers = Array.from(userCollaboration.values())
      .filter(collab => collab.taskCount >= 3) // Users with 3+ recent tasks working alone
      .filter(collab => collab.user.role !== 'Admin');

    if (isolatedUsers.length > 0) {
      suggestions.push({
        id: 'collaboration-opportunities',
        type: 'collaboration',
        title: `${isolatedUsers.length} Team Members Could Benefit from Collaboration`,
        description: 'Some team members are handling multiple tasks alone. Consider pairing or team assignments.',
        urgency: 'medium',
        actionable: true,
        data: { users: isolatedUsers }
      });
    }

    return suggestions;
  }

  private analyzeCompletionTrends(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];

    // Analyze completion trends over the last 30 days
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recentCompletedTasks = this.tasks.filter(task => 
      task.status === 'Completed' && 
      task.completedAt &&
      new Date(task.completedAt) >= thirtyDaysAgo
    );

    // Calculate average completion time
    const completionTimes = recentCompletedTasks
      .filter(task => task.completedAt && task.createdAt)
      .map(task => {
        const created = new Date(task.createdAt);
        const completed = new Date(task.completedAt);
        return Math.ceil((completed.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
      });

    if (completionTimes.length > 0) {
      const avgCompletionTime = completionTimes.reduce((a, b) => a + b, 0) / completionTimes.length;
      
      if (avgCompletionTime > 7) {
        suggestions.push({
          id: 'slow-completion-trend',
          type: 'completion',
          title: 'Task Completion Time Is Above Average',
          description: `Average completion time is ${Math.round(avgCompletionTime)} days. Consider process improvements.`,
          urgency: 'medium',
          actionable: true,
          data: { avgDays: Math.round(avgCompletionTime) }
        });
      }
    }

    // Find users with quality improvement opportunities
    const ratedTasks = recentCompletedTasks.filter(task => task.rating > 0);
    const userRatings = new Map();

    ratedTasks.forEach(task => {
      if (!userRatings.has(task.assigneeId)) {
        userRatings.set(task.assigneeId, []);
      }
      userRatings.get(task.assigneeId).push(task.rating);
    });

    const improvementCandidates = Array.from(userRatings.entries())
      .map(([userId, ratings]) => {
        const avgRating = ratings.reduce((a, b) => a + b, 0) / ratings.length;
        const user = this.users.find(u => u.id === userId);
        return { user, avgRating, taskCount: ratings.length };
      })
      .filter(candidate => candidate.avgRating < 3.5 && candidate.taskCount >= 3);

    if (improvementCandidates.length > 0) {
      suggestions.push({
        id: 'quality-improvement',
        type: 'completion',
        title: `${improvementCandidates.length} Team Members Could Use Quality Support`,
        description: 'Some team members have lower average ratings. Consider mentoring or training.',
        urgency: 'medium',
        actionable: true,
        data: { candidates: improvementCandidates }
      });
    }

    return suggestions;
  }

  private isTaskOld(task: any, days: number): boolean {
    const created = new Date(task.createdAt);
    const threshold = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return created < threshold;
  }

  private isTaskRecent(task: any, days: number): boolean {
    const created = new Date(task.createdAt);
    const threshold = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return created >= threshold;
  }

  // Employee-specific analysis methods
  private analyzePersonalTasks(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    const myTasks = this.tasks.filter(task => task.assigneeId === this.currentUser?.id);
    
    // Check for pending tasks
    const pendingTasks = myTasks.filter(task => task.status === 'Pending');
    if (pendingTasks.length > 0) {
      suggestions.push({
        id: 'personal-pending-tasks',
        type: 'priority',
        title: `You have ${pendingTasks.length} pending tasks to start`,
        description: 'Consider prioritizing these tasks to improve your completion rate.',
        urgency: pendingTasks.length > 2 ? 'high' : 'medium',
        actionable: true,
        data: { tasks: pendingTasks }
      });
    }

    return suggestions;
  }

  private analyzePersonalProductivity(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    const myTasks = this.tasks.filter(task => task.assigneeId === this.currentUser?.id);
    const completedTasks = myTasks.filter(task => task.status === 'Completed');
    
    if (myTasks.length > 0) {
      const completionRate = (completedTasks.length / myTasks.length) * 100;
      
      if (completionRate < 50) {
        suggestions.push({
          id: 'low-completion-rate',
          type: 'completion',
          title: 'Your task completion rate could be improved',
          description: `You've completed ${Math.round(completionRate)}% of your tasks. Consider breaking down large tasks or asking for help.`,
          urgency: 'medium',
          actionable: true,
          data: { completionRate, totalTasks: myTasks.length, completed: completedTasks.length }
        });
      } else if (completionRate > 80) {
        suggestions.push({
          id: 'high-performance',
          type: 'completion',
          title: 'Excellent work! You\'re performing great',
          description: `You've completed ${Math.round(completionRate)}% of your tasks. Keep up the outstanding work!`,
          urgency: 'low',
          actionable: false,
          data: { completionRate }
        });
      }
    }

    return suggestions;
  }

  private analyzeSkillDevelopment(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    const myTasks = this.tasks.filter(task => task.assigneeId === this.currentUser?.id);
    
    // Analyze task types for skill diversity
    const taskTypes = myTasks.map(task => task.type);
    const uniqueTypes = [...new Set(taskTypes)];
    
    if (uniqueTypes.length === 1 && myTasks.length > 3) {
      suggestions.push({
        id: 'skill-diversification',
        type: 'collaboration',
        title: 'Consider exploring different types of tasks',
        description: `You've been working mostly on ${uniqueTypes[0]} tasks. Diversifying could help develop new skills.`,
        urgency: 'low',
        actionable: true,
        data: { currentType: uniqueTypes[0] }
      });
    }

    return suggestions;
  }

  private analyzePersonalDeadlines(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    const myTasks = this.tasks.filter(task => task.assigneeId === this.currentUser?.id);
    const now = new Date();
    
    // Check for upcoming deadlines
    const urgentTasks = myTasks.filter(task => {
      const dueDate = new Date(task.dueDate);
      const timeDiff = dueDate.getTime() - now.getTime();
      const daysDiff = timeDiff / (1000 * 3600 * 24);
      return task.status !== 'Completed' && daysDiff <= 1 && daysDiff > 0;
    });

    if (urgentTasks.length > 0) {
      suggestions.push({
        id: 'urgent-personal-deadlines',
        type: 'deadline',
        title: `${urgentTasks.length} task(s) due within 24 hours`,
        description: 'Focus on these urgent tasks to meet your deadlines.',
        urgency: 'high',
        actionable: true,
        data: { tasks: urgentTasks }
      });
    }

    return suggestions;
  }

  // Admin-specific analysis methods - Organization-wide cross-branch insights
  private analyzeOrganizationalHealth(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    
    // Analyze performance across all branches
    const branchPerformance = this.analyzeBranchComparison();
    if (branchPerformance.hasSignificantGaps) {
      suggestions.push({
        id: 'cross-branch-performance-gaps',
        type: 'completion',
        title: `Performance gaps detected across ${branchPerformance.totalBranches} branches`,
        description: `${branchPerformance.underperformingBranches} branches are underperforming. Consider cross-branch knowledge sharing and resource reallocation.`,
        urgency: 'high',
        actionable: true,
        data: branchPerformance
      });
    }

    // Overall completion rate across organization
    const completedTasks = this.tasks.filter(task => task.status === 'Completed');
    const completionRate = this.tasks.length > 0 ? (completedTasks.length / this.tasks.length) * 100 : 0;
    
    if (completionRate < 60) {
      suggestions.push({
        id: 'org-low-completion',
        type: 'completion',
        title: 'Organization-wide completion rate needs attention',
        description: `Overall completion rate is ${Math.round(completionRate)}%. Consider enterprise-wide process improvements and training programs.`,
        urgency: 'high',
        actionable: true,
        data: { completionRate, totalTasks: this.tasks.length }
      });
    }

    // Analyze departmental efficiency across organization
    const departmentEfficiency = this.analyzeDepartmentEfficiency();
    if (departmentEfficiency.hasIssues) {
      suggestions.push({
        id: 'department-efficiency-analysis',
        type: 'workload',
        title: `${departmentEfficiency.inefficientDepts} departments need efficiency improvements`,
        description: 'Cross-departmental analysis shows uneven performance. Consider standardizing processes and best practices.',
        urgency: 'medium',
        actionable: true,
        data: departmentEfficiency
      });
    }

    return suggestions;
  }

  private analyzeSystemPerformance(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    
    // Check for overdue tasks across organization with branch breakdown
    const now = new Date();
    const overdueTasks = this.tasks.filter(task => 
      task.status !== 'Completed' && new Date(task.dueDate) < now
    );
    
    if (overdueTasks.length > 5) {
      const overdueByBranch = this.analyzeOverdueTasksByBranch(overdueTasks);
      suggestions.push({
        id: 'system-overdue-tasks',
        type: 'deadline',
        title: `${overdueTasks.length} overdue tasks across ${overdueByBranch.branchCount} branches`,
        description: `Enterprise-wide deadline issues detected. ${overdueByBranch.worstBranch} branch needs immediate attention with ${overdueByBranch.maxOverdue} overdue tasks.`,
        urgency: 'high',
        actionable: true,
        data: { tasks: overdueTasks, branchAnalysis: overdueByBranch }
      });
    }

    // Analyze system-wide task velocity trends
    const velocityTrends = this.analyzeOrganizationVelocity();
    if (velocityTrends.isDecreasing) {
      suggestions.push({
        id: 'org-velocity-decline',
        type: 'completion',
        title: 'Organization-wide productivity declining',
        description: `Task completion velocity dropped ${velocityTrends.declinePercentage}% across all branches. Consider system-wide process review.`,
        urgency: 'medium',
        actionable: true,
        data: velocityTrends
      });
    }

    return suggestions;
  }

  private analyzeResourceAllocation(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    
    // Analyze workload distribution across entire organization
    const resourceAnalysis = this.analyzeOrganizationResourceDistribution();
    
    if (resourceAnalysis.hasImbalance) {
      suggestions.push({
        id: 'enterprise-resource-imbalance',
        type: 'workload',
        title: `Resource imbalance across ${resourceAnalysis.affectedBranches} branches`,
        description: `${resourceAnalysis.overloadedCount} employees overloaded while ${resourceAnalysis.underutilizedCount} are underutilized. Consider cross-branch task redistribution.`,
        urgency: 'medium',
        actionable: true,
        data: resourceAnalysis
      });
    }

    // Analyze skill distribution across organization
    const skillDistribution = this.analyzeSkillDistributionGaps();
    if (skillDistribution.hasGaps) {
      suggestions.push({
        id: 'skill-distribution-gaps',
        type: 'collaboration',
        title: `Skill gaps identified in ${skillDistribution.affectedDepartments} departments`,
        description: 'Some departments lack key skills available in other branches. Consider cross-training or temporary assignments.',
        urgency: 'low',
        actionable: true,
        data: skillDistribution
      });
    }

    return suggestions;
  }

  private analyzeComplianceAndQuality(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    
    // Check for tasks without ratings
    const completedTasks = this.tasks.filter(task => task.status === 'Completed');
    const unratedTasks = completedTasks.filter(task => !task.rating || task.rating === 0);
    
    if (unratedTasks.length > 3) {
      suggestions.push({
        id: 'quality-unrated-tasks',
        type: 'completion',
        title: `${unratedTasks.length} completed tasks need quality review`,
        description: 'Multiple completed tasks haven\'t been rated. Consider implementing regular quality reviews.',
        urgency: 'medium',
        actionable: true,
        data: { tasks: unratedTasks }
      });
    }

    return suggestions;
  }

  // Admin-specific helper methods for cross-branch analysis
  private analyzeBranchComparison() {
    const branchUsers = new Map();
    const branchTasks = new Map();

    // Group users and tasks by branch
    this.users.forEach(user => {
      if (user.branchId) {
        if (!branchUsers.has(user.branchId)) {
          branchUsers.set(user.branchId, []);
        }
        branchUsers.get(user.branchId).push(user);
      }
    });

    this.tasks.forEach(task => {
      const assignee = this.users.find(u => u.id === task.assigneeId);
      if (assignee && assignee.branchId) {
        if (!branchTasks.has(assignee.branchId)) {
          branchTasks.set(assignee.branchId, []);
        }
        branchTasks.get(assignee.branchId).push(task);
      }
    });

    const branchPerformance = [];
    const underperformingBranchDetails = [];
    for (const [branchId, tasks] of branchTasks) {
      const branch = this.branches.find(b => b.id === branchId);
      const branchName = branch?.name || `Branch ${branchId.slice(0, 8)}`;
      const completedTasks = tasks.filter(t => t.status === 'Completed');
      const completionRate = tasks.length > 0 ? (completedTasks.length / tasks.length) * 100 : 0;
      
      const branchData = { 
        branchId, 
        branchName, 
        completionRate, 
        taskCount: tasks.length,
        completedCount: completedTasks.length 
      };
      branchPerformance.push(branchData);
    }

    const avgCompletionRate = branchPerformance.reduce((sum, b) => sum + b.completionRate, 0) / branchPerformance.length;
    const underperformingBranches = branchPerformance.filter(b => b.completionRate < avgCompletionRate - 15);

    return {
      hasSignificantGaps: underperformingBranches.length > 0,
      totalBranches: branchPerformance.length,
      underperformingBranches: underperformingBranches.length,
      avgCompletionRate: Math.round(avgCompletionRate),
      branchData: branchPerformance,
      underperformingDetails: underperformingBranches
    };
  }

  private analyzeDepartmentEfficiency() {
    const deptEfficiency = new Map();

    this.users.forEach(user => {
      if (user.departmentId) {
        if (!deptEfficiency.has(user.departmentId)) {
          deptEfficiency.set(user.departmentId, { users: [], tasks: [] });
        }
        deptEfficiency.get(user.departmentId).users.push(user);
      }
    });

    this.tasks.forEach(task => {
      const assignee = this.users.find(u => u.id === task.assigneeId);
      if (assignee && assignee.departmentId && deptEfficiency.has(assignee.departmentId)) {
        deptEfficiency.get(assignee.departmentId).tasks.push(task);
      }
    });

    const inefficientDeptDetails = [];
    let inefficientDepts = 0;
    
    for (const [deptId, data] of deptEfficiency) {
      const department = this.departments.find(d => d.id === deptId);
      const deptName = department?.name || `Department ${deptId.slice(0, 8)}`;
      const completedTasks = data.tasks.filter(t => t.status === 'Completed');
      const efficiency = data.tasks.length > 0 ? (completedTasks.length / data.tasks.length) * 100 : 100;
      
      if (efficiency < 50 && data.tasks.length > 2) {
        inefficientDepts++;
        inefficientDeptDetails.push({
          departmentId: deptId,
          departmentName: deptName,
          efficiency: Math.round(efficiency),
          totalTasks: data.tasks.length,
          completedTasks: completedTasks.length,
          userCount: data.users.length
        });
      }
    }

    return {
      hasIssues: inefficientDepts > 0,
      inefficientDepts,
      totalDepts: deptEfficiency.size,
      inefficientDeptDetails
    };
  }

  private analyzeOverdueTasksByBranch(overdueTasks: any[]) {
    const branchOverdue = new Map();

    overdueTasks.forEach(task => {
      const assignee = this.users.find(u => u.id === task.assigneeId);
      if (assignee && assignee.branchId) {
        if (!branchOverdue.has(assignee.branchId)) {
          branchOverdue.set(assignee.branchId, 0);
        }
        branchOverdue.set(assignee.branchId, branchOverdue.get(assignee.branchId) + 1);
      }
    });

    let worstBranch = '';
    let maxOverdue = 0;
    for (const [branchId, count] of branchOverdue) {
      if (count > maxOverdue) {
        maxOverdue = count;
        worstBranch = branchId;
      }
    }

    return {
      branchCount: branchOverdue.size,
      worstBranch: worstBranch || 'Unknown',
      maxOverdue,
      branchBreakdown: Array.from(branchOverdue.entries())
    };
  }

  private analyzeOrganizationVelocity() {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);

    const recentTasks = this.tasks.filter(task => 
      task.status === 'Completed' && 
      task.completedAt && 
      new Date(task.completedAt) >= thirtyDaysAgo
    ).length;

    const previousTasks = this.tasks.filter(task => 
      task.status === 'Completed' && 
      task.completedAt && 
      new Date(task.completedAt) >= sixtyDaysAgo &&
      new Date(task.completedAt) < thirtyDaysAgo
    ).length;

    const declinePercentage = previousTasks > 0 ? Math.round(((previousTasks - recentTasks) / previousTasks) * 100) : 0;

    return {
      isDecreasing: declinePercentage > 20,
      declinePercentage,
      recentTasks,
      previousTasks
    };
  }

  private analyzeOrganizationResourceDistribution() {
    const userTaskCounts = this.users.map(user => ({
      user,
      taskCount: this.tasks.filter(task => task.assigneeId === user.id && task.status !== 'Completed').length
    }));

    const overloadedUsers = userTaskCounts.filter(uc => uc.taskCount > 5);
    const underutilizedUsers = userTaskCounts.filter(uc => uc.taskCount < 2 && uc.user.role !== 'Admin');

    // Group by branches to identify cross-branch imbalances
    const branchWorkload = new Map();
    userTaskCounts.forEach(uc => {
      if (uc.user.branchId) {
        if (!branchWorkload.has(uc.user.branchId)) {
          branchWorkload.set(uc.user.branchId, []);
        }
        branchWorkload.get(uc.user.branchId).push(uc.taskCount);
      }
    });

    const affectedBranches = Array.from(branchWorkload.keys()).filter(branchId => {
      const workloads = branchWorkload.get(branchId);
      const hasOverloaded = workloads.some(w => w > 5);
      const hasUnderutilized = workloads.some(w => w < 2);
      return hasOverloaded || hasUnderutilized;
    }).length;

    return {
      hasImbalance: overloadedUsers.length > 0 || underutilizedUsers.length > 0,
      overloadedCount: overloadedUsers.length,
      underutilizedCount: underutilizedUsers.length,
      affectedBranches,
      overloadedUsers,
      underutilizedUsers
    };
  }

  private analyzeSkillDistributionGaps() {
    const departmentSkills = new Map();

    // Analyze task types as proxy for skills
    this.tasks.forEach(task => {
      const assignee = this.users.find(u => u.id === task.assigneeId);
      if (assignee && assignee.departmentId) {
        if (!departmentSkills.has(assignee.departmentId)) {
          departmentSkills.set(assignee.departmentId, new Set());
        }
        departmentSkills.get(assignee.departmentId).add(task.type);
      }
    });

    const allSkills = new Set();
    for (const skills of departmentSkills.values()) {
      skills.forEach(skill => allSkills.add(skill));
    }

    let affectedDepartments = 0;
    for (const [deptId, skills] of departmentSkills) {
      const missingSkills = Array.from(allSkills).filter(skill => !skills.has(skill));
      if (missingSkills.length > 0 && skills.size > 0) {
        affectedDepartments++;
      }
    }

    return {
      hasGaps: affectedDepartments > 0,
      affectedDepartments,
      totalDepartments: departmentSkills.size,
      allSkills: Array.from(allSkills)
    };
  }

  // Priority Engine Integration Methods
  private analyzeNextTaskRecommendation(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    
    const recommendation = this.priorityEngine.getNextTaskRecommendation(this.currentUser.id);
    if (recommendation) {
      suggestions.push({
        id: 'next-task-recommendation',
        type: 'optimization',
        title: `Recommended: ${recommendation.title}`,
        description: `${recommendation.reason}. Estimated completion: ${recommendation.estimatedCompletionTime}`,
        urgency: recommendation.confidence > 0.8 ? 'high' : 'medium',
        actionable: true,
        data: recommendation
      });
    }

    return suggestions;
  }

  private analyzeAutoAssignmentOpportunities(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    
    const workloadOptimizations = this.priorityEngine.analyzeWorkloadOptimization();
    const overloadedUsers = workloadOptimizations.filter(w => w.currentWorkload > w.optimalWorkload * 1.3);
    const underutilizedUsers = workloadOptimizations.filter(w => w.currentWorkload < w.optimalWorkload * 0.7);

    if (overloadedUsers.length > 0 && underutilizedUsers.length > 0) {
      suggestions.push({
        id: 'auto-assignment-opportunity',
        type: 'optimization',
        title: `${overloadedUsers.length} overloaded team members need task redistribution`,
        description: `Auto-assignment engine suggests redistributing ${overloadedUsers.reduce((sum, u) => sum + u.tasksToReassign.length, 0)} tasks to ${underutilizedUsers.length} available team members.`,
        urgency: 'medium',
        actionable: true,
        data: { overloadedUsers, underutilizedUsers, workloadOptimizations }
      });
    }

    return suggestions;
  }

  private analyzeOrganizationPriorityOptimization(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    
    // Analyze organization-wide priority misalignment
    const allUserTasks = this.users.map(user => {
      const userTasks = this.tasks.filter(task => 
        task.assigneeId === user.id && 
        task.status !== 'Completed'
      );
      return { user, tasks: userTasks };
    }).filter(ut => ut.tasks.length > 0);

    let totalHighPriorityStalled = 0;
    let totalLowPriorityActive = 0;

    allUserTasks.forEach(({ user, tasks }) => {
      const priorityRankedTasks = this.priorityEngine.getPriorityRankedTasks(user.id);
      
      // Count high-priority tasks that should be worked on but aren't
      const highPriorityStalled = priorityRankedTasks.filter(task => 
        task.priorityRank <= 3 && 
        task.task.status === 'Pending'
      ).length;
      
      // Count low-priority tasks that are in progress
      const lowPriorityActive = priorityRankedTasks.filter(task => 
        task.priorityRank > 3 && 
        task.task.status === 'In Progress'
      ).length;

      totalHighPriorityStalled += highPriorityStalled;
      totalLowPriorityActive += lowPriorityActive;
    });

    if (totalHighPriorityStalled > 2) {
      suggestions.push({
        id: 'org-priority-misalignment',
        type: 'optimization',
        title: `${totalHighPriorityStalled} high-priority tasks are stalled organization-wide`,
        description: `Priority engine analysis shows critical tasks waiting while ${totalLowPriorityActive} lower-priority tasks are active. Consider priority realignment.`,
        urgency: 'high',
        actionable: true,
        data: { totalHighPriorityStalled, totalLowPriorityActive, allUserTasks }
      });
    }

    return suggestions;
  }
}

// Smart task creation utilities
export interface SmartTaskSuggestion {
  title?: string;
  assignee?: string;
  deadline?: string;
  priority?: string;
  insight?: string;
}

export class SmartTaskCreator {
  private tasks: any[];
  private users: any[];

  constructor(tasks: any[], users: any[]) {
    this.tasks = tasks || [];
    this.users = users || [];
  }

  generateSmartSuggestions(partialTitle: string): SmartTaskSuggestion {
    const suggestions: SmartTaskSuggestion = {};

    // Smart title completion based on existing patterns
    if (partialTitle.length > 2) {
      suggestions.title = this.suggestTitle(partialTitle);
    }

    // Smart assignee suggestion based on workload
    suggestions.assignee = this.suggestAssignee(partialTitle);

    // Smart deadline suggestion
    suggestions.deadline = this.suggestDeadline(partialTitle);

    // Smart priority suggestion
    suggestions.priority = this.suggestPriority(partialTitle);

    // Generate insight
    suggestions.insight = this.generateInsight(partialTitle, suggestions);

    return suggestions;
  }

  private suggestTitle(partialTitle: string): string {
    const commonPatterns = [
      'Review and approve',
      'Implement new feature for',
      'Fix bug in',
      'Update documentation for',
      'Conduct analysis of',
      'Prepare report on',
      'Meet with client about',
      'Test functionality of',
      'Deploy updates to',
      'Research market trends for'
    ];

    // Find pattern that matches the partial title
    const matchingPattern = commonPatterns.find(pattern => 
      pattern.toLowerCase().includes(partialTitle.toLowerCase()) ||
      partialTitle.toLowerCase().includes(pattern.toLowerCase().split(' ')[0])
    );

    return matchingPattern || partialTitle;
  }

  private suggestAssignee(title: string): string {
    const availableUsers = this.users.filter(user => 
      user.role !== 'Admin' && user.role !== 'Manager'
    );

    if (availableUsers.length === 0) return '';

    // Calculate workload for each user
    const userWorkloads = availableUsers.map(user => {
      const activeTasks = this.tasks.filter(task => 
        task.assigneeId === user.id && 
        task.status !== 'Completed'
      ).length;
      return { user, workload: activeTasks };
    });

    // Find user with least workload
    userWorkloads.sort((a, b) => a.workload - b.workload);
    
    return userWorkloads[0]?.user?.id || '';
  }

  private suggestDeadline(title: string): string {
    const now = new Date();
    let daysToAdd = 7; // Default 1 week

    // Analyze title for complexity keywords
    const urgentKeywords = ['urgent', 'asap', 'immediate', 'critical', 'emergency'];
    const simpleKeywords = ['update', 'review', 'check', 'verify', 'confirm'];
    const complexKeywords = ['implement', 'develop', 'create', 'design', 'analyze', 'research'];

    const titleLower = title.toLowerCase();

    if (urgentKeywords.some(keyword => titleLower.includes(keyword))) {
      daysToAdd = 2; // 2 days for urgent tasks
    } else if (simpleKeywords.some(keyword => titleLower.includes(keyword))) {
      daysToAdd = 3; // 3 days for simple tasks
    } else if (complexKeywords.some(keyword => titleLower.includes(keyword))) {
      daysToAdd = 14; // 2 weeks for complex tasks
    }

    const suggestedDate = new Date(now.getTime() + daysToAdd * 24 * 60 * 60 * 1000);
    return suggestedDate.toISOString().split('T')[0];
  }

  private suggestPriority(title: string): string {
    const titleLower = title.toLowerCase();
    
    const highPriorityKeywords = ['urgent', 'critical', 'important', 'asap', 'emergency', 'bug', 'fix', 'security'];
    const lowPriorityKeywords = ['documentation', 'cleanup', 'optimization', 'enhancement', 'nice to have'];

    if (highPriorityKeywords.some(keyword => titleLower.includes(keyword))) {
      return 'High';
    } else if (lowPriorityKeywords.some(keyword => titleLower.includes(keyword))) {
      return 'Low';
    }

    return 'Medium';
  }

  private generateInsight(title: string, suggestions: SmartTaskSuggestion): string {
    const insights = [];

    if (suggestions.assignee) {
      const assignee = this.users.find(u => u.id === suggestions.assignee);
      if (assignee) {
        const currentWorkload = this.tasks.filter(task => 
          task.assigneeId === assignee.id && 
          task.status !== 'Completed'
        ).length;

        if (currentWorkload > 3) {
          insights.push(`⚠️ ${assignee.name} currently has ${currentWorkload} active tasks`);
        } else {
          insights.push(`✅ ${assignee.name} has good availability (${currentWorkload} active tasks)`);
        }
      }
    }

    if (suggestions.deadline) {
      const deadlineDate = new Date(suggestions.deadline);
      const dayOfWeek = deadlineDate.getDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        insights.push('📅 Deadline falls on weekend - consider moving to weekday');
      }
    }

    if (suggestions.priority === 'High') {
      insights.push('🔥 High priority task - ensure adequate resources');
    }

    return insights.length > 0 ? insights.join(' • ') : 'Task looks well-balanced';
  }
}