import React, { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { generateDepartmentReport } from '../utils/pdfGenerator';
import { apiCall } from '../hooks/useApi';
import { 
  LineChart as LineChartIcon, 
  Filter, 
  Search, 
  ChevronDown, 
  ChevronUp, 
  Download, 
  Users, 
  CheckSquare, 
  Calendar, 
  Clock, 
  AlertTriangle, 
  ArrowUpDown, 
  BarChart3
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend, AreaChart, Area } from 'recharts';

const Workload: React.FC = () => {
  const { user, token } = useAuth();
  const [startDate, setStartDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return date.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 30); // Look 30 days into the future for scheduled tasks
    return date.toISOString().split('T')[0];
  });
  const [showFilters, setShowFilters] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [viewMode, setViewMode] = useState<'calendar' | 'users'>('calendar');
  
  const { data: tasks } = useApi('/api/tasks');
  const { data: users } = useApi('/api/users');
  const { data: branches } = useApi('/api/branches');
  const { data: departments } = useApi('/api/departments');
  const { data: meetings } = useApi('/api/meetings');

  // Generate workload data
  const generateWorkloadData = () => {
    if (!tasks || !users) return { 
      dailyWorkload: [], 
      userWorkload: [], 
      overallocatedUsers: [],
      underallocatedUsers: [],
      upcomingDeadlines: []
    };
    
    // Get date range
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    
    // Filter tasks by date range (due date)
    let filteredTasks = tasks.filter((task: any) => {
      const dueDate = new Date(task.dueDate);
      return dueDate >= start && dueDate <= end;
    });
    
    // Apply additional filters
    if (selectedBranch !== 'all') {
      const branchUsers = users?.filter((u: any) => u.branchId === selectedBranch) || [];
      const userIds = branchUsers.map((u: any) => u.id);
      filteredTasks = filteredTasks.filter((task: any) => userIds.includes(task.assigneeId));
    }
    
    if (selectedDepartment !== 'all') {
      const deptUsers = users?.filter((u: any) => u.departmentId === selectedDepartment) || [];
      const userIds = deptUsers.map((u: any) => u.id);
      filteredTasks = filteredTasks.filter((task: any) => userIds.includes(task.assigneeId));
    }
    
    // Calculate daily workload
    const dailyWorkload: { [key: string]: { date: string, pending: number, inProgress: number, completed: number } } = {};
    
    // Initialize all days in the range
    let currentDate = new Date(start);
    while (currentDate <= end) {
      const dateStr = currentDate.toISOString().split('T')[0];
      dailyWorkload[dateStr] = {
        date: dateStr,
        pending: 0,
        inProgress: 0,
        completed: 0
      };
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    // Populate with task data
    filteredTasks.forEach((task: any) => {
      const dueDate = new Date(task.dueDate).toISOString().split('T')[0];
      
      if (dailyWorkload[dueDate]) {
        if (task.status === 'Completed') {
          dailyWorkload[dueDate].completed++;
        } else if (task.status === 'In Progress') {
          dailyWorkload[dueDate].inProgress++;
        } else {
          dailyWorkload[dueDate].pending++;
        }
      }
    });
    
    // Calculate user workload
    const userWorkload: { [key: string]: { 
      pending: number, 
      inProgress: number, 
      completed: number,
      highPriority: number,
      dueSoon: number,
      overdue: number,
      meetingHours: number
    } } = {};
    
    // Initialize for all users
    users.forEach((user: any) => {
      userWorkload[user.id] = {
        pending: 0,
        inProgress: 0,
        completed: 0,
        highPriority: 0,
        dueSoon: 0,
        overdue: 0,
        meetingHours: 0
      };
    });
    
    // Populate with task data
    filteredTasks.forEach((task: any) => {
      const userId = task.assigneeId;
      
      if (userWorkload[userId]) {
        if (task.status === 'Completed') {
          userWorkload[userId].completed++;
        } else if (task.status === 'In Progress') {
          userWorkload[userId].inProgress++;
        } else {
          userWorkload[userId].pending++;
        }
        
        // Count high priority tasks
        if (task.priority === 'High') {
          userWorkload[userId].highPriority++;
        }
        
        // Count tasks due soon (next 3 days)
        const dueDate = new Date(task.dueDate).getTime();
        const now = Date.now();
        const threeDaysFromNow = now + (3 * 24 * 60 * 60 * 1000);
        
        if (dueDate < now && task.status !== 'Completed') {
          userWorkload[userId].overdue++;
        } else if (dueDate < threeDaysFromNow && task.status !== 'Completed') {
          userWorkload[userId].dueSoon++;
        }
      }
    });
    
    // Add meeting hours if available
    if (meetings) {
      meetings.forEach((meeting: any) => {
        const meetingStart = new Date(meeting.startTime);
        const meetingEnd = new Date(meeting.endTime);
        
        // Only count meetings in the date range
        if (meetingStart >= start && meetingStart <= end) {
          const durationHours = (meetingEnd.getTime() - meetingStart.getTime()) / (1000 * 60 * 60);
          
          meeting.attendees.forEach((attendeeId: string) => {
            if (userWorkload[attendeeId]) {
              userWorkload[attendeeId].meetingHours += durationHours;
            }
          });
        }
      });
    }
    
    // Format data for charts and tables
    const dailyWorkloadData = Object.values(dailyWorkload);
    
    const userWorkloadData = Object.entries(userWorkload).map(([userId, data]) => {
      const userData = users.find(u => u.id === userId);
      
      if (!userData) return null;
      
      // Calculate total workload score (weighted sum of different factors)
      const workloadScore = 
        (data.pending * 1) + 
        (data.inProgress * 1.5) + 
        (data.highPriority * 2) + 
        (data.overdue * 3) + 
        (data.dueSoon * 1.5) +
        (data.meetingHours * 2);
      
      return {
        userId,
        userName: userData.name,
        role: userData.role,
        branchId: userData.branchId,
        departmentId: userData.departmentId,
        pending: data.pending,
        inProgress: data.inProgress,
        completed: data.completed,
        highPriority: data.highPriority,
        dueSoon: data.dueSoon,
        overdue: data.overdue,
        meetingHours: data.meetingHours,
        totalTasks: data.pending + data.inProgress + data.completed,
        workloadScore
      };
    }).filter(Boolean).sort((a: any, b: any) => b.workloadScore - a.workloadScore);
    
    // Identify overallocated and underallocated users
    const overallocatedUsers = userWorkloadData.filter((u: any) => 
      u.workloadScore > 30 || u.overdue > 3 || (u.pending + u.inProgress) > 15
    );
    
    const underallocatedUsers = userWorkloadData.filter((u: any) => 
      u.workloadScore < 10 && (u.pending + u.inProgress) < 5 && u.totalTasks > 0
    );
    
    // Get upcoming deadlines
    const upcomingDeadlines = filteredTasks
      .filter((task: any) => task.status !== 'Completed')
      .sort((a: any, b: any) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .slice(0, 10)
      .map((task: any) => ({
        id: task.id,
        title: task.title,
        dueDate: task.dueDate,
        assigneeId: task.assigneeId,
        assigneeName: getUserName(task.assigneeId),
        priority: task.priority,
        status: task.status,
        isOverdue: new Date(task.dueDate) < new Date()
      }));
    
    return {
      dailyWorkload: dailyWorkloadData,
      userWorkload: userWorkloadData,
      overallocatedUsers,
      underallocatedUsers,
      upcomingDeadlines
    };
  };

  // Get user name by ID
  const getUserName = (userId: string) => {
    if (!users) return 'Unknown User';
    const user = users.find(u => u.id === userId);
    return user ? user.name : 'Unknown User';
  };

  // Get branch name by ID
  const getBranchName = (branchId: string) => {
    if (!branches) return 'Unknown Branch';
    const branch = branches.find(b => b.id === branchId);
    return branch ? branch.name : 'Unknown Branch';
  };

  // Get department name by ID
  const getDepartmentName = (departmentId: string) => {
    if (!departments) return 'Unknown Department';
    const department = departments.find(d => d.id === departmentId);
    return department ? department.name : 'Unknown Department';
  };

  // Get workload severity level
  const getWorkloadSeverity = (workloadScore: number) => {
    if (workloadScore > 40) return 'critical';
    if (workloadScore > 30) return 'high';
    if (workloadScore > 20) return 'medium';
    if (workloadScore > 10) return 'normal';
    return 'low';
  };

  // Get severity color
  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-900/30 text-red-300 dark:bg-red-900/30 dark:text-red-300';
      case 'high':
        return 'bg-orange-900/30 text-orange-300 dark:bg-orange-900/30 dark:text-orange-300';
      case 'medium':
        return 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300';
      case 'normal':
        return 'bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300';
      case 'low':
        return 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300';
      default:
        return 'bg-gray-800 text-gray-300 dark:bg-gray-700/50 dark:text-gray-300';
    }
  };

  const workloadData = generateWorkloadData();

  const exportWorkloadPDF = async () => {
    try {
      // Get organization branding data (including logo and colors)
      let organizationBranding;
      try {
        const brandingResponse = await apiCall('/api/organization/branding', { token: token! });
        organizationBranding = {
          name: brandingResponse?.name || organization?.name || 'Team-IT',
          logoData: brandingResponse?.logoData || null,
          primaryColor: brandingResponse?.primaryColor || '#2563eb'
        };
      } catch (brandingError) {
        console.warn('Failed to fetch organization branding, using fallback:', brandingError);
        // Use fallback branding from organization data
        organizationBranding = {
          name: organization?.name || 'Team-IT',
          logoData: null,
          primaryColor: '#2563eb'
        };
      }

      // Prepare department-level data for PDF generation
      const departmentData = {
        departmentName: 'Organization-wide Workload Analysis',
        description: 'Comprehensive workload analysis across all departments and teams',
        period: { startDate, endDate },
        metrics: {
          totalUsers: workloadData.userWorkload.length,
          overallocatedUsers: workloadData.overallocatedUsers.length,
          underallocatedUsers: workloadData.underallocatedUsers.length,
          upcomingDeadlines: workloadData.upcomingDeadlines.length,
          averageWorkloadScore: workloadData.userWorkload.length > 0 ? 
            Math.round(workloadData.userWorkload.reduce((sum, user) => sum + user.workloadScore, 0) / workloadData.userWorkload.length) : 0
        },
        members: workloadData.userWorkload.map(user => ({
          name: user.userName,
          role: user.role || 'N/A',
          tasksCompleted: user.completed,
          completionRate: user.completionRate,
          averageRating: user.avgRating,
          specialMetrics: {
            pending: user.pending,
            inProgress: user.inProgress,
            overdue: user.overdue,
            workloadScore: Math.round(user.workloadScore),
            highPriority: user.highPriority
          }
        })),
        overallocatedMembers: workloadData.overallocatedUsers.map(user => ({
          name: user.userName,
          role: user.role || 'N/A',
          workloadScore: Math.round(user.workloadScore),
          pendingTasks: user.pending,
          inProgressTasks: user.inProgress,
          overdueTasks: user.overdue,
          highPriorityTasks: user.highPriority
        })),
        underallocatedMembers: workloadData.underallocatedUsers.map(user => ({
          name: user.userName,
          role: user.role || 'N/A',
          workloadScore: Math.round(user.workloadScore),
          pendingTasks: user.pending,
          inProgressTasks: user.inProgress,
          completedTasks: user.completed
        })),
        upcomingDeadlines: workloadData.upcomingDeadlines.slice(0, 10).map(task => ({
          taskTitle: task.title,
          assigneeName: task.assigneeName,
          dueDate: task.dueDate,
          priority: task.priority,
          status: task.status,
          isOverdue: task.isOverdue
        }))
      };

      // Generate professional PDF with complete branding
      const doc = await generateDepartmentReport(departmentData, organizationBranding);
      
      // Save the PDF
      doc.save(`${organizationBranding.name.toLowerCase().replace(/\s+/g, '-')}-workload-analysis-report-${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error('Error generating workload PDF:', error);
      alert('Failed to generate PDF report. Please try again.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
        <div>
          <h1 className="text-3xl font-bold text-white">Workload Visualizer</h1>
          <p className="text-gray-400 mt-2">Balance work based on actual capacity and availability</p>
        </div>
        <div className="flex space-x-3">
          <div className="flex bg-gray-700 rounded-xl p-1">
            <button
              onClick={() => setViewMode('calendar')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                viewMode === 'calendar'
                  ? 'bg-gray-600 text-white shadow-sm'
                  : 'text-gray-300'
              }`}
            >
              Calendar View
            </button>
            <button
              onClick={() => setViewMode('users')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                viewMode === 'users'
                  ? 'bg-gray-600 text-white shadow-sm'
                  : 'text-gray-300'
              }`}
            >
              User View
            </button>
          </div>
          
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="monday-btn-secondary"
          >
            <Filter className="h-5 w-5 mr-2" />
            Filters
            {showFilters ? <ChevronUp className="h-4 w-4 ml-2" /> : <ChevronDown className="h-4 w-4 ml-2" />}
          </button>
          
          <button
            onClick={exportWorkloadPDF}
            className="monday-btn-primary"
          >
            <Download className="h-5 w-5 mr-2" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="meta-card p-6 animate-scale-in">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="monday-form-label">Date Range</label>
              <div className="flex space-x-2">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="monday-input"
                />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="monday-input"
                />
              </div>
            </div>
            
            <div>
              <label className="monday-form-label">Branch</label>
              <select
                value={selectedBranch}
                onChange={(e) => {
                  setSelectedBranch(e.target.value);
                  if (e.target.value !== 'all') {
                    // Reset department if branch changes
                    setSelectedDepartment('all');
                  }
                }}
                className="monday-form-select"
              >
                <option value="all">All Branches</option>
                {branches?.map((branch: any) => (
                  <option key={branch.id} value={branch.id}>{branch.name}</option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="monday-form-label">Department</label>
              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className="monday-form-select"
                disabled={selectedBranch === 'all'}
              >
                <option value="all">All Departments</option>
                {departments?.filter((dept: any) => 
                  selectedBranch === 'all' || dept.branchId === selectedBranch
                ).map((dept: any) => (
                  <option key={dept.id} value={dept.id}>{dept.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Calendar View */}
      {viewMode === 'calendar' && (
        <div className="meta-card p-6">
          <h2 className="text-xl font-bold text-white mb-6">Task Distribution Calendar</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={workloadData.dailyWorkload}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={(date) => new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                />
                <YAxis />
                <Tooltip 
                  formatter={(value, name) => [value, name === 'pending' ? 'Pending' : name === 'inProgress' ? 'In Progress' : 'Completed']}
                  labelFormatter={(label) => new Date(label).toLocaleDateString()}
                />
                <Legend />
                <Area 
                  type="monotone" 
                  dataKey="completed" 
                  stackId="1" 
                  stroke="#10B981" 
                  fill="#10B981" 
                  name="Completed"
                />
                <Area 
                  type="monotone" 
                  dataKey="inProgress" 
                  stackId="1" 
                  stroke="#3B82F6" 
                  fill="#3B82F6" 
                  name="In Progress"
                />
                <Area 
                  type="monotone" 
                  dataKey="pending" 
                  stackId="1" 
                  stroke="#F59E0B" 
                  fill="#F59E0B" 
                  name="Pending"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-6 bg-blue-900/20 p-4 rounded-xl">
            <div className="flex items-start space-x-3">
              <div className="p-2 bg-blue-900/30 rounded-lg mt-1">
                <Calendar className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Workload Distribution Insights</h3>
                <p className="text-blue-700 dark:text-blue-400 mb-2">
                  {workloadData.dailyWorkload.reduce((max, day) => Math.max(max, day.pending + day.inProgress + day.completed), 0)} tasks on the busiest day.
                </p>
                <p className="text-blue-700 dark:text-blue-400">
                  {workloadData.dailyWorkload.filter(day => (day.pending + day.inProgress) > 10).length} days have more than 10 active tasks.
                  {workloadData.dailyWorkload.filter(day => (day.pending + day.inProgress) > 10).length > 5 ? 
                    ' Consider redistributing work to balance the load.' : ''}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* User Workload View */}
      {viewMode === 'users' && (
        <div className="meta-card p-6">
          <h2 className="text-xl font-bold text-white mb-6">User Workload Distribution</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart 
                data={workloadData.userWorkload.slice(0, 10)} 
                layout="vertical"
                margin={{ top: 5, right: 30, left: 100, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis type="category" dataKey="userName" width={100} />
                <Tooltip />
                <Legend />
                <Bar dataKey="pending" name="Pending" stackId="a" fill="#F59E0B" />
                <Bar dataKey="inProgress" name="In Progress" stackId="a" fill="#3B82F6" />
                <Bar dataKey="completed" name="Completed" stackId="a" fill="#10B981" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-red-900/20 p-4 rounded-xl">
              <h3 className="font-semibold text-red-300 mb-2">Overallocated Users</h3>
              <p className="text-red-700 dark:text-red-400 text-sm mb-3">
                Users with excessive workload who may need assistance.
              </p>
              <div className="space-y-2">
                {workloadData.overallocatedUsers.slice(0, 3).map((user: any) => (
                  <div key={user.userId} className="flex items-center justify-between">
                    <span className="text-sm text-red-300">{user.userName}</span>
                    <span className="text-sm font-semibold text-red-300">
                      {user.pending + user.inProgress} active tasks
                    </span>
                  </div>
                ))}
                {workloadData.overallocatedUsers.length === 0 && (
                  <p className="text-center text-red-700 dark:text-red-400 text-sm">
                    No overallocated users detected
                  </p>
                )}
              </div>
            </div>
            
            <div className="bg-green-900/20 p-4 rounded-xl">
              <h3 className="font-semibold text-green-300 mb-2">Underallocated Users</h3>
              <p className="text-green-700 dark:text-green-400 text-sm mb-3">
                Users with capacity for additional tasks.
              </p>
              <div className="space-y-2">
                {workloadData.underallocatedUsers.slice(0, 3).map((user: any) => (
                  <div key={user.userId} className="flex items-center justify-between">
                    <span className="text-sm text-green-300">{user.userName}</span>
                    <span className="text-sm font-semibold text-green-300">
                      {user.pending + user.inProgress} active tasks
                    </span>
                  </div>
                ))}
                {workloadData.underallocatedUsers.length === 0 && (
                  <p className="text-center text-green-700 dark:text-green-400 text-sm">
                    No underallocated users detected
                  </p>
                )}
              </div>
            </div>
            
            <div className="bg-blue-900/20 p-4 rounded-xl">
              <h3 className="font-semibold text-blue-300 mb-2">Workload Balance</h3>
              <p className="text-blue-700 dark:text-blue-400 text-sm mb-3">
                Overall team workload distribution assessment.
              </p>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-blue-300">Balance Score</span>
                  <span className="text-sm font-semibold text-blue-300">
                    {workloadData.overallocatedUsers.length > 5 ? 'Poor' : 
                     workloadData.overallocatedUsers.length > 2 ? 'Fair' : 'Good'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-blue-300">Rebalance Needed</span>
                  <span className="text-sm font-semibold text-blue-300">
                    {workloadData.overallocatedUsers.length > 2 && workloadData.underallocatedUsers.length > 0 ? 'Yes' : 'No'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Detailed User Workload */}
      <div className="meta-card p-6">
        <h2 className="text-xl font-bold text-white mb-6">Detailed User Workload</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-700/50">
              <tr>
                <th className="teams-table-header">User</th>
                <th className="teams-table-header">Pending</th>
                <th className="teams-table-header">In Progress</th>
                <th className="teams-table-header">High Priority</th>
                <th className="teams-table-header">Due Soon</th>
                <th className="teams-table-header">Overdue</th>
                <th className="teams-table-header">Meeting Hours</th>
                <th className="teams-table-header">Workload</th>
              </tr>
            </thead>
            <tbody className="monday-modal-content">
              {workloadData.userWorkload.map((user: any) => {
                const severity = getWorkloadSeverity(user.workloadScore);
                
                return (
                  <tr key={user.userId} className="even:bg-gray-50/50 dark:even:bg-gray-700/20 hover:bg-gray-700/50 transition-colors duration-200 border-b border-gray-100 dark:border-gray-700/50">
                    <td className="teams-monday-table-cell">
                      <div className="flex items-center space-x-3">
                        <div className="h-8 w-8 rounded-full overflow-hidden bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-md">
                          <span className="text-white font-semibold text-xs">
                            {user.userName.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <span className="text-sm font-medium text-white">{user.userName}</span>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{user.role}</p>
                        </div>
                      </div>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className="text-sm text-white">{user.pending}</span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className="text-sm text-white">{user.inProgress}</span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className={`text-sm ${user.highPriority > 3 ? 'text-red-600 dark:text-red-400 font-medium' : 'text-white'}`}>
                        {user.highPriority}
                      </span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className={`text-sm ${user.dueSoon > 3 ? 'text-yellow-600 dark:text-yellow-400 font-medium' : 'text-white'}`}>
                        {user.dueSoon}
                      </span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className={`text-sm ${user.overdue > 0 ? 'text-red-600 dark:text-red-400 font-medium' : 'text-white'}`}>
                        {user.overdue}
                      </span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className={`text-sm ${user.meetingHours > 10 ? 'text-yellow-600 dark:text-yellow-400 font-medium' : 'text-white'}`}>
                        {user.meetingHours}
                      </span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getSeverityColor(severity)}`}>
                        {severity.charAt(0).toUpperCase() + severity.slice(1)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upcoming Deadlines */}
      <div className="meta-card p-6">
        <h2 className="text-xl font-bold text-white mb-6">Upcoming Deadlines</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-700/50">
              <tr>
                <th className="teams-table-header">Task</th>
                <th className="teams-table-header">Assignee</th>
                <th className="teams-table-header">Due Date</th>
                <th className="teams-table-header">Priority</th>
                <th className="teams-table-header">Status</th>
              </tr>
            </thead>
            <tbody className="monday-modal-content">
              {workloadData.upcomingDeadlines.map((task: any) => (
                <tr key={task.id} className="even:bg-gray-50/50 dark:even:bg-gray-700/20 hover:bg-gray-700/50 transition-colors duration-200 border-b border-gray-100 dark:border-gray-700/50">
                  <td className="teams-monday-table-cell">
                    <span className="text-sm font-medium text-white">{task.title}</span>
                  </td>
                  <td className="teams-monday-table-cell">
                    <div className="flex items-center space-x-2">
                      <div className="h-6 w-6 rounded-full overflow-hidden bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-sm">
                        <span className="text-white font-semibold text-xs">
                          {task.assigneeName.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <span className="text-sm text-white">{task.assigneeName}</span>
                    </div>
                  </td>
                  <td className="teams-monday-table-cell">
                    <span className={`text-sm ${task.isOverdue ? 'text-red-600 dark:text-red-400 font-medium' : 'text-white'}`}>
                      {new Date(task.dueDate).toLocaleDateString()}
                      {task.isOverdue && ' (Overdue)'}
                    </span>
                  </td>
                  <td className="teams-monday-table-cell">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      task.priority === 'High' ? 'bg-red-900/30 text-red-300 dark:bg-red-900/30 dark:text-red-300' :
                      task.priority === 'Medium' ? 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300' :
                      'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300'
                    }`}>
                      {task.priority}
                    </span>
                  </td>
                  <td className="teams-monday-table-cell">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      task.status === 'Completed' ? 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300' :
                      task.status === 'In Progress' ? 'bg-blue-900/30 text-blue-300 dark:bg-blue-900/30 dark:text-blue-300' :
                      'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300'
                    }`}>
                      {task.status}
                    </span>
                  </td>
                </tr>
              ))}
              {workloadData.upcomingDeadlines.length === 0 && (
                <tr>
                  <td colSpan={5} className="teams-monday-table-cell text-center py-8">
                    <Calendar className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                    <p className="text-gray-500 dark:text-gray-400">No upcoming deadlines found</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Workload Balancing Recommendations */}
      <div className="meta-card p-6">
        <h2 className="text-xl font-bold text-white mb-6">Workload Balancing Recommendations</h2>
        
        <div className="space-y-4">
          {workloadData.overallocatedUsers.length > 0 && (
            <div className="bg-red-900/20 p-4 rounded-xl border border-red-700/50">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-red-900/30 rounded-lg mt-1">
                  <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">Overallocated Team Members</h3>
                  <p className="text-red-700 dark:text-red-400 mb-2">
                    {workloadData.overallocatedUsers.length} users have excessive workloads that may impact quality and timelines.
                  </p>
                  <div className="space-y-2">
                    <p className="text-red-700 dark:text-red-400">Recommendations:</p>
                    <ul className="list-disc list-inside text-red-700 dark:text-red-400 text-sm">
                      <li>Redistribute {workloadData.overallocatedUsers.reduce((sum: number, user: any) => sum + user.overdue, 0)} overdue tasks from overloaded users</li>
                      <li>Consider reassigning {Math.min(5, workloadData.overallocatedUsers.reduce((sum: number, user: any) => sum + user.pending, 0))} pending tasks to underallocated team members</li>
                      <li>Review meeting schedules for users with high meeting hours</li>
                      <li>Provide additional support or extend deadlines where possible</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {workloadData.underallocatedUsers.length > 0 && (
            <div className="bg-green-900/20 p-4 rounded-xl border border-green-700/50">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-green-900/30 rounded-lg mt-1">
                  <Users className="h-5 w-5 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">Available Capacity</h3>
                  <p className="text-green-700 dark:text-green-400 mb-2">
                    {workloadData.underallocatedUsers.length} users have capacity for additional tasks.
                  </p>
                  <div className="space-y-2">
                    <p className="text-green-700 dark:text-green-400">Recommendations:</p>
                    <ul className="list-disc list-inside text-green-700 dark:text-green-400 text-sm">
                      <li>Assign new tasks to these team members first</li>
                      <li>Consider redistributing tasks from overallocated users</li>
                      <li>Involve these users in cross-training or support activities</li>
                      <li>Review skill sets to ensure appropriate task allocation</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {workloadData.dailyWorkload.filter((day: any) => day.pending + day.inProgress > 15).length > 0 && (
            <div className="bg-yellow-900/20 p-4 rounded-xl border border-yellow-700/50">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-yellow-900/30 rounded-lg mt-1">
                  <Calendar className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">Deadline Clustering</h3>
                  <p className="text-yellow-700 dark:text-yellow-400 mb-2">
                    {workloadData.dailyWorkload.filter((day: any) => day.pending + day.inProgress > 15).length} days have more than 15 tasks due.
                  </p>
                  <div className="space-y-2">
                    <p className="text-yellow-700 dark:text-yellow-400">Recommendations:</p>
                    <ul className="list-disc list-inside text-yellow-700 dark:text-yellow-400 text-sm">
                      <li>Redistribute deadlines to balance workload across the calendar</li>
                      <li>Prioritize critical tasks on high-volume days</li>
                      <li>Consider extending non-critical deadlines to less busy days</li>
                      <li>Plan for additional resources during peak periods</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {workloadData.userWorkload.filter((u: any) => u.meetingHours > 15).length > 0 && (
            <div className="bg-blue-900/20 p-4 rounded-xl border border-blue-700/50">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-blue-900/30 rounded-lg mt-1">
                  <Clock className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">Meeting Overload</h3>
                  <p className="text-blue-700 dark:text-blue-400 mb-2">
                    {workloadData.userWorkload.filter((u: any) => u.meetingHours > 15).length} users spend more than 15 hours in meetings.
                  </p>
                  <div className="space-y-2">
                    <p className="text-blue-700 dark:text-blue-400">Recommendations:</p>
                    <ul className="list-disc list-inside text-blue-700 dark:text-blue-400 text-sm">
                      <li>Review meeting attendance requirements</li>
                      <li>Consider implementing meeting-free days or blocks</li>
                      <li>Adjust task deadlines to account for meeting commitments</li>
                      <li>Evaluate meeting effectiveness and reduce unnecessary meetings</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {workloadData.userWorkload.length === 0 && (
            <div className="bg-gray-700/50 p-4 rounded-xl">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-gray-600 rounded-lg mt-1">
                  <Users className="h-5 w-5 text-gray-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">No Workload Data</h3>
                  <p className="text-gray-400">
                    No workload data found for the selected filters. Try adjusting your date range or filters.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Workload;