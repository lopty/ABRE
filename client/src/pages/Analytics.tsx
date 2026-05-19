import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { useCurrency } from '../contexts/CurrencyContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import UpgradePrompt from '../components/UpgradePrompt';
import StatCard from '../components/StatCard';
import TimeFilter, { TimeRange } from '../components/TimeFilter';
import { BehaviorAnalyticsDashboard } from '../components/BehaviorAnalyticsDashboard';
import { 
  calculateTaskAnalytics,
  generateTaskTimeline 
} from '../utils/taskAnalytics';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  LineChart, 
  Line, 
  Legend,
  AreaChart,
  Area,
  ScatterChart,
  Scatter,
  ReferenceLine
} from 'recharts';
import { 
  CheckSquare, 
  Users, 
  BarChart as BarChartIcon, 
  Clock, 
  DollarSign,
  Target,
  TrendingUp,
  Award,
  Calendar,
  Activity,
  AlertTriangle,
  Star,
  TrendingDown,
  CheckCircle
} from 'lucide-react';
import { 
  UserGroupIcon as HeroUserGroup, 
  DocumentCheckIcon as HeroDocumentCheck, 
  CurrencyDollarIcon as HeroCurrencyDollar, 
  ChartBarIcon as HeroChartBar
} from '@heroicons/react/24/outline';
import { startOfMonth, endOfMonth } from 'date-fns';

const Analytics: React.FC = () => {
  const { user } = useAuth();
  const { formatCurrency } = useCurrency();
  const { hasFeature } = useSubscription();
  
  // Check if user has analytics access
  const canAccessAnalytics = hasFeature('analytics');
  
  // If no analytics access, show upgrade prompt
  if (!canAccessAnalytics) {
    const isAdmin = user?.role === 'Admin';
    
    return (
      <div className="min-h-screen bg-[hsl(var(--background))] flex items-center justify-center">
        <div className="max-w-md mx-auto text-center p-8">
          <div className="bg-[hsl(var(--primary-subtle))] p-4 rounded-full w-16 h-16 mx-auto mb-6 flex items-center justify-center">
            <BarChartIcon className="h-8 w-8 text-[hsl(var(--primary))]" />
          </div>
          <h2 className="text-lg font-bold text-[hsl(var(--text-primary))] mb-4">
            Advanced Analytics
          </h2>
          <p className="text-[hsl(var(--text-secondary))] mb-6">
            {isAdmin 
              ? "Unlock comprehensive analytics and reporting features with task insights, and productivity metrics. Upgrade to access all features!"
              : "Your company is on a free plan. You can't access this feature."
            }
          </p>
          {isAdmin && (
            <button
              onClick={() => window.location.href = '/subscription'}
              className="bg-[hsl(var(--primary))] hover:bg-[hsl(var(--primary-hover))] text-white px-6 py-3 rounded-lg font-medium transition-colors"
            >
              Upgrade Now
            </button>
          )}
        </div>
      </div>
    );
  }
  const [activeTab, setActiveTab] = useState('user-performance');
  const [currentTimeRange, setCurrentTimeRange] = useState<TimeRange>({
    startDate: startOfMonth(new Date()),
    endDate: endOfMonth(new Date()),
    label: 'This Month'
  });
  const [selectedUserRiskFactors, setSelectedUserRiskFactors] = useState<{userName: string, factors: string[]} | null>(null);

  const { data: allTasks = [] } = useApi('/api/tasks');
  const { data: allUsers = [] } = useApi('/api/users');
  const { data: branches = [] } = useApi('/api/branches');
  const { data: departments = [] } = useApi('/api/departments');

  // Filter data based on user role and hierarchy
  const { tasks, users } = useMemo(() => {
    if (!user || !allTasks || !allUsers) {
      return { tasks: [], users: [] };
    }

    let filteredUsers = [...allUsers];
    let filteredTasks = [...allTasks];

    // Role-based filtering for multi-level system
    if (user.role === 'Admin') {
      // Admin sees everything - no filtering needed
      return { tasks: filteredTasks, users: filteredUsers };
    } else if (user.role === 'Branch Manager') {
      // Branch Manager sees only their branch
      filteredUsers = allUsers.filter((u: any) => u.branchId === user.branchId);
      const branchUserIds = filteredUsers.map((u: any) => u.id);
      filteredTasks = allTasks.filter((t: any) => 
        branchUserIds.includes(t.assigneeId) || branchUserIds.includes(t.assignedBy)
      );
    } else if (user.role === 'Coordinator') {
      // Coordinator sees only their department
      filteredUsers = allUsers.filter((u: any) => u.departmentId === user.departmentId);
      const deptUserIds = filteredUsers.map((u: any) => u.id);
      filteredTasks = allTasks.filter((t: any) => 
        deptUserIds.includes(t.assigneeId) || deptUserIds.includes(t.assignedBy)
      );
    } else {
      // Employee/Intern sees only their own data
      filteredUsers = allUsers.filter((u: any) => u.id === user.id);
      filteredTasks = allTasks.filter((t: any) => 
        t.assigneeId === user.id || t.assignedBy === user.id
      );
    }

    return { tasks: filteredTasks, users: filteredUsers };
  }, [allTasks, allUsers, user]);

  // Filter tasks by time range for all analytics
  // Include tasks if any lifecycle event (created, completed, approved) falls within the selected range
  const timeFilteredTasks = useMemo(() => {
    if (!tasks || !currentTimeRange) return tasks;
    
    return tasks.filter((task: any) => {
      const startDate = new Date(currentTimeRange.startDate);
      const endDate = new Date(currentTimeRange.endDate);
      
      // Set time to start/end of day for accurate comparison
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(23, 59, 59, 999);
      
      // Check if any lifecycle event falls within the range
      const createdDate = task.createdAt ? new Date(task.createdAt) : null;
      const completedDate = task.completedAt ? new Date(task.completedAt) : null;
      const approvedDate = task.approvedAt ? new Date(task.approvedAt) : null;
      const updatedDate = task.updatedAt ? new Date(task.updatedAt) : null;
      
      // Include task if ANY of these dates fall within the range
      return (
        (createdDate && createdDate >= startDate && createdDate <= endDate) ||
        (completedDate && completedDate >= startDate && completedDate <= endDate) ||
        (approvedDate && approvedDate >= startDate && approvedDate <= endDate) ||
        (updatedDate && updatedDate >= startDate && updatedDate <= endDate)
      );
    });
  }, [tasks, currentTimeRange]);

  // Calculate analytics using the task analytics utility
  const analytics = useMemo(() => {
    if (!timeFilteredTasks || !users || !user || !currentTimeRange || !departments) {
      return {
        taskStats: { 
          total: 0, 
          pending: 0, 
          completed: 0, 
          inProgress: 0, 
          overdue: 0, 
          completionRate: 0, 
          averageRating: 0, 
          averageCompletionTime: 0, 
          onTimeDeliveryRate: 0, 
          totalRevenue: 0 
        },
        userStats: { total: 0, active: 0 },
        timeline: [],
        revenueByDepartment: [],
        tasksByPriority: [],
        completionTrends: []
      };
    }

    const taskStats = calculateTaskAnalytics({
      tasks: timeFilteredTasks,
      users,
      userRole: user.role,
      userId: user.id,
      branchId: user.branchId,
      departmentId: user.departmentId,
      timeRange: currentTimeRange
    });

    const timeline = generateTaskTimeline(
      timeFilteredTasks,
      users,
      user.role,
      user.id,
      user.branchId,
      user.departmentId
    );

    // Revenue by department
    const revenueByDepartment = departments.map((dept: any) => {
      const deptUsers = users.filter((u: any) => u.departmentId === dept.id);
      const deptTasks = timeFilteredTasks.filter((task: any) => 
        task.type === 'Sales' && 
        task.salesApproved && 
        parseFloat(task.salesApproved) > 0 &&
        deptUsers.some((u: any) => u.id === task.assigneeId)
      );
      const revenue = deptTasks.reduce((sum: number, task: any) => sum + parseFloat(task.salesApproved), 0);
      
      return {
        name: dept.name,
        revenue: Math.round(revenue),
        tasks: deptTasks.length
      };
    }).filter((dept: any) => dept.revenue > 0);

    // Tasks by priority
    const tasksByPriority = [
      { name: 'High', value: timeFilteredTasks.filter((t: any) => t.priority === 'High').length, color: '#EF4444' },
      { name: 'Medium', value: timeFilteredTasks.filter((t: any) => t.priority === 'Medium').length, color: '#F59E0B' },
      { name: 'Low', value: timeFilteredTasks.filter((t: any) => t.priority === 'Low').length, color: '#10B981' }
    ];

    // Completion trends over time (within selected range)
    const completionTrends = [];
    const startDate = new Date(currentTimeRange.startDate);
    const endDate = new Date(currentTimeRange.endDate);
    const daysDiff = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const daysToShow = Math.min(daysDiff, 30); // Show max 30 days
    
    for (let i = daysToShow - 1; i >= 0; i--) {
      const date = new Date(endDate);
      date.setDate(date.getDate() - i);
      const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayEnd.getDate() + 1);
      
      const completed = timeFilteredTasks.filter((task: any) => {
        if (task.status !== 'Completed' || !task.completedAt) return false;
        const taskDate = new Date(task.completedAt);
        return taskDate >= dayStart && taskDate < dayEnd;
      }).length;

      completionTrends.push({
        date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        completed
      });
    }

    return {
      taskStats,
      userStats: { 
        total: users.length, 
        active: users.filter((u: any) => u.status === 'active').length 
      },
      timeline,
      revenueByDepartment,
      tasksByPriority,
      completionTrends
    };
  }, [timeFilteredTasks, users, user, currentTimeRange, departments]);

  const handleTimeRangeChange = (timeRange: TimeRange) => {
    setCurrentTimeRange(timeRange);
  };

  return (
    <div className="min-h-screen p-4">
      <div className="max-w-[1600px] mx-auto space-y-6">
        <div className="flex flex-col space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-3 sm:space-y-0">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[hsl(var(--text-primary))]">Analytics</h1>
            <div className="flex items-center space-x-3 mt-1">
              <p className="text-sm text-[hsl(var(--text-secondary))]">Insights and metrics</p>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[hsl(var(--primary-subtle))] text-[hsl(var(--primary))]">
                {user?.role === 'Admin' && `All Data (${users.length} users, ${tasks.length} tasks)`}
                {user?.role === 'Branch Manager' && `Branch Data (${users.length} users, ${tasks.length} tasks)`}
                {user?.role === 'Coordinator' && `Department Data (${users.length} users, ${tasks.length} tasks)`}
                {(user?.role === 'Employee' || user?.role === 'Intern') && `Personal Data (${tasks.length} tasks)`}
              </span>
            </div>
          </div>
          <TimeFilter 
            onTimeRangeChange={handleTimeRangeChange}
            currentRange={currentTimeRange}
          />
        </div>
      </div>

      <div className="border-b border-[hsl(var(--border))]">
        <nav className="flex flex-wrap gap-2 sm:gap-8 overflow-x-auto" aria-label="Tabs">
          <button
            onClick={() => setActiveTab('user-performance')}
            className={`flex-shrink-0 py-2 px-3 sm:px-1 border-b-2 font-medium text-xs sm:text-sm transition-colors duration-200 ${
              activeTab === 'user-performance'
                ? 'border-[hsl(var(--primary))] text-[hsl(var(--primary))]'
                : 'border-transparent text-[hsl(var(--text-secondary))] hover:text-[hsl(var(--text-primary))] hover:border-[hsl(var(--border))]'
            }`}
          >
            User Performance
          </button>
          <button
            onClick={() => setActiveTab('task-distribution')}
            className={`flex-shrink-0 py-2 px-3 sm:px-1 border-b-2 font-medium text-xs sm:text-sm transition-colors duration-200 ${
              activeTab === 'task-distribution'
                ? 'border-[hsl(var(--primary))] text-[hsl(var(--primary))]'
                : 'border-transparent text-[hsl(var(--text-secondary))] hover:text-[hsl(var(--text-primary))] hover:border-[hsl(var(--border))]'
            }`}
          >
            Task Distribution
          </button>
          <button
            onClick={() => setActiveTab('anomaly-detection')}
            className={`flex-shrink-0 py-2 px-3 sm:px-1 border-b-2 font-medium text-xs sm:text-sm transition-colors duration-200 ${
              activeTab === 'anomaly-detection'
                ? 'border-[hsl(var(--primary))] text-[hsl(var(--primary))]'
                : 'border-transparent text-[hsl(var(--text-secondary))] hover:text-[hsl(var(--text-primary))] hover:border-[hsl(var(--border))]'
            }`}
          >
            Anomaly Detection
          </button>
          <button
            onClick={() => setActiveTab('silent-performers')}
            className={`flex-shrink-0 py-2 px-3 sm:px-1 border-b-2 font-medium text-xs sm:text-sm transition-colors duration-200 ${
              activeTab === 'silent-performers'
                ? 'border-[hsl(var(--primary))] text-[hsl(var(--primary))]'
                : 'border-transparent text-[hsl(var(--text-secondary))] hover:text-[hsl(var(--text-primary))] hover:border-[hsl(var(--border))]'
            }`}
          >
            Silent Performers
          </button>
        </nav>
      </div>

      {/* User Performance Tab */}
      {activeTab === 'user-performance' && (
        <div className="space-y-6">
          {/* Key Performance Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {(users || []).filter((u: any) => u.status === 'active').slice(0, 4).map((topUser: any, index: number) => {
              const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === topUser.id);
              const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
              const completionRate = userTasks.length > 0 ? (completedTasks.length / userTasks.length) * 100 : 0;
              const avgRating = completedTasks.length > 0 
                ? completedTasks.reduce((sum: number, task: any) => sum + (task.rating || 0), 0) / completedTasks.length 
                : 0;
              
              return (
                <div key={topUser.id} className="meta-card">
                  <div className="p-6">
                    <div className="flex items-center space-x-3 mb-4">
                      <div 
                        className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold"
                        style={{
                          backgroundColor: 'var(--secondary-bg-color)',
                          color: 'var(--primary-text-color)',
                          border: '1px solid var(--border-color)'
                        }}
                      >
                        {index + 1}
                      </div>
                    <div>
                      <h3 className="font-semibold" style={{ color: 'var(--primary-text-color)' }}>{topUser.name}</h3>
                      <p className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>{topUser.role}</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>Completion Rate</span>
                      <span className="text-sm font-medium" style={{ color: 'var(--primary-text-color)' }}>{Math.round(completionRate)}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>Avg Rating</span>
                      <span className="text-sm font-medium" style={{ color: 'var(--primary-text-color)' }}>{avgRating.toFixed(1)}/5</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm" style={{ color: 'var(--secondary-text-color)' }}>Tasks Done</span>
                      <span className="text-sm font-medium" style={{ color: 'var(--primary-text-color)' }}>{completedTasks.length}</span>
                    </div>
                  </div>
                </div>
              </div>
              );
            })}
          </div>

          {/* Performance Distribution Chart */}
          <div className="bg-card border rounded-lg p-6">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-semibold text-foreground">Performance Distribution</h3>
              <div className="text-sm text-muted-foreground">Completion Rate by User</div>
            </div>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={(users || []).map((u: any) => {
                  const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                  const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
                  const completionRate = userTasks.length > 0 ? (completedTasks.length / userTasks.length) * 100 : 0;
                  return {
                    name: u.name.length > 10 ? u.name.substring(0, 10) + '...' : u.name,
                    rate: Math.round(completionRate),
                    tasks: completedTasks.length
                  };
                }).filter(u => u.tasks > 0).slice(0, 15)}>
                  <CartesianGrid strokeDasharray="1 1" stroke="#4b5563" strokeOpacity={0.3} />
                  <XAxis 
                    dataKey="name" 
                    tick={{ fontSize: 12, fill: '#d1d5db' }}
                    angle={-45}
                    textAnchor="end"
                    height={80}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis 
                    tick={{ fontSize: 12, fill: '#d1d5db' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#374151', 
                      border: 'none',
                      borderRadius: '8px',
                      color: '#fff',
                      boxShadow: '0 10px 25px rgba(0, 0, 0, 0.3)'
                    }}
                    formatter={(value, name) => [
                      name === 'rate' ? `${value}%` : value,
                      name === 'rate' ? 'Completion Rate' : 'Tasks Completed'
                    ]}
                  />
                  <Bar 
                    dataKey="rate" 
                    fill="url(#gradientPerformance)"
                    radius={[6, 6, 0, 0]}
                  />
                  <defs>
                    <linearGradient id="gradientPerformance" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22c55e" />
                      <stop offset="100%" stopColor="#16a34a" />
                    </linearGradient>
                  </defs>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Detailed Performance Table */}
          <div className="rounded-lg border border-[hsl(var(--border))] overflow-hidden bg-[hsl(var(--surface))]">
            <div className="px-6 py-4 border-b border-[hsl(var(--border))]">
              <h3 className="text-lg font-semibold text-[hsl(var(--text-primary))]">Detailed Performance Metrics</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-[hsl(var(--surface-hover))]">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[hsl(var(--text-secondary))] uppercase tracking-wider">User</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[hsl(var(--text-secondary))] uppercase tracking-wider">Total Tasks</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[hsl(var(--text-secondary))] uppercase tracking-wider">Completed</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[hsl(var(--text-secondary))] uppercase tracking-wider">Completion Rate</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[hsl(var(--text-secondary))] uppercase tracking-wider">Avg Rating</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[hsl(var(--text-secondary))] uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700" style={{ backgroundColor: 'var(--card-bg-color)' }}>
                  {(users || []).map((u: any) => {
                    const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                    const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
                    const completionRate = userTasks.length > 0 ? (completedTasks.length / userTasks.length) * 100 : 0;
                    const avgRating = completedTasks.length > 0 
                      ? completedTasks.reduce((sum: number, task: any) => sum + (task.rating || 0), 0) / completedTasks.length 
                      : 0;
                    
                    return (
                      <tr key={u.id} className="hover:bg-[hsl(var(--surface-hover))]">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div>
                            <div className="text-sm font-medium text-[hsl(var(--text-primary))]">{u.name}</div>
                            <div className="text-sm text-[hsl(var(--text-secondary))]">{u.role}</div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[hsl(var(--text-primary))]">{userTasks.length}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[hsl(var(--text-primary))]">{completedTasks.length}</td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="w-16 bg-[hsl(var(--border))] rounded-full h-2 mr-2">
                              <div 
                                className="bg-green-500 h-2 rounded-full" 
                                style={{ width: `${Math.min(completionRate, 100)}%` }}
                              ></div>
                            </div>
                            <span className="text-sm text-[hsl(var(--text-primary))]">{Math.round(completionRate)}%</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[hsl(var(--text-primary))]">{avgRating.toFixed(1)}/5</td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            completionRate >= 80 ? 'bg-green-900/30 text-green-300 dark:bg-green-800 dark:text-green-200' :
                            completionRate >= 60 ? 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-800 dark:text-yellow-200' :
                            'bg-red-900/30 text-red-300 dark:bg-red-800 dark:text-red-200'
                          }`}>
                            {completionRate >= 80 ? 'Excellent' : completionRate >= 60 ? 'Good' : 'Needs Improvement'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Task Distribution Tab */}
      {activeTab === 'task-distribution' && (
        <div className="space-y-6">
          {/* Task Status Overview */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="meta-card">
              <div className="p-6">
                <p className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)' }}>Total Tasks</p>
                <p className="text-lg font-semibold mt-2" style={{ color: 'var(--primary-text-color)' }}>{analytics.taskStats.total}</p>
              </div>
            </div>
            <div className="meta-card">
              <div className="p-6">
                <p className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)' }}>Completed</p>
                <p className="text-lg font-semibold mt-2" style={{ color: 'var(--primary-text-color)' }}>{analytics.taskStats.completed}</p>
              </div>
            </div>
            <div className="meta-card">
              <div className="p-6">
                <p className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)' }}>In Progress</p>
                <p className="text-lg font-semibold mt-2" style={{ color: 'var(--primary-text-color)' }}>{analytics.taskStats.inProgress}</p>
              </div>
            </div>
            <div className="meta-card">
              <div className="p-6">
                <p className="text-sm font-medium" style={{ color: 'var(--secondary-text-color)' }}>Overdue</p>
                <p className="text-lg font-semibold mt-2" style={{ color: 'var(--primary-text-color)' }}>{analytics.taskStats.overdue}</p>
              </div>
            </div>
          </div>

          {/* Distribution Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Status Distribution */}
            <div className="bg-card border rounded-lg p-6">
              <h3 className="text-lg font-semibold text-white mb-6">Task Status Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Completed', value: analytics.taskStats.completed, fill: '#22c55e' },
                        { name: 'In Progress', value: analytics.taskStats.inProgress, fill: '#f59e0b' },
                        { name: 'Pending', value: analytics.taskStats.pending, fill: '#6b7280' },
                        { name: 'Overdue', value: analytics.taskStats.overdue, fill: '#ef4444' }
                      ]}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={false}
                      outerRadius={80}
                      innerRadius={40}
                      fill="#8884d8"
                      dataKey="value"
                      stroke="none"
                    >
                      {[
                        { name: 'Completed', value: analytics.taskStats.completed, fill: '#22c55e' },
                        { name: 'In Progress', value: analytics.taskStats.inProgress, fill: '#f59e0b' },
                        { name: 'Pending', value: analytics.taskStats.pending, fill: '#6b7280' },
                        { name: 'Overdue', value: analytics.taskStats.overdue, fill: '#ef4444' }
                      ].map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{
                        backgroundColor: '#374151',
                        border: 'none',
                        borderRadius: '8px',
                        color: '#fff',
                        boxShadow: '0 10px 25px rgba(0, 0, 0, 0.3)'
                      }}
                    />
                    <Legend 
                      wrapperStyle={{ color: '#d1d5db' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Priority Distribution */}
            <div className="bg-card border rounded-lg p-6">
              <h3 className="text-lg font-semibold text-white mb-6">Task Priority Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.tasksByPriority}>
                    <CartesianGrid strokeDasharray="1 1" stroke="#4b5563" strokeOpacity={0.3} />
                    <XAxis 
                      dataKey="name" 
                      tick={{ fontSize: 12, fill: '#d1d5db' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis 
                      tick={{ fontSize: 12, fill: '#d1d5db' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#374151', 
                        border: 'none',
                        borderRadius: '8px',
                        color: '#fff',
                        boxShadow: '0 10px 25px rgba(0, 0, 0, 0.3)'
                      }}
                    />
                    <Bar 
                      dataKey="value" 
                      fill="url(#gradientBar)"
                      radius={[6, 6, 0, 0]}
                    />
                    <defs>
                      <linearGradient id="gradientBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#8b5cf6" />
                        <stop offset="100%" stopColor="#a855f7" />
                      </linearGradient>
                    </defs>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Department Distribution */}
          <div className="bg-card border rounded-lg p-6">
            <h3 className="text-lg font-semibold text-white mb-6">Tasks by Department</h3>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={(departments || []).map((dept: any) => {
                  const deptUsers = (users || []).filter((u: any) => u.departmentId === dept.id);
                  const deptTasks = (timeFilteredTasks || []).filter((task: any) => 
                    deptUsers.some((u: any) => u.id === task.assigneeId)
                  );
                  const completed = deptTasks.filter((t: any) => t.status === 'Completed').length;
                  const inProgress = deptTasks.filter((t: any) => t.status === 'In Progress').length;
                  const pending = deptTasks.filter((t: any) => t.status === 'Pending').length;
                  
                  return {
                    name: dept.name,
                    completed,
                    inProgress,
                    pending,
                    total: deptTasks.length
                  };
                }).filter((dept: any) => dept.total > 0)}>
                  <CartesianGrid strokeDasharray="1 1" stroke="#4b5563" strokeOpacity={0.3} />
                  <XAxis 
                    dataKey="name" 
                    tick={{ fontSize: 12, fill: '#d1d5db' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis 
                    tick={{ fontSize: 12, fill: '#d1d5db' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#374151', 
                      border: 'none',
                      borderRadius: '8px',
                      color: '#fff',
                      boxShadow: '0 10px 25px rgba(0, 0, 0, 0.3)'
                    }}
                  />
                  <Legend 
                    wrapperStyle={{ color: '#d1d5db' }}
                  />
                  <Bar dataKey="completed" stackId="a" fill="#22c55e" name="Completed" />
                  <Bar dataKey="inProgress" stackId="a" fill="#f59e0b" name="In Progress" />
                  <Bar dataKey="pending" stackId="a" fill="#6b7280" name="Pending" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Task Type Breakdown */}
          <div style={{ backgroundColor: 'var(--card-bg-color)' }} className=" rounded-lg border border-[hsl(var(--border))] overflow-hidden">
            <div className="px-6 py-4 border-b border-[hsl(var(--border))]">
              <h3 className="text-lg font-semibold text-[hsl(var(--text-primary))]">Task Type Analysis</h3>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {['Sales', 'Operations', 'Project'].map((taskType) => {
                  const typeTasks = (timeFilteredTasks || []).filter((t: any) => t.type === taskType);
                  const completed = typeTasks.filter((t: any) => t.status === 'Completed').length;
                  const total = typeTasks.length;
                  const percentage = total > 0 ? (completed / total) * 100 : 0;
                  
                  return (
                    <div key={taskType} className="text-center">
                      <h4 className="text-lg font-semibold text-[hsl(var(--text-primary))]">{taskType}</h4>
                      <div className="mt-2">
                        <div className="text-xl font-bold text-blue-600 dark:text-blue-400">{total}</div>
                        <div className="text-sm text-[hsl(var(--text-secondary))]">Total Tasks</div>
                      </div>
                      <div className="mt-2">
                        <div className="text-lg font-semibold text-green-600 dark:text-green-400">{Math.round(percentage)}%</div>
                        <div className="text-sm text-[hsl(var(--text-secondary))]">Completion Rate</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Anomaly Detection Tab */}
      {activeTab === 'anomaly-detection' && (
        <div className="space-y-6">
          {/* Critical Risk Overview */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className=" rounded-lg border border-red-800 p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-medium text-red-600 dark:text-red-400">Critical Risk</p>
                  <p className="text-lg font-bold text-red-700 dark:text-red-300">
                    {(users || []).filter((u: any) => {
                      const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                      const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
                      const overdueTasks = userTasks.filter((t: any) => {
                        if (!t.dueDate || t.status === 'Completed') return false;
                        return new Date(t.dueDate) < new Date();
                      });
                      const completionRate = userTasks.length > 0 ? (completedTasks.length / userTasks.length) * 100 : 0;
                      const avgRating = completedTasks.length > 0 
                        ? completedTasks.reduce((sum: number, task: any) => sum + (task.rating || 0), 0) / completedTasks.length 
                        : 0;
                      return (completionRate < 30 || overdueTasks.length >= 3 || (avgRating < 2.5 && completedTasks.length > 0)) && userTasks.length > 1;
                    }).length}
                  </p>
                </div>
                <div className="w-8 h-8 bg-red-900 rounded-lg flex items-center justify-center">
                  <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
                </div>
              </div>
              <p className="text-xs text-red-500 dark:text-red-400">Immediate attention needed</p>
            </div>
            
            <div className=" rounded-lg border border-orange-800 p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-medium text-orange-600 dark:text-orange-400">Performance Drop</p>
                  <p className="text-lg font-bold text-orange-700 dark:text-orange-300">
                    {(users || []).filter((u: any) => {
                      const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                      const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
                      const completionRate = userTasks.length > 0 ? (completedTasks.length / userTasks.length) * 100 : 0;
                      const recentTasks = userTasks.filter((t: any) => {
                        const taskDate = new Date(t.createdAt || t.dateAssigned);
                        const tenDaysAgo = new Date();
                        tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);
                        return taskDate > tenDaysAgo;
                      });
                      return completionRate >= 50 && completionRate < 70 && recentTasks.length === 0 && userTasks.length > 2;
                    }).length}
                  </p>
                </div>
                <div className="w-8 h-8 bg-orange-100 dark:bg-orange-900 rounded-lg flex items-center justify-center">
                  <TrendingDown className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                </div>
              </div>
              <p className="text-xs text-orange-500 dark:text-orange-400">Declining productivity</p>
            </div>
            
            <div className=" rounded-lg border border-yellow-800 p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-medium text-yellow-600 dark:text-yellow-400">Quality Issues</p>
                  <p className="text-lg font-bold text-yellow-700 dark:text-yellow-300">
                    {(users || []).filter((u: any) => {
                      const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                      const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
                      const avgRating = completedTasks.length > 0 
                        ? completedTasks.reduce((sum: number, task: any) => sum + (task.rating || 0), 0) / completedTasks.length 
                        : 0;
                      const lowRatedTasks = completedTasks.filter((t: any) => (t.rating || 0) < 3).length;
                      return (avgRating < 3.5 && avgRating > 0) || (lowRatedTasks >= 2 && completedTasks.length > 2);
                    }).length}
                  </p>
                </div>
                <div className="w-8 h-8 bg-yellow-900 rounded-lg flex items-center justify-center">
                  <Star className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
                </div>
              </div>
              <p className="text-xs text-yellow-500 dark:text-yellow-400">Low work quality</p>
            </div>

            <div className=" rounded-lg border border-purple-200 dark:border-purple-800 p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-medium text-purple-400">Workload Imbalance</p>
                  <p className="text-lg font-bold text-purple-700 dark:text-purple-300">
                    {(users || []).filter((u: any) => {
                      const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                      const activeTasks = userTasks.filter((t: any) => t.status !== 'Completed');
                      const avgTasks = (timeFilteredTasks || []).length / Math.max((users || []).length, 1);
                      return userTasks.length > avgTasks * 2 || (activeTasks.length >= 8 && userTasks.length > 5);
                    }).length}
                  </p>
                </div>
                <div className="w-8 h-8 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center">
                  <BarChartIcon className="h-4 w-4 text-purple-400" />
                </div>
              </div>
              <p className="text-xs text-purple-500 dark:text-purple-400">Overloaded employees</p>
            </div>
          </div>

          {/* Employees with Greatest Risk - Immediate Action Required */}
          <div className=" rounded-lg border border-[hsl(var(--border))] p-6">
            <h3 className="text-lg font-semibold text-[hsl(var(--text-primary))] mb-6">🚨 Employees with Greatest Risk - Immediate Action Required</h3>
            <div className="space-y-4">
              {(() => {
                const criticalEmployees = (users || []).filter((u: any) => {
                  const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                  const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
                  const overdueTasks = userTasks.filter((t: any) => {
                    if (!t.dueDate || t.status === 'Completed') return false;
                    return new Date(t.dueDate) < new Date();
                  });
                  const completionRate = userTasks.length > 0 ? (completedTasks.length / userTasks.length) * 100 : 0;
                  const avgRating = completedTasks.length > 0 
                    ? completedTasks.reduce((sum: number, task: any) => sum + (task.rating || 0), 0) / completedTasks.length 
                    : 0;
                  
                  // Critical risk criteria
                  return (completionRate < 30 || overdueTasks.length >= 3 || (avgRating < 2.5 && completedTasks.length > 0)) && userTasks.length > 1;
                }).map((u: any) => {
                  const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                  const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
                  const overdueTasks = userTasks.filter((t: any) => {
                    if (!t.dueDate || t.status === 'Completed') return false;
                    return new Date(t.dueDate) < new Date();
                  });
                  const completionRate = userTasks.length > 0 ? (completedTasks.length / userTasks.length) * 100 : 0;
                  const avgRating = completedTasks.length > 0 
                    ? completedTasks.reduce((sum: number, task: any) => sum + (task.rating || 0), 0) / completedTasks.length 
                    : 0;
                  
                  return (
                    <div key={u.id} className="p-6 border-l-4 border-red-500 bg-red-900/20 rounded-r-lg">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h4 className="text-lg font-semibold text-[hsl(var(--text-primary))]">{u.name}</h4>
                          <p className="text-sm text-[hsl(var(--text-secondary))]">{u.role} • Department: {u.department || 'Unassigned'}</p>
                        </div>
                        <div className="flex items-center space-x-2">
                          <AlertTriangle className="h-5 w-5 text-red-500" />
                          <span className="inline-flex px-3 py-1 text-sm font-semibold rounded-full bg-red-900/30 text-red-300 dark:bg-red-800 dark:text-red-200">
                            CRITICAL RISK
                          </span>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-4">
                        <div className="text-center p-3 bg-[hsl(var(--surface))] rounded-lg border">
                          <div className="text-xs text-[hsl(var(--text-secondary))]">Completion Rate</div>
                          <div className={`text-lg font-bold ${completionRate < 30 ? 'text-red-600 dark:text-red-400' : 'text-white'}`}>
                            {Math.round(completionRate)}%
                          </div>
                        </div>
                        <div className="text-center p-3 bg-[hsl(var(--surface))] rounded-lg border">
                          <div className="text-xs text-[hsl(var(--text-secondary))]">Quality Rating</div>
                          <div className={`text-lg font-bold ${avgRating < 2.5 && completedTasks.length > 0 ? 'text-red-600 dark:text-red-400' : 'text-white'}`}>
                            {avgRating > 0 ? avgRating.toFixed(1) : 'N/A'}/5
                          </div>
                        </div>
                        <div className="text-center p-3 bg-[hsl(var(--surface))] rounded-lg border">
                          <div className="text-xs text-[hsl(var(--text-secondary))]">Overdue Tasks</div>
                          <div className={`text-lg font-bold ${overdueTasks.length >= 3 ? 'text-red-600 dark:text-red-400' : 'text-white'}`}>
                            {overdueTasks.length}
                          </div>
                        </div>
                        <div className="text-center p-3 bg-[hsl(var(--surface))] rounded-lg border">
                          <div className="text-xs text-[hsl(var(--text-secondary))]">Total Tasks</div>
                          <div className="text-lg font-bold text-[hsl(var(--text-primary))]">{userTasks.length}</div>
                        </div>
                        <div className="text-center p-3 bg-[hsl(var(--surface))] rounded-lg border">
                          <div className="text-xs text-[hsl(var(--text-secondary))]">Completed</div>
                          <div className="text-lg font-bold text-[hsl(var(--text-primary))]">{completedTasks.length}</div>
                        </div>
                      </div>
                      
                      <div className="p-4 bg-red-900/40 rounded-lg">
                        <h5 className="font-semibold text-red-200 mb-2">Recommended Actions:</h5>
                        <ul className="text-sm text-red-700 dark:text-red-300 space-y-1">
                          {completionRate < 30 && <li>• Schedule immediate performance review and support plan</li>}
                          {overdueTasks.length >= 3 && <li>• Reassign overdue tasks or provide additional resources</li>}
                          {avgRating < 2.5 && completedTasks.length > 0 && <li>• Implement quality improvement training program</li>}
                          <li>• Consider workload redistribution and mentorship assignment</li>
                          <li>• Set up weekly check-ins and progress monitoring</li>
                        </ul>
                      </div>
                    </div>
                  );
                });
                
                if (criticalEmployees.length === 0) {
                  return (
                    <div className="text-center py-8">
                      <div className="w-16 h-16 bg-green-900 rounded-full flex items-center justify-center mx-auto mb-4">
                        <CheckCircle className="h-8 w-8 text-green-600 dark:text-green-400" />
                      </div>
                      <h3 className="text-lg font-semibold text-[hsl(var(--text-primary))] mb-2">No Critical Risk Employees</h3>
                      <p className="text-white">All team members are performing within acceptable risk thresholds.</p>
                    </div>
                  );
                }
                
                return criticalEmployees;
              })()}
            </div>
          </div>

          {/* Risk Assessment Matrix */}
          <div className=" rounded-lg border border-[hsl(var(--border))] p-6">
            <h3 className="text-lg font-semibold text-[hsl(var(--text-primary))] mb-6">Employee Risk Assessment Matrix</h3>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-[hsl(var(--surface-hover))]">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[hsl(var(--text-secondary))] uppercase tracking-wider">Employee</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[hsl(var(--text-secondary))] uppercase tracking-wider">Risk Level</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[hsl(var(--text-secondary))] uppercase tracking-wider">Performance</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[hsl(var(--text-secondary))] uppercase tracking-wider">Quality</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[hsl(var(--text-secondary))] uppercase tracking-wider">Overdue</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[hsl(var(--text-secondary))] uppercase tracking-wider">Workload</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-[hsl(var(--text-secondary))] uppercase tracking-wider">Risk Factors</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700" style={{ backgroundColor: 'var(--card-bg-color)' }}>
                  {(users || []).map((u: any) => {
                    const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                    const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
                    const activeTasks = userTasks.filter((t: any) => t.status !== 'Completed');
                    const overdueTasks = userTasks.filter((t: any) => {
                      if (!t.dueDate || t.status === 'Completed') return false;
                      return new Date(t.dueDate) < new Date();
                    });
                    
                    const completionRate = userTasks.length > 0 ? (completedTasks.length / userTasks.length) * 100 : 0;
                    const avgRating = completedTasks.length > 0 
                      ? completedTasks.reduce((sum: number, task: any) => sum + (task.rating || 0), 0) / completedTasks.length 
                      : 0;
                    const avgTasks = (timeFilteredTasks || []).length / Math.max((users || []).length, 1);
                    
                    // Calculate risk score
                    let riskScore = 0;
                    const riskFactors: string[] = [];
                    
                    if (completionRate < 30) { riskScore += 3; riskFactors.push('Very Low Performance'); }
                    else if (completionRate < 50) { riskScore += 2; riskFactors.push('Low Performance'); }
                    else if (completionRate < 70) { riskScore += 1; riskFactors.push('Below Average'); }
                    
                    if (avgRating < 2.5 && completedTasks.length > 0) { riskScore += 3; riskFactors.push('Poor Quality'); }
                    else if (avgRating < 3.5 && completedTasks.length > 0) { riskScore += 2; riskFactors.push('Low Quality'); }
                    
                    if (overdueTasks.length >= 3) { riskScore += 3; riskFactors.push('Multiple Overdue'); }
                    else if (overdueTasks.length >= 1) { riskScore += 2; riskFactors.push('Has Overdue'); }
                    
                    if (userTasks.length > avgTasks * 2) { riskScore += 2; riskFactors.push('Overloaded'); }
                    else if (activeTasks.length >= 8) { riskScore += 1; riskFactors.push('High Workload'); }
                    
                    const recentActivity = userTasks.filter((t: any) => {
                      const taskDate = new Date(t.createdAt || t.dateAssigned);
                      const tenDaysAgo = new Date();
                      tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);
                      return taskDate > tenDaysAgo;
                    }).length > 0;
                    
                    if (!recentActivity && userTasks.length > 0) { riskScore += 2; riskFactors.push('Inactive'); }
                    
                    const getRiskLevel = (score: number) => {
                      if (score >= 6) return { level: 'Critical', color: 'bg-red-900/30 text-red-300 dark:bg-red-800 dark:text-red-200' };
                      if (score >= 4) return { level: 'High', color: 'bg-orange-900/30 text-orange-300 dark:bg-orange-800 dark:text-orange-200' };
                      if (score >= 2) return { level: 'Medium', color: 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-800 dark:text-yellow-200' };
                      if (score >= 1) return { level: 'Low', color: 'bg-blue-900/30 text-blue-300 dark:bg-blue-800 dark:text-blue-200' };
                      return { level: 'Minimal', color: 'bg-green-900/30 text-green-300 dark:bg-green-800 dark:text-green-200' };
                    };
                    
                    const risk = getRiskLevel(riskScore);
                    
                    if (userTasks.length === 0) return null;
                    
                    return (
                      <tr key={u.id} className="hover:bg-[hsl(var(--surface-hover))]">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div>
                            <div className="text-sm font-medium text-[hsl(var(--text-primary))]">{u.name}</div>
                            <div className="text-sm text-[hsl(var(--text-secondary))]">{u.role}</div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${risk.color}`}>
                            {risk.level}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[hsl(var(--text-primary))]">
                          {Math.round(completionRate)}%
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[hsl(var(--text-primary))]">
                          {avgRating > 0 ? avgRating.toFixed(1) : 'N/A'}/5
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[hsl(var(--text-primary))]">
                          {overdueTasks.length}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[hsl(var(--text-primary))]">
                          {activeTasks.length} active
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex flex-wrap gap-1">
                            {riskFactors.slice(0, 2).map((factor, index) => (
                              <span key={index} className="inline-flex px-1 py-0.5 text-xs rounded bg-gray-800 text-gray-700 dark:bg-gray-700 dark:text-gray-300">
                                {factor}
                              </span>
                            ))}
                            {riskFactors.length > 2 && (
                              <button 
                                onClick={() => setSelectedUserRiskFactors({userName: u.name, factors: riskFactors})}
                                className="inline-flex px-1 py-0.5 text-xs rounded bg-blue-100 text-blue-700 dark:bg-blue-800 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-700 cursor-pointer transition-colors"
                                title="Click to see all risk factors"
                              >
                                +{riskFactors.length - 2} more
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  }).filter(Boolean)}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Silent Performers Tab */}
      {activeTab === 'silent-performers' && (
        <div className="space-y-6">
          {/* Silent Performer Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(() => {
              const silentPerformers = (users || []).filter((u: any) => {
                const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
                const completionRate = userTasks.length > 0 ? (completedTasks.length / userTasks.length) * 100 : 0;
                const avgRating = completedTasks.length > 0 
                  ? completedTasks.reduce((sum: number, task: any) => sum + (task.rating || 0), 0) / completedTasks.length 
                  : 0;
                // Silent performers: High quality work (≥4.0 rating), good completion (≥75%), minimum tasks (≥5), but low visibility
                const visibility = Math.min(completedTasks.length * 1.5, 10); // Visibility score based on task volume
                return completionRate >= 75 && avgRating >= 4.0 && completedTasks.length >= 5 && visibility <= 7;
              });
              
              const consistentPerformers = (users || []).filter((u: any) => {
                const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
                const completionRate = userTasks.length > 0 ? (completedTasks.length / userTasks.length) * 100 : 0;
                return completionRate >= 75 && completedTasks.length >= 5;
              });
              
              const qualityFocused = (users || []).filter((u: any) => {
                const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
                const avgRating = completedTasks.length > 0 
                  ? completedTasks.reduce((sum: number, task: any) => sum + (task.rating || 0), 0) / completedTasks.length 
                  : 0;
                return avgRating >= 4.5 && completedTasks.length >= 3;
              });
              
              return (
                <>
                  <div className=" rounded-lg border border-green-800 p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-green-600 dark:text-green-400">Silent Stars</p>
                        <p className="text-lg font-bold text-green-700 dark:text-green-300">{silentPerformers.length}</p>
                        <p className="text-xs text-green-500 dark:text-green-400">≥75% completion, ≥4.0 rating, low visibility</p>
                      </div>
                      <div className="w-8 h-8 bg-green-900 rounded-lg flex items-center justify-center">
                        <Star className="h-4 w-4 text-green-600 dark:text-green-400" />
                      </div>
                    </div>
                  </div>
                  <div className=" rounded-lg border border-blue-800 p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-blue-600 dark:text-blue-400">Consistent</p>
                        <p className="text-lg font-bold text-blue-700 dark:text-blue-300">{consistentPerformers.length}</p>
                        <p className="text-xs text-blue-500 dark:text-blue-400">&gt;75% completion rate</p>
                      </div>
                      <div className="w-8 h-8 bg-blue-900 rounded-lg flex items-center justify-center">
                        <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      </div>
                    </div>
                  </div>
                  <div className=" rounded-lg border border-purple-200 dark:border-purple-800 p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-purple-400">Quality Focused</p>
                        <p className="text-lg font-bold text-purple-700 dark:text-purple-300">{qualityFocused.length}</p>
                        <p className="text-xs text-purple-500 dark:text-purple-400">&gt;4.5 avg rating</p>
                      </div>
                      <div className="w-8 h-8 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center">
                        <Award className="h-4 w-4 text-purple-400" />
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>

          {/* Silent Performers List */}
          <div className=" rounded-lg border border-[hsl(var(--border))] overflow-hidden">
            <div className="px-6 py-4 border-b border-[hsl(var(--border))]">
              <h3 className="text-lg font-semibold text-[hsl(var(--text-primary))]">Silent High Performers</h3>
              <p className="text-sm text-[hsl(var(--text-secondary))] mt-1">Team members delivering excellent results consistently</p>
            </div>
            <div className="p-6 space-y-4">
              {(users || []).map((u: any) => {
                const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
                const completionRate = userTasks.length > 0 ? (completedTasks.length / userTasks.length) * 100 : 0;
                const avgRating = completedTasks.length > 0 
                  ? completedTasks.reduce((sum: number, task: any) => sum + (task.rating || 0), 0) / completedTasks.length 
                  : 0;
                
                // Silent performer criteria: High quality, good completion, sufficient volume, but relatively low visibility
                const visibility = Math.min(completedTasks.length * 1.5, 10);
                const isSilentPerformer = completionRate >= 75 && avgRating >= 4.0 && completedTasks.length >= 5 && visibility <= 7;
                
                if (!isSilentPerformer) return null;
                
                return (
                  <div key={u.id} className="p-4 border-l-4 border-green-500 bg-green-900/20 rounded-r-lg">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h4 className="font-semibold text-[hsl(var(--text-primary))]">{u.name}</h4>
                        <p className="text-sm text-[hsl(var(--text-secondary))]">{u.role}</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-900/30 text-green-300 dark:bg-green-800 dark:text-green-200">
                          Silent Star
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <span className="text-white">Completion Rate</span>
                        <div className="font-semibold text-green-700 dark:text-green-300">{Math.round(completionRate)}%</div>
                      </div>
                      <div>
                        <span className="text-white">Average Rating</span>
                        <div className="font-semibold text-green-700 dark:text-green-300">{avgRating.toFixed(1)}/5</div>
                      </div>
                      <div>
                        <span className="text-white">Completed Tasks</span>
                        <div className="font-semibold text-green-700 dark:text-green-300">{completedTasks.length}</div>
                      </div>
                      <div>
                        <span className="text-white">Total Tasks</span>
                        <div className="font-semibold text-green-700 dark:text-green-300">{userTasks.length}</div>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center text-sm text-green-700 dark:text-green-300">
                      <Star className="h-4 w-4 mr-2" />
                      Consistent high-quality work with excellent results
                    </div>
                  </div>
                );
              }).filter(Boolean)}
            </div>
          </div>

          {/* Performance Heatmap - Modern Design */}
          <div className=" rounded-lg border border-[hsl(var(--border))] p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-semibold text-[hsl(var(--text-primary))]">Performance Recognition Heatmap</h3>
                <p className="text-sm text-[hsl(var(--text-secondary))]">Color intensity shows performance level • Hover for detailed insights</p>
              </div>
              <div className="flex items-center space-x-6">
                <div className="flex items-center space-x-2 text-xs">
                  <span className="text-white">Performance:</span>
                  <div className="flex items-center space-x-1">
                    <div className="w-4 h-3 bg-red-500 opacity-70"></div>
                    <span className="text-white">Low</span>
                    <div className="w-4 h-3 bg-yellow-500 opacity-70"></div>
                    <span className="text-white">Med</span>
                    <div className="w-4 h-3 bg-green-500 opacity-70"></div>
                    <span className="text-white">High</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative">
              {/* Heatmap Grid */}
              <div className="grid grid-cols-8 gap-1 p-4 bg-gray-900/50 rounded-lg">
                {(() => {
                  const performanceRanges = [
                    { min: 90, max: 100, label: '90-100%' },
                    { min: 80, max: 89, label: '80-89%' },
                    { min: 70, max: 79, label: '70-79%' },
                    { min: 60, max: 69, label: '60-69%' },
                    { min: 50, max: 59, label: '50-59%' },
                    { min: 40, max: 49, label: '40-49%' },
                    { min: 30, max: 39, label: '30-39%' },
                    { min: 0, max: 29, label: '0-29%' }
                  ];
                  
                  const volumeRanges = [
                    { min: 15, max: 999, label: '15+ tasks' },
                    { min: 10, max: 14, label: '10-14 tasks' },
                    { min: 7, max: 9, label: '7-9 tasks' },
                    { min: 5, max: 6, label: '5-6 tasks' },
                    { min: 3, max: 4, label: '3-4 tasks' },
                    { min: 1, max: 2, label: '1-2 tasks' },
                    { min: 0, max: 0, label: '0 tasks' }
                  ];

                  const heatmapData = [];
                  
                  for (let perfIndex = 0; perfIndex < performanceRanges.length; perfIndex++) {
                    const perfRange = performanceRanges[perfIndex];
                    for (let volIndex = 0; volIndex < volumeRanges.length; volIndex++) {
                      const volRange = volumeRanges[volIndex];
                      
                      const employeesInCell = (users || []).filter((u: any) => {
                        const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                        const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
                        const completionRate = userTasks.length > 0 ? (completedTasks.length / userTasks.length) * 100 : 0;
                        const taskVolume = completedTasks.length;
                        
                        return completionRate >= perfRange.min && completionRate <= perfRange.max &&
                               taskVolume >= volRange.min && taskVolume <= volRange.max;
                      });

                      const avgQuality = employeesInCell.length > 0 
                        ? employeesInCell.reduce((sum: number, u: any) => {
                            const userTasks = (timeFilteredTasks || []).filter((t: any) => t.assigneeId === u.id);
                            const completedTasks = userTasks.filter((t: any) => t.status === 'Completed');
                            const avgRating = completedTasks.length > 0 
                              ? completedTasks.reduce((taskSum: number, task: any) => taskSum + (task.rating || 0), 0) / completedTasks.length 
                              : 0;
                            return sum + avgRating;
                          }, 0) / employeesInCell.length
                        : 0;

                      // Determine cell color based on performance + quality
                      let cellColor = 'bg-gray-800';
                      let textColor = 'text-white';
                      let intensity = 0;

                      if (employeesInCell.length > 0) {
                        if (perfRange.min >= 80 && avgQuality >= 4.0) {
                          cellColor = 'bg-green-500';
                          textColor = 'text-white';
                          intensity = Math.min(employeesInCell.length * 20, 100);
                        } else if (perfRange.min >= 60 && avgQuality >= 3.0) {
                          cellColor = 'bg-yellow-500';
                          textColor = 'text-white';
                          intensity = Math.min(employeesInCell.length * 20, 80);
                        } else if (employeesInCell.length > 0) {
                          cellColor = 'bg-red-500';
                          textColor = 'text-white';
                          intensity = Math.min(employeesInCell.length * 20, 60);
                        }
                      }

                      heatmapData.push({
                        perfRange: perfRange.label,
                        volRange: volRange.label,
                        employees: employeesInCell,
                        count: employeesInCell.length,
                        avgQuality: avgQuality,
                        cellColor,
                        textColor,
                        intensity,
                        perfIndex,
                        volIndex
                      });
                    }
                  }

                  return heatmapData.map((cell, index) => (
                    <div
                      key={index}
                      className={`relative h-16 w-full ${cell.cellColor} rounded-md flex items-center justify-center cursor-pointer transition-all duration-200 hover:scale-105 hover:shadow-lg group`}
                      style={{ 
                        opacity: cell.count === 0 ? 0.1 : Math.max(0.3, cell.intensity / 100),
                        gridColumn: cell.volIndex + 1,
                        gridRow: cell.perfIndex + 1
                      }}
                      title={`${cell.perfRange} completion, ${cell.volRange}\n${cell.count} employees\nAvg Quality: ${cell.avgQuality.toFixed(1)}/5`}
                    >
                      <div className={`text-center ${cell.textColor}`}>
                        <div className="text-lg font-bold">{cell.count}</div>
                        <div className="text-xs opacity-80">
                          {cell.avgQuality > 0 ? cell.avgQuality.toFixed(1) : '-'}
                        </div>
                      </div>
                      
                      {/* Enhanced Hover Tooltip */}
                      <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-50">
                        <div className="bg-gray-900 text-white text-xs rounded-lg py-2 px-3 whitespace-nowrap shadow-xl">
                          <div className="font-semibold text-center mb-1">{cell.perfRange} Performance</div>
                          <div className="text-center mb-1">{cell.volRange}</div>
                          <div className="text-center">
                            <div>{cell.count} employees</div>
                            <div>Quality: {cell.avgQuality > 0 ? cell.avgQuality.toFixed(1) : 'N/A'}/5</div>
                          </div>
                          {cell.employees.length > 0 && (
                            <div className="mt-2 pt-2 border-t border-gray-600">
                              {cell.employees.slice(0, 3).map((emp: any, i: number) => (
                                <div key={i} className="text-center">{emp.name}</div>
                              ))}
                              {cell.employees.length > 3 && (
                                <div className="text-center text-white">+{cell.employees.length - 3} more</div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ));
                })()}
              </div>

              {/* Axis Labels */}
              <div className="mt-4 flex justify-between items-center">
                <div className="text-sm font-medium text-white transform -rotate-90 origin-center absolute left-0 top-1/2 -translate-x-8">
                  Completion Rate
                </div>
                <div className="text-sm font-medium text-white text-center w-full">
                  Task Volume (Recognition Proxy)
                </div>
              </div>

              {/* Performance Range Labels (Y-axis) */}
              <div className="absolute left-0 top-4 -ml-20 space-y-1">
                {['90-100%', '80-89%', '70-79%', '60-69%', '50-59%', '40-49%', '30-39%', '0-29%'].map((range, index) => (
                  <div key={index} className="h-16 flex items-center text-xs text-[hsl(var(--text-secondary))]">
                    {range}
                  </div>
                ))}
              </div>

              {/* Volume Range Labels (X-axis) */}
              <div className="mt-2 grid grid-cols-7 gap-1 text-xs text-[hsl(var(--text-secondary))] text-center">
                {['15+', '10-14', '7-9', '5-6', '3-4', '1-2', '0'].map((range, index) => (
                  <div key={index}>{range}</div>
                ))}
              </div>
            </div>

            {/* Legend and Analysis */}
            <div className="mt-8 grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 p-4 rounded-lg border-l-4 border-green-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-green-700 dark:text-green-300">High Performers</p>
                    <p className="text-xs text-green-600 dark:text-green-400">≥80% completion, ≥4.0 quality</p>
                  </div>
                  <div className="w-6 h-6 bg-green-500 rounded opacity-80"></div>
                </div>
              </div>
              <div className="bg-gradient-to-r from-yellow-50 to-amber-50 dark:from-yellow-900/20 dark:to-amber-900/20 p-4 rounded-lg border-l-4 border-yellow-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-yellow-700 dark:text-yellow-300">Average Performers</p>
                    <p className="text-xs text-yellow-600 dark:text-yellow-400">60-79% completion, ≥3.0 quality</p>
                  </div>
                  <div className="w-6 h-6 bg-yellow-500 rounded opacity-80"></div>
                </div>
              </div>
              <div className="bg-gradient-to-r from-red-50 to-rose-50 dark:from-red-900/20 dark:to-rose-900/20 p-4 rounded-lg border-l-4 border-red-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-red-700 dark:text-red-300">Needs Attention</p>
                    <p className="text-xs text-red-600 dark:text-red-400">&lt;60% completion or &lt;3.0 quality</p>
                  </div>
                  <div className="w-6 h-6 bg-red-500 rounded opacity-80"></div>
                </div>
              </div>
              <div className="bg-gradient-to-r from-gray-50 to-slate-50 dark:from-gray-900/20 dark:to-slate-900/20 p-4 rounded-lg border-l-4 border-gray-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-300">Silent Stars</p>
                    <p className="text-xs text-[hsl(var(--text-secondary))]">Top-left: High performance, low volume</p>
                  </div>
                  <Star className="h-5 w-5 text-gray-300" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Risk Factors Modal - React Portal */}
      {selectedUserRiskFactors && createPortal(
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 overflow-y-auto z-[100]"
          onClick={() => setSelectedUserRiskFactors(null)}
        >
          <div 
            className="bg-[var(--theme-bg-primary)] rounded-lg border border-[hsl(var(--border))] p-6 w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto my-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-[hsl(var(--text-primary))]">Risk Factors</h3>
              <button 
                onClick={() => setSelectedUserRiskFactors(null)}
                className="text-gray-500 hover:text-gray-400 dark:hover:text-gray-300 text-xl leading-none w-8 h-8 flex items-center justify-center rounded hover:bg-gray-700"
              >
                ×
              </button>
            </div>
            <div className="mb-4">
              <h4 className="font-medium text-white">{selectedUserRiskFactors.userName}</h4>
              <p className="text-sm text-[hsl(var(--text-secondary))]">All identified risk factors:</p>
            </div>
            <div className="space-y-3">
              {selectedUserRiskFactors.factors.map((factor, index) => (
                <div key={index} className="flex items-start p-3 bg-red-900/20 rounded-lg border-l-4 border-red-500">
                  <AlertTriangle className="h-5 w-5 text-red-500 mr-3 flex-shrink-0 mt-0.5" />
                  <span className="text-sm text-gray-300 font-medium">{factor}</span>
                </div>
              ))}
            </div>
            <div className="mt-6 flex justify-end space-x-3">
              <button 
                onClick={() => setSelectedUserRiskFactors(null)}
                className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors text-sm"
              >
                Cancel
              </button>
              <button 
                onClick={() => setSelectedUserRiskFactors(null)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      </div>
    </div>
  );
};

export default Analytics;