import React, { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { 
  Layers, 
  Filter, 
  Search, 
  ChevronDown, 
  ChevronUp, 
  Download, 
  BarChart3, 
  CheckSquare, 
  AlertTriangle, 
  Clock, 
  Calendar, 
  Users, 
  Repeat, 
  ArrowUpDown, 
  Plus, 
  X
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts';
import PremiumIcon from '../components/PremiumIcon';

const TaskPatterns: React.FC = () => {
  const { user } = useAuth();
  const [startDate, setStartDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 90); // Look at 3 months of data
    return date.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [selectedUser, setSelectedUser] = useState('all');
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [selectedPattern, setSelectedPattern] = useState<any>(null);
  
  const { data: tasks } = useApi('/api/tasks');
  const { data: users } = useApi('/api/users');
  const { data: branches } = useApi('/api/branches');
  const { data: departments } = useApi('/api/departments');

  // Generate task pattern data
  const generateTaskPatternData = () => {
    if (!tasks) return { 
      recurringPatterns: [], 
      taskTemplates: [], 
      frequencyByTitle: [],
      frequencyByDescription: [],
      userPatterns: []
    };
    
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
    
    if (selectedUser !== 'all') {
      filteredTasks = filteredTasks.filter((task: any) => task.assigneeId === selectedUser);
    }
    
    // Identify recurring task patterns by title
    const titleFrequency: { [key: string]: number } = {};
    filteredTasks.forEach((task: any) => {
      const title = task.title.trim();
      titleFrequency[title] = (titleFrequency[title] || 0) + 1;
    });
    
    // Identify recurring task patterns by description similarity
    // This is a simplified approach - in a real system, we would use NLP for better similarity detection
    const descriptionPatterns: { [key: string]: { count: number, tasks: any[] } } = {};
    filteredTasks.forEach((task: any) => {
      // Use first 50 chars of description as a simple pattern key
      const descKey = task.description.trim().substring(0, 50).toLowerCase();
      if (!descriptionPatterns[descKey]) {
        descriptionPatterns[descKey] = { count: 0, tasks: [] };
      }
      descriptionPatterns[descKey].count++;
      descriptionPatterns[descKey].tasks.push(task);
    });
    
    // Identify user-specific patterns
    const userPatterns: { [key: string]: { 
      recurring: number, 
      total: number, 
      mostFrequent: string, 
      mostFrequentCount: number 
    } } = {};
    
    filteredTasks.forEach((task: any) => {
      const userId = task.assigneeId;
      if (!userPatterns[userId]) {
        userPatterns[userId] = { 
          recurring: 0, 
          total: 0, 
          mostFrequent: '', 
          mostFrequentCount: 0 
        };
      }
      
      userPatterns[userId].total++;
      
      // Check if this task title is recurring for this user
      const userTasks = filteredTasks.filter(t => t.assigneeId === userId);
      const titleCount = userTasks.filter(t => t.title === task.title).length;
      
      if (titleCount > 1) {
        userPatterns[userId].recurring++;
      }
      
      // Update most frequent task
      if (titleCount > userPatterns[userId].mostFrequentCount) {
        userPatterns[userId].mostFrequent = task.title;
        userPatterns[userId].mostFrequentCount = titleCount;
      }
    });
    
    // Format data for charts and tables
    const recurringPatterns = Object.entries(titleFrequency)
      .filter(([_, count]) => count > 1) // Only include tasks that appear more than once
      .map(([title, count]) => ({
        title,
        count,
        tasks: filteredTasks.filter(t => t.title === title)
      }))
      .sort((a, b) => b.count - a.count);
    
    const taskTemplates = Object.entries(descriptionPatterns)
      .filter(([_, data]) => data.count > 1) // Only include patterns that appear more than once
      .map(([key, data]) => ({
        key,
        count: data.count,
        description: data.tasks[0].description,
        title: data.tasks[0].title,
        type: data.tasks[0].type,
        priority: data.tasks[0].priority,
        tasks: data.tasks
      }))
      .sort((a, b) => b.count - a.count);
    
    const frequencyByTitle = Object.entries(titleFrequency)
      .map(([title, count]) => ({
        title: title.length > 20 ? title.substring(0, 20) + '...' : title,
        count
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10); // Top 10 most frequent titles
    
    const userPatternsData = Object.entries(userPatterns)
      .map(([userId, data]) => ({
        userId,
        userName: getUserName(userId),
        recurring: data.recurring,
        total: data.total,
        recurringPercentage: data.total > 0 ? Math.round((data.recurring / data.total) * 100) : 0,
        mostFrequent: data.mostFrequent,
        mostFrequentCount: data.mostFrequentCount
      }))
      .sort((a, b) => b.recurringPercentage - a.recurringPercentage);
    
    return {
      recurringPatterns,
      taskTemplates,
      frequencyByTitle,
      frequencyByDescription: taskTemplates.map(t => ({ 
        description: t.description.substring(0, 20) + '...', 
        count: t.count 
      })).slice(0, 10),
      userPatterns: userPatternsData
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

  const patternData = generateTaskPatternData();

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
        <div>
          <h1 className="text-3xl font-bold text-white">Task Repeatability Monitor</h1>
          <p className="text-gray-400 mt-2">Identify recurring tasks and create templates for automation</p>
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
              // Export pattern data
              const element = document.createElement('a');
              const data = JSON.stringify(patternData);
              const file = new Blob([data], {type: 'application/json'});
              element.href = URL.createObjectURL(file);
              element.download = `task-patterns-${new Date().toISOString().split('T')[0]}.json`;
              document.body.appendChild(element);
              element.click();
              document.body.removeChild(element);
            }}
            className="monday-btn-primary"
          >
            <Download className="h-5 w-5 mr-2" />
            Export Patterns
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

      {/* Task Frequency Overview */}
      <div className="meta-card p-6">
        <h2 className="text-xl font-bold text-white mb-6">Task Frequency Overview</h2>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={patternData.frequencyByTitle}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="title" />
              <YAxis />
              <Tooltip formatter={(value) => [value, 'Occurrences']} />
              <Bar dataKey="count" name="Frequency" fill="#3B82F6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-6 bg-blue-900/20 p-4 rounded-xl">
          <div className="flex items-start space-x-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg">
              <Repeat className="h-5 w-5 text-white" strokeWidth={1.5} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-white">Recurring Task Insights</h3>
              <p className="text-blue-700 dark:text-blue-400 mb-2">
                {patternData.recurringPatterns.length} recurring task patterns identified across {patternData.recurringPatterns.reduce((sum, p) => sum + p.count, 0)} total tasks.
              </p>
              <p className="text-blue-700 dark:text-blue-400">
                The most frequent task "{patternData.frequencyByTitle[0]?.title}" occurs {patternData.frequencyByTitle[0]?.count} times.
                {patternData.frequencyByTitle[0]?.count > 10 ? ' This is a prime candidate for automation.' : ''}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Recurring Task Patterns */}
      <div className="meta-card p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-white">Recurring Task Patterns</h2>
          <span className="text-sm text-gray-500 dark:text-gray-400">
            {patternData.recurringPatterns.length} patterns detected
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-700/50">
              <tr>
                <th className="teams-table-header">Task Title</th>
                <th className="teams-table-header">Frequency</th>
                <th className="teams-table-header">Last Assigned To</th>
                <th className="teams-table-header">Last Created</th>
                <th className="teams-table-header">Avg. Completion Time</th>
                <th className="teams-table-header">Automation Potential</th>
                <th className="teams-table-header">Actions</th>
              </tr>
            </thead>
            <tbody className="monday-modal-content">
              {patternData.recurringPatterns.slice(0, 10).map((pattern) => {
                // Calculate average completion time
                const completedTasks = pattern.tasks.filter((t: any) => t.status === 'Completed' && t.completedAt);
                let avgCompletionTime = 0;
                
                if (completedTasks.length > 0) {
                  const totalTime = completedTasks.reduce((sum: number, task: any) => {
                    const created = new Date(task.createdAt).getTime();
                    const completed = new Date(task.completedAt).getTime();
                    return sum + (completed - created);
                  }, 0);
                  
                  avgCompletionTime = totalTime / completedTasks.length / (1000 * 60 * 60 * 24); // Convert to days
                }
                
                // Calculate automation potential (higher frequency and consistent completion time = higher potential)
                const automationPotential = pattern.count >= 10 ? 'High' :
                                           pattern.count >= 5 ? 'Medium' : 'Low';
                
                // Get most recent task
                const mostRecentTask = pattern.tasks.sort((a: any, b: any) => 
                  new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
                )[0];
                
                return (
                  <tr key={pattern.title} className="hover:bg-gray-700/50">
                    <td className="teams-monday-table-cell">
                      <span className="text-sm font-medium text-white">{pattern.title}</span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className="text-sm text-white">{pattern.count} times</span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <div className="flex items-center space-x-2">
                        <div className="h-6 w-6 rounded-full overflow-hidden bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-sm">
                          <span className="text-white font-semibold text-xs">
                            {getUserName(mostRecentTask.assigneeId).charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <span className="text-sm text-white">{getUserName(mostRecentTask.assigneeId)}</span>
                      </div>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className="text-sm text-white">
                        {new Date(mostRecentTask.createdAt).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className="text-sm text-white">
                        {avgCompletionTime > 0 ? `${Math.round(avgCompletionTime * 10) / 10} days` : 'N/A'}
                      </span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        automationPotential === 'High' ? 'bg-green-900/30 text-green-300 dark:bg-green-900/30 dark:text-green-300' :
                        automationPotential === 'Medium' ? 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900/30 dark:text-yellow-300' :
                        'bg-gray-800 text-gray-300 dark:bg-gray-700/50 dark:text-gray-300'
                      }`}>
                        {automationPotential}
                      </span>
                    </td>
                    <td className="teams-monday-table-cell">
                      <button
                        onClick={() => {
                          setSelectedPattern({
                            title: pattern.title,
                            description: mostRecentTask.description,
                            type: mostRecentTask.type,
                            priority: mostRecentTask.priority
                          });
                          setShowTemplateModal(true);
                        }}
                        className="monday-btn-secondary text-xs py-1 px-2"
                      >
                        Create Template
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Task Pattern Analysis */}
      <div className="meta-card p-6">
        <h2 className="text-xl font-bold text-white mb-6">User Task Pattern Analysis</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-700/50">
              <tr>
                <th className="teams-table-header">User</th>
                <th className="teams-table-header">Total Tasks</th>
                <th className="teams-table-header">Recurring Tasks</th>
                <th className="teams-table-header">Recurring %</th>
                <th className="teams-table-header">Most Frequent Task</th>
                <th className="teams-table-header">Frequency</th>
              </tr>
            </thead>
            <tbody className="monday-modal-content">
              {patternData.userPatterns.slice(0, 10).map((user) => (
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
                    <span className="text-sm text-white">{user.total}</span>
                  </td>
                  <td className="teams-monday-table-cell">
                    <span className="text-sm text-white">{user.recurring}</span>
                  </td>
                  <td className="teams-monday-table-cell">
                    <div className="flex items-center space-x-2">
                      <div className="w-16 bg-gray-700 dark:bg-gray-700 rounded-full h-2">
                        <div 
                          className={`h-2 rounded-full ${
                            user.recurringPercentage >= 75 ? 'bg-green-500' :
                            user.recurringPercentage >= 50 ? 'bg-blue-500' :
                            user.recurringPercentage >= 25 ? 'bg-yellow-500' : 'bg-gray-500'
                          }`}
                          style={{ width: `${user.recurringPercentage}%` }}
                        ></div>
                      </div>
                      <span className="text-sm text-white">{user.recurringPercentage}%</span>
                    </div>
                  </td>
                  <td className="teams-monday-table-cell">
                    <span className="text-sm text-white">
                      {user.mostFrequent.length > 30 
                        ? user.mostFrequent.substring(0, 30) + '...' 
                        : user.mostFrequent || 'N/A'}
                    </span>
                  </td>
                  <td className="teams-monday-table-cell">
                    <span className="text-sm text-white">{user.mostFrequentCount || 0} times</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Automation Recommendations */}
      <div className="meta-card p-6">
        <h2 className="text-xl font-bold text-white mb-6">Automation Recommendations</h2>
        
        <div className="space-y-4">
          {patternData.recurringPatterns.filter(p => p.count >= 10).length > 0 && (
            <div className="bg-green-900/20 p-4 rounded-xl border border-green-700/50">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br from-green-500 to-green-600 shadow-lg">
                  <Repeat className="h-5 w-5 text-white" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">High-Frequency Task Templates</h3>
                  <p className="text-green-700 dark:text-green-400 mb-2">
                    {patternData.recurringPatterns.filter(p => p.count >= 10).length} tasks occur 10+ times and are prime candidates for automation.
                  </p>
                  <div className="space-y-2">
                    <p className="text-green-700 dark:text-green-400">Recommendations:</p>
                    <ul className="list-disc list-inside text-green-700 dark:text-green-400 text-sm">
                      <li>Create task templates for one-click assignment</li>
                      <li>Set up recurring task schedules for predictable work</li>
                      <li>Implement workflow automation for these common tasks</li>
                      <li>Consider creating documentation or knowledge base articles</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {patternData.userPatterns.filter(u => u.recurringPercentage >= 75 && u.total >= 10).length > 0 && (
            <div className="bg-blue-900/20 p-4 rounded-xl border border-blue-700/50">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-blue-900/30 rounded-lg mt-1">
                  <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">User-Specific Automation</h3>
                  <p className="text-blue-700 dark:text-blue-400 mb-2">
                    {patternData.userPatterns.filter(u => u.recurringPercentage >= 75 && u.total >= 10).length} users have highly repetitive task patterns (75%+ recurring tasks).
                  </p>
                  <div className="space-y-2">
                    <p className="text-blue-700 dark:text-blue-400">Recommendations:</p>
                    <ul className="list-disc list-inside text-blue-700 dark:text-blue-400 text-sm">
                      <li>Create personalized task templates for these users</li>
                      <li>Provide training on batch processing similar tasks</li>
                      <li>Consider role adjustments to diversify workload</li>
                      <li>Implement user-specific dashboards for common tasks</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {patternData.taskTemplates.filter(t => t.count >= 5 && t.description.length > 100).length > 0 && (
            <div className="bg-purple-900/20 p-4 rounded-xl border border-purple-200 dark:border-purple-700/50">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br from-purple-500 to-purple-600 shadow-lg">
                  <CheckSquare className="h-5 w-5 text-white" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">Complex Recurring Tasks</h3>
                  <p className="text-purple-700 dark:text-purple-400 mb-2">
                    {patternData.taskTemplates.filter(t => t.count >= 5 && t.description.length > 100).length} complex tasks (with detailed descriptions) recur frequently.
                  </p>
                  <div className="space-y-2">
                    <p className="text-purple-700 dark:text-purple-400">Recommendations:</p>
                    <ul className="list-disc list-inside text-purple-700 dark:text-purple-400 text-sm">
                      <li>Create detailed task templates with step-by-step instructions</li>
                      <li>Develop checklists for consistent execution</li>
                      <li>Consider breaking down into smaller, more manageable subtasks</li>
                      <li>Create knowledge base articles for reference</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
          
          {patternData.recurringPatterns.length === 0 && (
            <div className="bg-gray-700/50 p-4 rounded-xl">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br from-gray-500 to-gray-600 shadow-lg">
                  <Layers className="h-5 w-5 text-white" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">No Recurring Patterns</h3>
                  <p className="text-gray-400">
                    No significant recurring task patterns were detected in the selected date range. Try expanding your date range or adjusting filters.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Template Modal */}
      {showTemplateModal && selectedPattern && (
        <div className="monday-modal">
          <div className="monday-modal-content">
            <div className="monday-modal-header">
              <h2 className="text-xl font-bold text-white">Create Task Template</h2>
              <button
                onClick={() => setShowTemplateModal(false)}
                className="p-2 hover:bg-gray-700 rounded-xl transition-colors duration-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              <div>
                <label className="monday-form-label">
                  Template Name
                </label>
                <input
                  type="text"
                  value={selectedPattern.title}
                  className="monday-input"
                  readOnly
                />
              </div>

              <div>
                <label className="monday-form-label">
                  Description
                </label>
                <textarea
                  value={selectedPattern.description}
                  className="monday-input"
                  rows={3}
                  readOnly
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="monday-form-label">
                    Task Type
                  </label>
                  <input
                    type="text"
                    value={selectedPattern.type}
                    className="monday-input"
                    readOnly
                  />
                </div>
                
                <div>
                  <label className="monday-form-label">
                    Priority
                  </label>
                  <input
                    type="text"
                    value={selectedPattern.priority}
                    className="monday-input"
                    readOnly
                  />
                </div>
              </div>

              <div className="bg-blue-900/20 p-4 rounded-xl">
                <p className="text-sm text-blue-700 dark:text-blue-400">
                  This template will be saved for quick task creation. You can access it from the task creation form.
                </p>
              </div>

              <div className="flex space-x-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(false)}
                  className="monday-btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    // In a real app, this would save the template to the database
                    toast.success('Template created successfully!');
                    setShowTemplateModal(false);
                  }}
                  className="monday-btn-primary flex-1"
                >
                  Save Template
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TaskPatterns;