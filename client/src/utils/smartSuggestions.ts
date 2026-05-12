import { format, addDays, isWeekend, addWeeks } from 'date-fns';

export interface SmartSuggestion {
  id: string;
  title: string;
  description: string;
  type: 'task' | 'deadline' | 'workload' | 'priority' | 'collaboration';
  priority: 'low' | 'medium' | 'high';
  action?: string;
  data?: any;
}

export interface TaskData {
  id: string;
  title: string;
  description?: string;
  assigneeId: string;
  type: string;
  priority: 'Low' | 'Medium' | 'High';
  status: 'Pending' | 'In Progress' | 'Completed';
  dueDate: string;
  createdAt: string;
  updatedAt?: string;
  rating?: number;
  assignee?: { name: string; role: string };
}

export interface UserData {
  id: string;
  name: string;
  role: string;
  departmentId?: string;
  branchId?: string;
  isActive?: boolean;
}

export class SmartSuggestionEngine {
  private tasks: TaskData[];
  private users: UserData[];
  private currentUser: UserData;

  constructor(tasks: TaskData[], users: UserData[], currentUser: UserData) {
    this.tasks = tasks;
    this.users = users;
    this.currentUser = currentUser;
  }

  // Generate intelligent suggestions based on current data
  generateSuggestions(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];

    // Smart deadline suggestions
    suggestions.push(...this.generateDeadlineSuggestions());
    
    // Smart workload distribution
    suggestions.push(...this.generateWorkloadSuggestions());
    
    // Smart priority adjustments
    suggestions.push(...this.generatePrioritySuggestions());
    
    // Smart collaboration suggestions
    suggestions.push(...this.generateCollaborationSuggestions());
    
    // Smart task completion insights
    suggestions.push(...this.generateCompletionInsights());

    return suggestions.sort((a, b) => {
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
  }

  private generateDeadlineSuggestions(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    const today = new Date();
    const tomorrow = addDays(today, 1);
    const nextWeek = addWeeks(today, 1);

    // Find overdue tasks
    const overdueTasks = this.tasks.filter(task => 
      task.status !== 'Completed' && 
      new Date(task.dueDate) < today
    );

    if (overdueTasks.length > 0) {
      suggestions.push({
        id: 'overdue-tasks',
        title: `${overdueTasks.length} Overdue Tasks Detected`,
        description: `You have ${overdueTasks.length} overdue tasks that need immediate attention. Consider reassigning or extending deadlines.`,
        type: 'deadline',
        priority: 'high',
        action: 'review-overdue',
        data: { count: overdueTasks.length, tasks: overdueTasks }
      });
    }

    // Find tasks due tomorrow
    const tasksDueTomorrow = this.tasks.filter(task => 
      task.status !== 'Completed' && 
      format(new Date(task.dueDate), 'yyyy-MM-dd') === format(tomorrow, 'yyyy-MM-dd')
    );

    if (tasksDueTomorrow.length > 0) {
      suggestions.push({
        id: 'due-tomorrow',
        title: `${tasksDueTomorrow.length} Tasks Due Tomorrow`,
        description: `Plan ahead! ${tasksDueTomorrow.length} tasks are due tomorrow. Consider starting early or delegating.`,
        type: 'deadline',
        priority: 'medium',
        action: 'plan-tomorrow',
        data: { count: tasksDueTomorrow.length, tasks: tasksDueTomorrow }
      });
    }

    // Suggest optimal deadlines for weekend tasks
    const weekendTasks = this.tasks.filter(task => 
      task.status !== 'Completed' && 
      isWeekend(new Date(task.dueDate))
    );

    if (weekendTasks.length > 0) {
      suggestions.push({
        id: 'weekend-deadlines',
        title: 'Weekend Deadlines Detected',
        description: `${weekendTasks.length} tasks have weekend deadlines. Consider moving to weekdays for better completion rates.`,
        type: 'deadline',
        priority: 'low',
        action: 'adjust-weekends',
        data: { count: weekendTasks.length, tasks: weekendTasks }
      });
    }

    return suggestions;
  }

  private generateWorkloadSuggestions(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    
    // Calculate workload per user
    const workloadMap = new Map<string, { user: UserData; activeTasks: number; completedTasks: number }>();
    
    this.users.forEach(user => {
      const activeTasks = this.tasks.filter(task => 
        task.assigneeId === user.id && task.status !== 'Completed'
      ).length;
      const completedTasks = this.tasks.filter(task => 
        task.assigneeId === user.id && task.status === 'Completed'
      ).length;
      
      workloadMap.set(user.id, { user, activeTasks, completedTasks });
    });

    // Find overloaded users (>5 active tasks)
    const overloadedUsers = Array.from(workloadMap.values()).filter(data => data.activeTasks > 5);
    
    if (overloadedUsers.length > 0) {
      suggestions.push({
        id: 'overloaded-users',
        title: `${overloadedUsers.length} Team Members Overloaded`,
        description: `${overloadedUsers.map(u => u.user.name).join(', ')} have more than 5 active tasks. Consider redistributing workload.`,
        type: 'workload',
        priority: 'high',
        action: 'redistribute-tasks',
        data: { users: overloadedUsers }
      });
    }

    // Find underutilized users (<2 active tasks)
    const underutilizedUsers = Array.from(workloadMap.values()).filter(data => 
      data.activeTasks < 2 && data.user.isActive !== false
    );
    
    if (underutilizedUsers.length > 0 && overloadedUsers.length > 0) {
      suggestions.push({
        id: 'underutilized-users',
        title: `${underutilizedUsers.length} Team Members Available`,
        description: `${underutilizedUsers.map(u => u.user.name).join(', ')} have capacity for more tasks. Perfect for workload balancing.`,
        type: 'workload',
        priority: 'medium',
        action: 'assign-more-tasks',
        data: { users: underutilizedUsers }
      });
    }

    return suggestions;
  }

  private generatePrioritySuggestions(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    
    // Find high-priority tasks that have been pending for >3 days
    const stalledHighPriority = this.tasks.filter(task => {
      const daysSinceCreated = Math.floor((new Date().getTime() - new Date(task.createdAt).getTime()) / (1000 * 60 * 60 * 24));
      return task.priority === 'High' && task.status === 'Pending' && daysSinceCreated > 3;
    });

    if (stalledHighPriority.length > 0) {
      suggestions.push({
        id: 'stalled-high-priority',
        title: `${stalledHighPriority.length} High-Priority Tasks Stalled`,
        description: `High-priority tasks have been pending for over 3 days. Consider immediate action or reassignment.`,
        type: 'priority',
        priority: 'high',
        action: 'urgent-review',
        data: { tasks: stalledHighPriority }
      });
    }

    // Find low-priority tasks that might need priority boost
    const oldLowPriority = this.tasks.filter(task => {
      const daysSinceCreated = Math.floor((new Date().getTime() - new Date(task.createdAt).getTime()) / (1000 * 60 * 60 * 24));
      return task.priority === 'Low' && task.status !== 'Completed' && daysSinceCreated > 7;
    });

    if (oldLowPriority.length > 0) {
      suggestions.push({
        id: 'aging-low-priority',
        title: `${oldLowPriority.length} Low-Priority Tasks Aging`,
        description: `Low-priority tasks have been open for over a week. Consider priority adjustment or closure.`,
        type: 'priority',
        priority: 'low',
        action: 'review-priorities',
        data: { tasks: oldLowPriority }
      });
    }

    return suggestions;
  }

  private generateCollaborationSuggestions(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    
    // Find users who might need collaboration
    const isolatedUsers = this.users.filter(user => {
      const userTasks = this.tasks.filter(task => task.assigneeId === user.id);
      const recentTasks = userTasks.filter(task => {
        const daysSinceCreated = Math.floor((new Date().getTime() - new Date(task.createdAt).getTime()) / (1000 * 60 * 60 * 24));
        return daysSinceCreated <= 7;
      });
      return recentTasks.length > 3 && user.isActive !== false;
    });

    if (isolatedUsers.length > 0) {
      suggestions.push({
        id: 'collaboration-opportunity',
        title: `${isolatedUsers.length} Team Members May Need Support`,
        description: `${isolatedUsers.map(u => u.name).join(', ')} have multiple recent tasks. Consider peer collaboration or mentoring.`,
        type: 'collaboration',
        priority: 'medium',
        action: 'suggest-collaboration',
        data: { users: isolatedUsers }
      });
    }

    return suggestions;
  }

  private generateCompletionInsights(): SmartSuggestion[] {
    const suggestions: SmartSuggestion[] = [];
    
    // Calculate completion rate trends
    const last7Days = this.tasks.filter(task => {
      const daysSinceCompleted = task.status === 'Completed' && task.updatedAt
        ? Math.floor((new Date().getTime() - new Date(task.updatedAt).getTime()) / (1000 * 60 * 60 * 24))
        : 999;
      return daysSinceCompleted <= 7;
    });

    const last14Days = this.tasks.filter(task => {
      const daysSinceCompleted = task.status === 'Completed' && task.updatedAt
        ? Math.floor((new Date().getTime() - new Date(task.updatedAt).getTime()) / (1000 * 60 * 60 * 24))
        : 999;
      return daysSinceCompleted <= 14;
    });

    if (last7Days.length > last14Days.length / 2) {
      suggestions.push({
        id: 'improving-productivity',
        title: 'Productivity Trend Improving',
        description: `Great work! Task completion rate has increased by ${Math.round(((last7Days.length - (last14Days.length / 2)) / (last14Days.length / 2)) * 100)}% this week.`,
        type: 'task',
        priority: 'low',
        action: 'celebrate-progress',
        data: { improvement: Math.round(((last7Days.length - (last14Days.length / 2)) / (last14Days.length / 2)) * 100) }
      });
    }

    // Find tasks with consistently low ratings
    const lowRatedTasks = this.tasks.filter(task => 
      task.rating && task.rating < 3 && task.status === 'Completed'
    );

    if (lowRatedTasks.length > 0) {
      suggestions.push({
        id: 'quality-improvement',
        title: `${lowRatedTasks.length} Tasks Need Quality Review`,
        description: `Some completed tasks received low ratings. Consider process improvements or additional training.`,
        type: 'task',
        priority: 'medium',
        action: 'improve-quality',
        data: { tasks: lowRatedTasks }
      });
    }

    return suggestions;
  }
}

// Smart auto-complete for task titles
export const generateTaskTitleSuggestions = (partial: string, existingTasks: TaskData[]): string[] => {
  const suggestions: string[] = [];
  
  // Common task patterns
  const patterns = [
    'Review and approve',
    'Analyze and report',
    'Implement new feature',
    'Fix bug in',
    'Update documentation for',
    'Prepare presentation on',
    'Conduct meeting with',
    'Test and validate',
    'Deploy to production',
    'Optimize performance of',
    'Research and document',
    'Train team on',
    'Monitor and maintain',
    'Backup and secure',
    'Integrate with'
  ];

  // Find patterns that match the partial input
  const matchingPatterns = patterns.filter(pattern => 
    pattern.toLowerCase().includes(partial.toLowerCase())
  );

  suggestions.push(...matchingPatterns);

  // Add context-aware suggestions based on existing tasks
  const taskWords = existingTasks.flatMap(task => task.title.split(' '));
  const commonWords = Array.from(new Set(taskWords))
    .filter(word => word.length > 3)
    .filter(word => word.toLowerCase().includes(partial.toLowerCase()))
    .slice(0, 3);

  suggestions.push(...commonWords.map(word => `${partial} ${word}`));

  return suggestions.slice(0, 5);
};

// Smart deadline suggestions based on task complexity
export const suggestOptimalDeadline = (taskTitle: string, priority: string, assigneeWorkload: number): Date => {
  const today = new Date();
  let baseDays = 3; // Default 3 days

  // Adjust based on task complexity (inferred from title)
  const complexityKeywords = ['implement', 'develop', 'build', 'create', 'design', 'analyze', 'research'];
  const simpleKeywords = ['review', 'update', 'fix', 'test', 'deploy', 'backup'];

  if (complexityKeywords.some(keyword => taskTitle.toLowerCase().includes(keyword))) {
    baseDays = 7; // Complex tasks get more time
  } else if (simpleKeywords.some(keyword => taskTitle.toLowerCase().includes(keyword))) {
    baseDays = 2; // Simple tasks get less time
  }

  // Adjust based on priority
  if (priority === 'High') {
    baseDays = Math.max(1, baseDays - 1);
  } else if (priority === 'Low') {
    baseDays = baseDays + 2;
  }

  // Adjust based on assignee workload
  if (assigneeWorkload > 5) {
    baseDays = baseDays + 2; // Give more time if overloaded
  } else if (assigneeWorkload < 2) {
    baseDays = Math.max(1, baseDays - 1); // Less time if underutilized
  }

  // Skip weekends for business tasks
  let suggestedDate = addDays(today, baseDays);
  while (isWeekend(suggestedDate)) {
    suggestedDate = addDays(suggestedDate, 1);
  }

  return suggestedDate;
};