import React, { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { 
  Clock, 
  Filter, 
  Search, 
  ChevronDown, 
  ChevronUp, 
  ArrowUpDown, 
  CheckSquare, 
  AlertTriangle, 
  BarChart3, 
  Download, 
  Users, 
  Building, 
  GitBranch, 
  Calendar, 
  ArrowRight
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend, Sankey, Scatter } from 'recharts';

const Bottlenecks: React.FC = () => {
  const { user } = useAuth();
  const [startDate, setStartDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return date.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [selectedTaskType, setSelectedTaskType] = useState('all');
  
  const { data: tasks } = useApi('/api/tasks');
  const { data: users } = useApi('/api/users');
  const { data: branches } = useApi('/api/branches');
  const { data: departments } = useApi('/api/departments');

  // Generate bottleneck data
  const generateBottleneckData = () => {
    if (!tasks) return { statusDurations: [], statusTransitions: [], userBottlenecks: [] };
    
    // Get date range
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    
    // Filter tasks by date range
    let filteredTasks = tasks.filter((task: any) => {
      const taskDate = new Date(task.createdAt);
      return taskDate >= start && taskDate <= end;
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
    
    if (selectedTaskType !== 'all') {
      filteredTasks = filteredTasks.filter((task: any) => task.type === selectedTaskType);
    }
    
    // Calculate average time spent in each status
    const statusDurations: { [key: string]: { count: number, totalDays: number } } = {
      'Pending': { count: 0, totalDays: 0 },
      'In Progress': { count: 0, totalDays: 0 },
      'Completed': { count: 0, totalDays: 0 }
    };
    
    // Calculate status transitions
    const statusTransitions: { [key: string]: number } = {
      'Pending->In Progress': 0,
      'In Progress->Completed': 0,
      'Pending->Completed': 0
    };
    
    // Calculate user bottlenecks
    const userBottlenecks: { [key: string]: { pending: number, inProgress: number, completed: number, avgCompletionDays: number } } = {};
    
    // Process tasks
    filteredTasks.forEach((task: any) => {
      // For simplicity, we'll use task creation date as the start of "Pending" status
      const createdDate = new Date(task.createdAt).getTime();
      
      // For completed tasks, calculate total duration
      if (task.status === 'Completed' && task.completedAt) {
        const completedDate = new Date(task.completedAt).getTime();
        const durationDays = (completedDate - createdDate) / (1000 * 60 * 60 * 24);
        
        statusDurations['Completed'].count++;
        statusDurations['Completed'].totalDays += durationDays;
        
        // Assume the task went through all statuses
        statusTransitions['Pending->In Progress']++;
        statusTransitions['In Progress->Completed']++;
      } else if (task.status === 'In Progress') {
        // For in-progress tasks, calculate time since creation
        const now = Date.now();
        const durationDays = (now - createdDate) / (1000 * 60 * 60 * 24);
        
        statusDurations['In Progress'].count++;
        statusDurations['In Progress'].totalDays += durationDays;
        
        statusTransitions['Pending->In Progress']++;
      } else if (task.status === 'Pending') {
        // For pending tasks, calculate time since creation
        const now = Date.now();
        const durationDays = (now - createdDate) / (1000 * 60 * 60 * 24);
        
        statusDurations['Pending'].count++;
        statusDurations['Pending'].totalDays += durationDays;
      }
      
      // Track user bottlenecks
      const userId = task.assigneeId;
      if (!userBottlenecks[userId]) {
        userBottlenecks[userId] = {
          pending: 0,
          inProgress: 0,
          completed: 0,
          avgCompletionDays: 0
        };
      }
      
      if (task.status === 'Pending') {
        userBottlenecks[userId].pending++;
      } else if (task.status === 'In Progress') {
        userBottlenecks[userId].inProgress++;
      } else if (task.status === 'Completed') {
        userBottlenecks[userId].completed++;
        
        if (task.completedAt) {
          const completedDate = new Date(task.completedAt).getTime();
          const durationDays = (completedDate - createdDate) / (1000 * 60 * 60 * 24);
          
          // Update average completion time
          const currentTotal = userBottlenecks[userId].avgCompletionDays * (userBottlenecks[userId].completed - 1);
          userBottlenecks[userId].avgCompletionDays = (currentTotal + durationDays) / userBottlenecks[userId].completed;
        }
      }
    });
    
    // Format data for charts
    const statusDurationsData = Object.entries(statusDurations).map(([status, data]) => ({
      status,
      avgDays: data.count > 0 ? Math.round((data.totalDays / data.count) * 10) / 10 : 0
    }));
    
    const statusTransitionsData = Object.entries(statusTransitions).map(([transition, count]) => ({
      transition,
      count
    }));
    
    const userBottlenecksData = Object.entries(userBottlenecks).map(([userId, data]) => ({
      userId,
      userName: getUserName(userId),
      pending: data.pending,
      inProgress: data.inProgress,
      completed: data.completed,
      avgCompletionDays: Math.round(data.avgCompletionDays * 10) / 10,
      totalTasks: data.pending + data.inProgress + data.completed
    })).sort((a, b) => b.avgCompletionDays - a.avgCompletionDays);
    
    return {
      statusDurations: statusDurationsData,
      statusTransitions: statusTransitionsData,
      userBottlenecks: userBottlenecksData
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

  const bottleneckData = generateBottleneckData();

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
        <div>
          <h1 className="text-3xl font-bold text-white">Process Bottlenecks</h1>
          <p className="text-gray-400 mt-2">Identify and resolve workflow bottlenecks</p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="monday-btn-secondary"
          >
            <Filter className="h-5 w-5 mr-2" />
            Filters
            {showFilters ? <ChevronUp className="h-4 w-4 ml-2" /> : <ChevronDown className="h-4 w-4 ml-2" />}
          </button>
          
          <button
            onClick={() => {
              // Export bottleneck data
              const element = document.createElement('a');
              const data = JSON.stringify(bottleneckData);
              const file = new Blob([data], {type: 'application/json'});
              element.href = URL.createObjectURL(file);
              element.download = `bottleneck-analysis-${new Date().toISOString().split('T')[0]}.json`;
              document.body.appendChild(element);
              element.click();
              document.body.removeChild(element);
            }}
            className="monday-btn-primary"
          >
            <Download className="h-5 w-5 mr-2" />
            Export Analysis
          </button>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <div className="meta-card p-6 animate-scale-in">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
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

      {/* Status Duration Analysis */}
      <div className="meta-card p-6 bg-gray-800 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-6">Status Duration Analysis</h2>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bottleneckData.statusDurations}>
              <CartesianGrid strokeDasharray="1 1" stroke="#4b5563" strokeOpacity={0.3} />
              <XAxis 
                dataKey="status" 
                tick={{ fontSize: 12, fill: '#d1d5db' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis 
                label={{ value: 'Average Days', angle: -90, position: 'insideLeft', style: { fill: '#d1d5db' } }} 
                tick={{ fontSize: 12, fill: '#d1d5db' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip 
                formatter={(value) => [`${value} days`, 'Avg. Time in Status']} 
                contentStyle={{
                  backgroundColor: '#374151',
                  border: 'none',
                  borderRadius: '8px',
                  color: '#fff',
                  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.3)'
                }}
              />
              <Bar 
                dataKey="avgDays" 
                name="Average Days in Status" 
                fill="url(#gradientBottleneck)" 
                radius={[6, 6, 0, 0]} 
              />
              <defs>
                <linearGradient id="gradientBottleneck" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ef4444" />
                  <stop offset="100%" stopColor="#dc2626" />
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {bottleneckData.statusDurations.map((status) => (
            <div key={status.status} className="bg-gray-700/50 p-4 rounded-xl">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-white">{status.status}</h3>
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                  status.avgDays > 5 ? 'bg-red-900/30 text-red-300 dark:bg-red-900/30 dark:text-red-300' :
                  status.avgDays > 3 ? 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300' :
                  'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300'
                }`}>
                  {status.avgDays} days
                </span>
              </div>
              <p className="text-sm text-gray-400">
                {status.status === 'Pending' && 'Tasks waiting to be started'}
                {status.status === 'In Progress' && 'Tasks currently being worked on'}
                {status.status === 'Completed' && 'Total time to complete tasks'}
              </p>
              {status.avgDays > 3 && status.status !== 'Completed' && (
                <div className="mt-2 text-sm text-red-600 dark:text-red-400 flex items-center">
                  <AlertTriangle className="h-4 w-4 mr-1" />
                  <span>Potential bottleneck detected</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Status Transition Analysis */}
      <div className="meta-card p-6 bg-gray-800 border border-gray-700">
        <h2 className="text-xl font-bold text-white mb-6">Status Transition Analysis</h2>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bottleneckData.statusTransitions}>
              <CartesianGrid strokeDasharray="1 1" stroke="#4b5563" strokeOpacity={0.3} />
              <XAxis 
                dataKey="transition" 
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
                formatter={(value) => [value, 'Transitions']} 
                contentStyle={{
                  backgroundColor: '#374151',
                  border: 'none',
                  borderRadius: '8px',
                  color: '#fff',
                  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.3)'
                }}
              />
              <Bar 
                dataKey="count" 
                name="Number of Transitions" 
                fill="url(#gradientTransitions)" 
                radius={[6, 6, 0, 0]} 
              />
              <defs>
                <linearGradient id="gradientTransitions" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22c55e" />
                  <stop offset="100%" stopColor="#16a34a" />
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-6 space-y-4">
          <div className="bg-blue-900/20 p-4 rounded-xl">
            <h3 className="font-semibold text-blue-300 mb-2">Workflow Insights</h3>
            <p className="text-blue-700 dark:text-blue-400 text-sm">
              {bottleneckData.statusTransitions.find(t => t.transition === 'Pending->In Progress')?.count || 0} tasks moved from Pending to In Progress, while 
              {' '}{bottleneckData.statusTransitions.find(t => t.transition === 'In Progress->Completed')?.count || 0} tasks moved from In Progress to Completed.
              {' '}
              {bottleneckData.statusTransitions.find(t => t.transition === 'Pending->In Progress')?.count || 0 > 
               (bottleneckData.statusTransitions.find(t => t.transition === 'In Progress->Completed')?.count || 0) + 5 
                ? 'This suggests a bottleneck in the In Progress stage.' 
                : 'The workflow appears to be flowing smoothly between stages.'}
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {bottleneckData.statusTransitions.map((transition) => (
              <div key={transition.transition} className="bg-gray-700/50 p-4 rounded-xl">
                <div className="flex items-center space-x-2 mb-2">
                  <div className="flex items-center space-x-1">
                    <span className="text-sm font-medium text-white">{transition.transition.split('->')[0]}</span>
                    <ArrowRight className="h-4 w-4 text-gray-500" />
                    <span className="text-sm font-medium text-white">{transition.transition.split('->')[1]}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Transitions</span>
                  <span className="text-sm font-semibold text-white">{transition.count}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* User Bottleneck Analysis */}
      <div className="meta-card p-6">
        <h2 className="text-xl font-bold text-white mb-6">User Bottleneck Analysis</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-700/50">
              <tr>
                <th className="teams-table-header">User</th>
                <th className="teams-table-header">Pending Tasks</th>
                <th className="teams-table-header">In Progress Tasks</th>
                <th className="teams-table-header">Completed Tasks</th>
                <th className="teams-table-header">Avg. Completion Time</th>
                <th className="teams-table-header">Total Tasks</th>
                <th className="teams-table-header">Bottleneck Risk</th>
              </tr>
            </thead>
            <tbody className="monday-modal-content">
              {bottleneckData.userBottlenecks.map((user) => {
                // Calculate bottleneck risk
                const pendingRatio = user.totalTasks > 0 ? user.pending / user.totalTasks : 0;
                const inProgressRatio = user.totalTasks > 0 ? user.inProgress / user.totalTasks : 0;
                const completionTimeRisk = user.avgCompletionDays > 5 ? 'high' : user.avgCompletionDays > 3 ? 'medium' : 'low';
                const taskDistributionRisk = pendingRatio > 0.5 ? 'high' : inProgressRatio > 0.5 ? 'medium' : 'low';
                
                // Combined risk
                const overallRisk = completionTimeRisk === 'high' || taskDistributionRisk === 'high' ? 'high' :
                                   completionTimeRisk === 'medium' || taskDistributionRisk === 'medium' ? 'medium' : 'low';
                
                return (
                  <tr key={user.userId} className="hover:bg-gray-700/50">
                    <td className="teams-monday-table-cell">
                      <div className="flex items-center space-x-3">
                        <div className="h-8 w-8 rounded-full overflow-hidden bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-md">
                          <span className="text-white font-semibold text-xs">
                            {user.userName.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <span className="text-sm font-medium text-white">{user.userName}</span>
                      </div>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className={`text-sm ${user.pending > 5 ? 'text-red-600 dark:text-red-400 font-medium' : 'text-white'}`}>
                        {user.pending}
                      </span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className={`text-sm ${user.inProgress > 5 ? 'text-yellow-600 dark:text-yellow-400 font-medium' : 'text-white'}`}>
                        {user.inProgress}
                      </span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className="text-sm text-white">{user.completed}</span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className={`text-sm ${
                        user.avgCompletionDays > 5 ? 'text-red-600 dark:text-red-400 font-medium' :
                        user.avgCompletionDays > 3 ? 'text-yellow-600 dark:text-yellow-400 font-medium' :
                        'text-white'
                      }`}>
                        {user.avgCompletionDays} days
                      </span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className="text-sm text-white">{user.totalTasks}</span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        overallRisk === 'high' ? 'bg-red-900/30 text-red-300 dark:bg-red-900/30 dark:text-red-300' :
                        overallRisk === 'medium' ? 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300' :
                        'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300'
                      }`}>
                        {overallRisk.charAt(0).toUpperCase() + overallRisk.slice(1)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottleneck Recommendations */}
      <div className="meta-card p-6">
        <h2 className="text-xl font-bold text-white mb-6">Bottleneck Recommendations</h2>
        
        <div className="space-y-4">
          {bottleneckData.statusDurations.find(s => s.status === 'Pending' && s.avgDays > 3) && (
            <div className="bg-yellow-900/20 p-4 rounded-xl border border-yellow-700/50">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-yellow-900/30 rounded-lg mt-1">
                  <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">Pending Task Bottleneck</h3>
                  <p className="text-yellow-700 dark:text-yellow-400 mb-2">
                    Tasks are spending an average of {bottleneckData.statusDurations.find(s => s.status === 'Pending')?.avgDays} days in the Pending status.
                  </p>
                  <div className="space-y-2">
                    <p className="text-yellow-700 dark:text-yellow-400">Recommendations:</p>
                    <ul className="list-disc list-inside text-yellow-700 dark:text-yellow-400 text-sm">
                      <li>Review task assignment process to ensure tasks are assigned promptly</li>
                      <li>Implement automated reminders for pending tasks</li>
                      <li>Consider redistributing workload among team members</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {bottleneckData.statusDurations.find(s => s.status === 'In Progress' && s.avgDays > 4) && (
            <div className="bg-red-900/20 p-4 rounded-xl border border-red-700/50">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-red-900/30 rounded-lg mt-1">
                  <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">In Progress Task Bottleneck</h3>
                  <p className="text-red-700 dark:text-red-400 mb-2">
                    Tasks are spending an average of {bottleneckData.statusDurations.find(s => s.status === 'In Progress')?.avgDays} days in the In Progress status.
                  </p>
                  <div className="space-y-2">
                    <p className="text-red-700 dark:text-red-400">Recommendations:</p>
                    <ul className="list-disc list-inside text-red-700 dark:text-red-400 text-sm">
                      <li>Identify common blockers that delay task completion</li>
                      <li>Provide additional resources or training to team members</li>
                      <li>Break down complex tasks into smaller, manageable subtasks</li>
                      <li>Implement daily check-ins for tasks that are taking longer than expected</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {bottleneckData.userBottlenecks.filter(u => u.avgCompletionDays > 5).length > 0 && (
            <div className="bg-blue-900/20 p-4 rounded-xl border border-blue-700/50">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-blue-900/30 rounded-lg mt-1">
                  <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">User Workload Bottlenecks</h3>
                  <p className="text-blue-700 dark:text-blue-400 mb-2">
                    {bottleneckData.userBottlenecks.filter(u => u.avgCompletionDays > 5).length} users have high average task completion times.
                  </p>
                  <div className="space-y-2">
                    <p className="text-blue-700 dark:text-blue-400">Recommendations:</p>
                    <ul className="list-disc list-inside text-blue-700 dark:text-blue-400 text-sm">
                      <li>Review workload distribution across team members</li>
                      <li>Consider temporary reassignment of tasks from overloaded users</li>
                      <li>Provide additional support or resources to users with high workloads</li>
                      <li>Implement capacity planning to prevent future bottlenecks</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {bottleneckData.statusDurations.every(s => s.avgDays < 3) && 
           bottleneckData.userBottlenecks.every(u => u.avgCompletionDays < 5) && (
            <div className="bg-green-900/20 p-4 rounded-xl border border-green-700/50">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-green-900/30 rounded-lg mt-1">
                  <CheckSquare className="h-5 w-5 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">No Significant Bottlenecks Detected</h3>
                  <p className="text-green-700 dark:text-green-400 mb-2">
                    Your workflow appears to be running smoothly with no major bottlenecks.
                  </p>
                  <div className="space-y-2">
                    <p className="text-green-700 dark:text-green-400">Recommendations:</p>
                    <ul className="list-disc list-inside text-green-700 dark:text-green-400 text-sm">
                      <li>Continue monitoring workflow efficiency</li>
                      <li>Regularly review and optimize processes</li>
                      <li>Share best practices across teams</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Bottlenecks;