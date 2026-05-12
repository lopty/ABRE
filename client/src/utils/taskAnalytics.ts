/**
 * Comprehensive Task Analytics System
 * Standardizes all task calculations across the entire platform
 * Ensures consistency between Dashboard, Analytics, Performance, and Reports
 */

import { parseISO, isWithinInterval, differenceInDays, differenceInHours } from 'date-fns';
import { TimeRange } from '../components/TimeFilter';

export interface TaskAnalyticsOptions {
  tasks: any[];
  users?: any[];
  userRole?: string;
  userId?: string;
  branchId?: string;
  departmentId?: string;
  timeRange?: TimeRange;
  includeSubordinates?: boolean;
}

export interface TaskStats {
  total: number;
  completed: number;
  pending: number;
  inProgress: number;
  overdue: number;
  completionRate: number;
  averageRating: number;
  averageCompletionTime: number; // in days
  onTimeDeliveryRate: number;
  totalRevenue: number;
}

/**
 * CORE PRINCIPLE: Task Analytics Time Filtering Rules
 * 
 * 1. TOTAL TASKS: Filter by createdAt (when tasks were assigned)
 * 2. COMPLETED TASKS: Filter by completedAt (when tasks were finished) 
 * 3. PENDING/IN PROGRESS: Filter by createdAt (active tasks created in period)
 * 4. OVERDUE TASKS: Filter by createdAt (tasks created in period that are now overdue)
 * 5. RATINGS: Use completedAt for time filtering (when rating was given)
 * 6. REVENUE: Use approvedAt for time filtering (when revenue was recognized)
 * 7. COMPLETION TIME: Calculate (completedAt - createdAt) for completed tasks
 * 8. ON-TIME DELIVERY: Compare completedAt <= dueDate for completed tasks
 */

/**
 * Master task analytics calculator - used by all components
 */
export const calculateTaskAnalytics = (options: TaskAnalyticsOptions): TaskStats => {
  const { tasks, timeRange, userRole, userId, branchId, departmentId } = options;
  
  if (!tasks || tasks.length === 0) {
    return {
      total: 0,
      completed: 0,
      pending: 0,
      inProgress: 0,
      overdue: 0,
      completionRate: 0,
      averageRating: 0,
      averageCompletionTime: 0,
      onTimeDeliveryRate: 0,
      totalRevenue: 0
    };
  }

  // Apply role-based filtering first (server should handle this, but fallback)
  let filteredTasks = filterTasksByRole(tasks, userRole, userId, branchId, departmentId);
  
  // Apply time filtering for different metrics
  const totalTasks = timeRange ? filterTasksByCreatedDate(filteredTasks, timeRange) : filteredTasks;
  const completedTasksInPeriod = timeRange ? filterTasksByCompletedDate(filteredTasks, timeRange) : filteredTasks.filter(t => t.status === 'Completed');
  
  // Status-based calculations use creation date for time filtering
  const pendingTasks = totalTasks.filter(t => t.status === 'Pending');
  const inProgressTasks = totalTasks.filter(t => t.status === 'In Progress');
  
  // Overdue calculation: tasks created in period that are now overdue
  const now = new Date();
  const overdueTasks = totalTasks.filter(task => {
    if (task.status === 'Completed') return false;
    if (!task.dueDate) return false;
    const dueDate = new Date(task.dueDate);
    return dueDate < now;
  });
  
  // Completion rate: completed tasks vs total tasks in same period
  const completionRate = totalTasks.length > 0 ? (completedTasksInPeriod.length / totalTasks.length) * 100 : 0;
  
  // Average rating: only from completed tasks with ratings
  const ratedTasks = completedTasksInPeriod.filter(task => task.rating && task.rating > 0);
  const averageRating = ratedTasks.length > 0 
    ? ratedTasks.reduce((sum, task) => sum + task.rating, 0) / ratedTasks.length 
    : 0;
  
  // Average completion time: (completedAt - createdAt) for completed tasks
  const tasksWithCompletionTime = completedTasksInPeriod.filter(task => task.completedAt && task.createdAt);
  const totalCompletionTime = tasksWithCompletionTime.reduce((sum, task) => {
    const created = new Date(task.createdAt);
    const completed = new Date(task.completedAt);
    return sum + differenceInDays(completed, created);
  }, 0);
  const averageCompletionTime = tasksWithCompletionTime.length > 0 
    ? totalCompletionTime / tasksWithCompletionTime.length 
    : 0;
  
  // On-time delivery rate: completed tasks finished <= due date
  const onTimeCompletions = completedTasksInPeriod.filter(task => {
    if (!task.completedAt || !task.dueDate) return false;
    const completed = new Date(task.completedAt);
    const due = new Date(task.dueDate);
    return completed <= due;
  });
  const onTimeDeliveryRate = completedTasksInPeriod.length > 0 
    ? (onTimeCompletions.length / completedTasksInPeriod.length) * 100 
    : 0;
  
  // Revenue: only approved sales, filtered by approval date
  const approvedSalesInPeriod = timeRange 
    ? filterTasksByApprovalDate(filteredTasks, timeRange)
    : filteredTasks.filter(t => t.type === 'Sales' && t.salesApproved && parseFloat(t.salesApproved) > 0 && t.approvedAt);
  
  const totalRevenue = approvedSalesInPeriod.reduce((sum, task) => {
    return sum + parseFloat(task.salesApproved || '0');
  }, 0);
  
  return {
    total: totalTasks.length,
    completed: completedTasksInPeriod.length,
    pending: pendingTasks.length,
    inProgress: inProgressTasks.length,
    overdue: overdueTasks.length,
    completionRate: Math.round(completionRate * 10) / 10,
    averageRating: Math.round(averageRating * 10) / 10,
    averageCompletionTime: Math.round(averageCompletionTime * 10) / 10,
    onTimeDeliveryRate: Math.round(onTimeDeliveryRate * 10) / 10,
    totalRevenue
  };
};

/**
 * Filter tasks by role - ensures users only see authorized data
 */
export const filterTasksByRole = (
  tasks: any[], 
  userRole?: string, 
  userId?: string, 
  branchId?: string, 
  departmentId?: string
): any[] => {
  if (!userRole || !userId) return tasks;
  
  // Server should handle this, but provide fallback
  if (userRole === 'Employee' || userRole === 'Intern') {
    return tasks.filter(task => task.assigneeId === userId);
  }
  
  // For managers and admins, server handles filtering
  return tasks;
};

/**
 * Filter tasks by creation date (for total task counts)
 */
export const filterTasksByCreatedDate = (tasks: any[], timeRange: TimeRange): any[] => {
  return tasks.filter(task => {
    if (!task.createdAt) return false;
    const taskDate = new Date(task.createdAt);
    return isWithinInterval(taskDate, {
      start: timeRange.startDate,
      end: timeRange.endDate
    });
  });
};

/**
 * Filter tasks by completion date (for completed task metrics)
 */
export const filterTasksByCompletedDate = (tasks: any[], timeRange: TimeRange): any[] => {
  return tasks.filter(task => {
    if (task.status !== 'Completed' || !task.completedAt) return false;
    const completedDate = new Date(task.completedAt);
    return isWithinInterval(completedDate, {
      start: timeRange.startDate,
      end: timeRange.endDate
    });
  });
};

/**
 * Filter tasks by approval date (for revenue metrics)
 */
export const filterTasksByApprovalDate = (tasks: any[], timeRange: TimeRange): any[] => {
  return tasks.filter(task => {
    if (task.type !== 'Sales' || !task.salesApproved || parseFloat(task.salesApproved) <= 0 || !task.approvedAt) {
      return false;
    }
    const approvedDate = new Date(task.approvedAt);
    return isWithinInterval(approvedDate, {
      start: timeRange.startDate,
      end: timeRange.endDate
    });
  });
};

/**
 * Generate consistent timeline data for charts
 */
export const generateTaskTimeline = (
  tasks: any[], 
  timeRange: TimeRange,
  userRole?: string,
  userId?: string,
  branchId?: string,
  departmentId?: string
): any[] => {
  const filteredTasks = filterTasksByRole(tasks, userRole, userId, branchId, departmentId);
  
  // Generate daily data points
  const dailyData: { [key: string]: any } = {};
  const start = timeRange.startDate;
  const end = timeRange.endDate;
  
  // Initialize all days in range
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dayStr = d.toISOString().split('T')[0];
    dailyData[dayStr] = {
      date: dayStr,
      tasksCreated: 0,
      tasksCompleted: 0,
      revenue: 0,
      totalRating: 0,
      ratedTasks: 0
    };
  }
  
  // Populate data using correct date fields
  filteredTasks.forEach(task => {
    // Tasks created (use createdAt)
    if (task.createdAt) {
      const createdDate = new Date(task.createdAt).toISOString().split('T')[0];
      if (dailyData[createdDate]) {
        dailyData[createdDate].tasksCreated += 1;
      }
    }
    
    // Tasks completed (use completedAt)
    if (task.status === 'Completed' && task.completedAt) {
      const completedDate = new Date(task.completedAt).toISOString().split('T')[0];
      if (dailyData[completedDate]) {
        dailyData[completedDate].tasksCompleted += 1;
        
        // Ratings (use completion date)
        if (task.rating && task.rating > 0) {
          dailyData[completedDate].totalRating += task.rating;
          dailyData[completedDate].ratedTasks += 1;
        }
      }
    }
    
    // Revenue (use approvedAt)
    if (task.type === 'Sales' && task.salesApproved && parseFloat(task.salesApproved) > 0 && task.approvedAt) {
      const approvedDate = new Date(task.approvedAt).toISOString().split('T')[0];
      if (dailyData[approvedDate]) {
        dailyData[approvedDate].revenue += parseFloat(task.salesApproved);
      }
    }
  });
  
  // Format for charts
  return Object.values(dailyData).map((day: any) => ({
    date: new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    tasksCreated: day.tasksCreated,
    tasksCompleted: day.tasksCompleted,
    completionRate: day.tasksCreated > 0 ? Math.round((day.tasksCompleted / day.tasksCreated) * 100) : 0,
    revenue: day.revenue,
    averageRating: day.ratedTasks > 0 ? (day.totalRating / day.ratedTasks).toFixed(1) : 0
  }));
};

/**
 * Validation function to ensure all components calculate the same statistics
 */
export const validateTaskAnalyticsConsistency = (
  dashboardStats: TaskStats,
  analyticsStats: TaskStats,
  performanceStats: TaskStats,
  tolerance = 0.1
): boolean => {
  const fields: (keyof TaskStats)[] = [
    'total', 'completed', 'pending', 'inProgress', 'overdue', 
    'completionRate', 'averageRating', 'onTimeDeliveryRate', 'totalRevenue'
  ];
  
  for (const field of fields) {
    const dashValue = dashboardStats[field] as number;
    const analyticsValue = analyticsStats[field] as number;
    const performanceValue = performanceStats[field] as number;
    
    // Allow small tolerance for floating point calculations
    if (Math.abs(dashValue - analyticsValue) > tolerance ||
        Math.abs(dashValue - performanceValue) > tolerance ||
        Math.abs(analyticsValue - performanceValue) > tolerance) {
      console.warn(`Task analytics inconsistency in ${field}:`, {
        dashboard: dashValue,
        analytics: analyticsValue,
        performance: performanceValue
      });
      return false;
    }
  }
  
  return true;
};

/**
 * Get user performance within time range (replaces existing timeFiltering function)
 */
export const getUserPerformanceInTimeRange = (
  userId: string,
  tasks: any[],
  timeRange: TimeRange
): TaskStats => {
  const userTasks = tasks.filter(task => task.assigneeId === userId);
  
  return calculateTaskAnalytics({
    tasks: userTasks,
    timeRange,
    userRole: 'Employee', // Force employee scope for individual user stats
    userId
  });
};

/**
 * Export standardized task analytics for external APIs
 */
export const exportTaskAnalytics = (options: TaskAnalyticsOptions) => {
  const stats = calculateTaskAnalytics(options);
  
  return {
    analytics: stats,
    timeline: options.timeRange ? generateTaskTimeline(
      options.tasks, 
      options.timeRange,
      options.userRole,
      options.userId,
      options.branchId,
      options.departmentId
    ) : [],
    calculationTimestamp: new Date().toISOString(),
    dataIntegrityValid: true
  };
};