import { isWithinInterval, parseISO } from 'date-fns';
import { TimeRange } from '../components/TimeFilter';

export const filterDataByTimeRange = <T extends Record<string, any>>(
  data: T[],
  timeRange: TimeRange,
  dateField: keyof T
): T[] => {
  if (!data || !timeRange) return data;

  return data.filter((item) => {
    const itemDate = item[dateField];
    if (!itemDate) return false;

    // Handle both Date objects and ISO string dates
    let date: Date;
    if (itemDate instanceof Date) {
      date = itemDate;
    } else if (typeof itemDate === 'string') {
      date = parseISO(itemDate);
    } else {
      return false;
    }

    return isWithinInterval(date, {
      start: timeRange.startDate,
      end: timeRange.endDate
    });
  });
};

// Helper function to filter tasks by time range
export const filterTasksByTimeRange = (tasks: any[], timeRange: TimeRange) => {
  return filterDataByTimeRange(tasks, timeRange, 'createdAt');
};

// Helper function to filter completed tasks by completion date
export const filterCompletedTasksByTimeRange = (tasks: any[], timeRange: TimeRange) => {
  const completedTasks = tasks.filter(task => task.status === 'Completed' && task.completedAt);
  return filterDataByTimeRange(completedTasks, timeRange, 'completedAt');
};

// Helper function to calculate user performance within time range
export const calculateUserPerformanceInTimeRange = (
  users: any[], 
  tasks: any[], 
  timeRange: TimeRange
) => {
  const filteredTasks = filterTasksByTimeRange(tasks, timeRange);
  const completedTasks = filterCompletedTasksByTimeRange(tasks, timeRange);

  return users.map(user => {
    const userTasks = filteredTasks.filter(task => task.assigneeId === user.id);
    const userCompletedTasks = completedTasks.filter(task => task.assigneeId === user.id);
    
    const completionRate = userTasks.length > 0 
      ? Math.round((userCompletedTasks.length / userTasks.length) * 100)
      : 0;

    const averageRating = userCompletedTasks.length > 0
      ? userCompletedTasks
          .filter(task => task.rating)
          .reduce((sum, task) => sum + task.rating, 0) / userCompletedTasks.filter(task => task.rating).length
      : 0;

    const totalRevenue = userTasks
      .filter(task => task.type === 'Sales' && task.salesApproved && parseFloat(task.salesApproved) > 0 && task.approvedAt)
      .reduce((sum, task) => sum + parseFloat(task.salesApproved || '0'), 0);

    return {
      ...user,
      timeRangeStats: {
        totalTasks: userTasks.length,
        completedTasks: userCompletedTasks.length,
        completionRate,
        averageRating: Math.round(averageRating * 10) / 10,
        totalRevenue
      }
    };
  });
};

// Helper function to get top performers within time range
export const getTopPerformersInTimeRange = (
  users: any[], 
  tasks: any[], 
  timeRange: TimeRange,
  limit = 5
) => {
  const usersWithStats = calculateUserPerformanceInTimeRange(users, tasks, timeRange);
  
  return usersWithStats
    .filter(user => user.timeRangeStats.totalTasks > 0) // Only users with tasks in this period
    .sort((a, b) => {
      // Sort by completion rate first, then by total completed tasks
      if (b.timeRangeStats.completionRate !== a.timeRangeStats.completionRate) {
        return b.timeRangeStats.completionRate - a.timeRangeStats.completionRate;
      }
      return b.timeRangeStats.completedTasks - a.timeRangeStats.completedTasks;
    })
    .slice(0, limit);
};

// Helper function to calculate revenue within time range
export const calculateRevenueInTimeRange = (tasks: any[], timeRange: TimeRange) => {
  // Only count approved sales amounts - filter by approval date
  // This matches when revenue was actually recognized in accounting
  const approvedSalesInRange = tasks.filter(task => {
    // Must be sales task with approved amount and approval date
    if (task.type !== 'Sales' || !task.salesApproved || parseFloat(task.salesApproved) <= 0 || !task.approvedAt) {
      return false;
    }
    
    // Filter by approval date within time range
    const approvedDate = new Date(task.approvedAt);
    return approvedDate >= timeRange.startDate && approvedDate <= timeRange.endDate;
  });

  return approvedSalesInRange.reduce((total, task) => {
    return total + parseFloat(task.salesApproved || '0');
  }, 0);
};

// Helper function to calculate task statistics within time range
export const calculateTaskStatsInTimeRange = (tasks: any[], timeRange: TimeRange) => {
  const filteredTasks = filterTasksByTimeRange(tasks, timeRange);
  const completedTasks = filterCompletedTasksByTimeRange(tasks, timeRange);
  
  const pendingTasks = filteredTasks.filter(task => task.status === 'Pending');
  const inProgressTasks = filteredTasks.filter(task => task.status === 'In Progress');
  
  // Calculate overdue tasks within the time range
  const now = new Date();
  const overdueTasks = filteredTasks.filter(task => {
    if (task.status === 'Completed') return false;
    const dueDate = new Date(task.dueDate);
    return dueDate < now;
  });

  return {
    total: filteredTasks.length,
    completed: completedTasks.length,
    pending: pendingTasks.length,
    inProgress: inProgressTasks.length,
    overdue: overdueTasks.length,
    completionRate: filteredTasks.length > 0 
      ? Math.round((completedTasks.length / filteredTasks.length) * 100)
      : 0
  };
};