/**
 * Central revenue calculation utilities to ensure consistency across the entire platform
 * All revenue calculations must use ONLY salesApproved amounts (never salesAmount)
 * Role-based filtering ensures users only see revenue from their authorized scope
 * 
 * CRITICAL BUSINESS RULE: Revenue = SUM(salesApproved) where salesApproved > 0
 * This ensures only manager-approved sales count toward organizational revenue
 */

export interface RevenueCalculationOptions {
  tasks: any[];
  users?: any[];
  userRole?: string;
  userId?: string;
  branchId?: string;
  departmentId?: string;
  timeRange?: {
    startDate: Date;
    endDate: Date;
  };
}

/**
 * Calculate total revenue for a user based on their role and scope
 * CRITICAL: Only uses salesApproved amounts (approved revenue)
 */
export const calculateRoleBasedRevenue = (options: RevenueCalculationOptions): number => {
  const { tasks, userRole, userId, branchId, departmentId, users, timeRange } = options;
  
  if (!tasks || tasks.length === 0) return 0;
  
  let filteredTasks = tasks;
  
  // Apply role-based filtering
  if (userRole === 'Employee' || userRole === 'Intern') {
    // Employee/Intern: Only their own approved revenue
    filteredTasks = tasks.filter(task => task.assigneeId === userId);
  } else if (userRole === 'Coordinator') {
    // Coordinator: Revenue from users in their department only
    if (users && departmentId) {
      const departmentUserIds = users
        .filter(user => user.departmentId === departmentId)
        .map(user => user.id);
      filteredTasks = tasks.filter(task => departmentUserIds.includes(task.assigneeId));
    }
  } else if (userRole === 'Branch Manager') {
    // Branch Manager: Revenue from users in their branch only
    if (users && branchId) {
      const branchUserIds = users
        .filter(user => user.branchId === branchId)
        .map(user => user.id);
      filteredTasks = tasks.filter(task => branchUserIds.includes(task.assigneeId));
    }
  } else if (userRole === 'Admin') {
    // Admin: All organization revenue
    // No additional filtering needed
  }
  
  // Apply time range filtering if provided
  // Filter by approval date for ALL users - time filter should work consistently
  if (timeRange) {
    filteredTasks = filteredTasks.filter(task => {
      // Handle both camelCase (approvedAt) and snake_case (approved_at) from API
      const approvedAt = task.approvedAt || task.approved_at;
      if (!approvedAt) return false;
      const approvedDate = new Date(approvedAt);
      return approvedDate >= timeRange.startDate && approvedDate <= timeRange.endDate;
    });
  }
  
  // Calculate revenue using ONLY salesApproved amounts that have been APPROVED
  return filteredTasks
    .filter(task => {
      // Handle both camelCase and snake_case field names
      const approvedAt = task.approvedAt || task.approved_at;
      const salesApproved = task.salesApproved || task.sales_approved;
      

      
      return task.type === 'Sales' && 
             salesApproved && 
             parseFloat(salesApproved) > 0 &&
             approvedAt; // Only count approved sales
    })
    .reduce((sum, task) => {
      const salesApproved = task.salesApproved || task.sales_approved;
      return sum + parseFloat(salesApproved || '0');
    }, 0);
};

/**
 * Get revenue breakdown by time period (daily, weekly, monthly)
 */
export const getRevenueTimeline = (options: RevenueCalculationOptions, period: 'daily' | 'weekly' | 'monthly' = 'daily') => {
  const { tasks, userRole, userId, branchId, departmentId, users, timeRange } = options;
  
  // Get role-based filtered tasks
  const filteredTasks = tasks.filter(task => {
    let isInScope = true;
    
    // Apply role-based filtering
    if (userRole === 'Employee' || userRole === 'Intern') {
      isInScope = task.assigneeId === userId;
    } else if (userRole === 'Coordinator' && users && departmentId) {
      const departmentUserIds = users
        .filter(user => user.departmentId === departmentId)
        .map(user => user.id);
      isInScope = departmentUserIds.includes(task.assigneeId);
    } else if (userRole === 'Branch Manager' && users && branchId) {
      const branchUserIds = users
        .filter(user => user.branchId === branchId)
        .map(user => user.id);
      isInScope = branchUserIds.includes(task.assigneeId);
    }
    
    // Only include sales tasks with approved amounts - check for approval date
    const approvedAt = task.approvedAt || task.approved_at;
    const salesApproved = task.salesApproved || task.sales_approved;
    
    return isInScope && 
           task.type === 'Sales' && 
           salesApproved && 
           parseFloat(salesApproved) > 0 &&
           approvedAt;
  });
  
  // Group by time period
  const grouped: { [key: string]: number } = {};
  
  filteredTasks.forEach(task => {
    // Handle both camelCase and snake_case field names  
    const approvedAt = task.approvedAt || task.approved_at;
    const approvedDate = new Date(approvedAt);
    let key: string;
    
    switch (period) {
      case 'daily':
        key = approvedDate.toISOString().split('T')[0];
        break;
      case 'weekly':
        const weekStart = new Date(approvedDate);
        weekStart.setDate(approvedDate.getDate() - approvedDate.getDay());
        key = weekStart.toISOString().split('T')[0];
        break;
      case 'monthly':
        key = `${approvedDate.getFullYear()}-${String(approvedDate.getMonth() + 1).padStart(2, '0')}`;
        break;
    }
    
    const salesApproved = task.salesApproved || task.sales_approved;
    grouped[key] = (grouped[key] || 0) + parseFloat(salesApproved || '0');
  });
  
  return Object.entries(grouped)
    .map(([date, revenue]) => ({ date, revenue }))
    .sort((a, b) => a.date.localeCompare(b.date));
};

/**
 * Get revenue statistics for dashboard cards
 */
export const getRevenueStats = (options: RevenueCalculationOptions) => {
  const revenue = calculateRoleBasedRevenue(options);
  const timeline = getRevenueTimeline(options, 'daily');
  
  // Calculate trend (comparing last 7 days vs previous 7 days)
  const now = new Date();
  const last7Days = timeline.filter(item => {
    const itemDate = new Date(item.date);
    const diffTime = now.getTime() - itemDate.getTime();
    const diffDays = diffTime / (1000 * 3600 * 24);
    return diffDays <= 7 && diffDays >= 0;
  });
  
  const previous7Days = timeline.filter(item => {
    const itemDate = new Date(item.date);
    const diffTime = now.getTime() - itemDate.getTime();
    const diffDays = diffTime / (1000 * 3600 * 24);
    return diffDays <= 14 && diffDays > 7;
  });
  
  const last7DaysRevenue = last7Days.reduce((sum, item) => sum + item.revenue, 0);
  const previous7DaysRevenue = previous7Days.reduce((sum, item) => sum + item.revenue, 0);
  
  const trend = previous7DaysRevenue > 0 
    ? ((last7DaysRevenue - previous7DaysRevenue) / previous7DaysRevenue) * 100
    : 0;
  
  return {
    totalRevenue: revenue,
    trend: Math.round(trend * 10) / 10,
    trendDirection: trend > 0 ? 'up' : trend < 0 ? 'down' : 'neutral',
    timeline
  };
};

/**
 * Validate that a revenue calculation is using approved amounts only
 * Development helper to ensure data consistency
 */
export const validateRevenueCalculation = (tasks: any[], calculatedRevenue: number): boolean => {
  const expectedRevenue = tasks
    .filter(task => 
      task.type === 'Sales' && 
      task.salesApproved && 
      parseFloat(task.salesApproved) > 0
    )
    .reduce((sum, task) => sum + parseFloat(task.salesApproved || '0'), 0);
  
  return Math.abs(calculatedRevenue - expectedRevenue) < 0.01; // Allow for floating point precision
};