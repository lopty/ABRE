import React, { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { generateRoleBasedReport } from '../utils/pdfGenerator';
import { apiCall } from '../hooks/useApi';
import { 
  Zap, 
  Filter, 
  Search, 
  ChevronDown, 
  ChevronUp, 
  Download, 
  Users, 
  Star, 
  Award, 
  CheckSquare, 
  Calendar, 
  ArrowUpDown, 
  BarChart3, 
  Target
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis } from 'recharts';

const SilentPerformers: React.FC = () => {
  const { user, token } = useAuth();
  const [startDate, setStartDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 90); // Look at 3 months of data
    return date.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  
  const { data: tasks } = useApi('/api/tasks');
  const { data: users } = useApi('/api/users');
  const { data: branches } = useApi('/api/branches');
  const { data: departments } = useApi('/api/departments');

  // Generate silent performer data
  const generateSilentPerformerData = () => {
    if (!tasks || !users) return { 
      silentPerformers: [], 
      performanceMetrics: [], 
      qualityDistribution: [],
      consistencyDistribution: [],
      valueDistribution: []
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
    
    // Get relevant users based on filters
    let relevantUsers = users;
    
    if (selectedBranch !== 'all') {
      relevantUsers = relevantUsers.filter((u: any) => u.branchId === selectedBranch);
    }
    
    if (selectedDepartment !== 'all') {
      relevantUsers = relevantUsers.filter((u: any) => u.departmentId === selectedDepartment);
    }
    
    if (searchTerm) {
      relevantUsers = relevantUsers.filter((u: any) => 
        u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        u.email.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    
    // Calculate performance metrics for each user
    const userMetrics: { [key: string]: { 
      tasks: number,
      completed: number,
      highValue: number,
      onTime: number,
      highRated: number,
      avgRating: number,
      totalRating: number,
      ratedTasks: number,
      salesRevenue: number,
      highPriority: number,
      tasksByMonth: { [key: string]: number }
    } } = {};
    
    // Initialize metrics for all users
    relevantUsers.forEach((user: any) => {
      userMetrics[user.id] = {
        tasks: 0,
        completed: 0,
        highValue: 0,
        onTime: 0,
        highRated: 0,
        avgRating: 0,
        totalRating: 0,
        ratedTasks: 0,
        salesRevenue: 0,
        highPriority: 0,
        tasksByMonth: {}
      };
    });
    
    // Calculate metrics from tasks
    filteredTasks.forEach((task: any) => {
      const userId = task.assigneeId;
      
      if (userMetrics[userId]) {
        userMetrics[userId].tasks++;
        
        if (task.status === 'Completed') {
          userMetrics[userId].completed++;
          
          // Check if completed on time
          if (task.completedAt) {
            const completedDate = new Date(task.completedAt);
            const dueDate = new Date(task.dueDate);
            
            if (completedDate <= dueDate) {
              userMetrics[userId].onTime++;
            }
          }
          
          // Check if high rated
          if (task.rating >= 4) {
            userMetrics[userId].highRated++;
          }
          
          // Update average rating
          if (task.rating > 0) {
            userMetrics[userId].totalRating += task.rating;
            userMetrics[userId].ratedTasks++;
          }
          
          // Check if high value (sales task with significant amount)
          if (task.type === 'Sales' && parseFloat(task.salesApproved || '0') > 5000) {
            userMetrics[userId].highValue++;
            userMetrics[userId].salesRevenue += parseFloat(task.salesApproved || '0');
          }
        }
        
        // Track high priority tasks
        if (task.priority === 'High') {
          userMetrics[userId].highPriority++;
        }
        
        // Track tasks by month for consistency analysis
        const taskMonth = new Date(task.createdAt).toISOString().substring(0, 7); // YYYY-MM format
        userMetrics[userId].tasksByMonth[taskMonth] = (userMetrics[userId].tasksByMonth[taskMonth] || 0) + 1;
      }
    });
    
    // Calculate final metrics and identify silent performers
    const performanceData = Object.entries(userMetrics).map(([userId, metrics]) => {
      const userData = relevantUsers.find(u => u.id === userId);
      
      if (!userData || metrics.tasks === 0) return null;
      
      // Calculate average rating
      const avgRating = metrics.ratedTasks > 0 ? metrics.totalRating / metrics.ratedTasks : 0;
      
      // Calculate completion rate
      const completionRate = metrics.tasks > 0 ? (metrics.completed / metrics.tasks) * 100 : 0;
      
      // Calculate on-time rate
      const onTimeRate = metrics.completed > 0 ? (metrics.onTime / metrics.completed) * 100 : 0;
      
      // Calculate quality score (based on ratings)
      const qualityScore = avgRating * 20; // Convert 0-5 to 0-100
      
      // Calculate consistency score
      // Look at standard deviation of tasks per month
      const monthlyTaskCounts = Object.values(metrics.tasksByMonth);
      const avgMonthlyTasks = monthlyTaskCounts.length > 0 
        ? monthlyTaskCounts.reduce((sum: number, count: number) => sum + count, 0) / monthlyTaskCounts.length 
        : 0;
      
      const variance = monthlyTaskCounts.length > 0
        ? monthlyTaskCounts.reduce((sum: number, count: number) => sum + Math.pow(count - avgMonthlyTasks, 2), 0) / monthlyTaskCounts.length
        : 0;
      
      const stdDev = Math.sqrt(variance);
      const consistencyScore = avgMonthlyTasks > 0 
        ? Math.max(0, 100 - (stdDev / avgMonthlyTasks) * 100) 
        : 0;
      
      // Calculate value score (based on high-value tasks and sales revenue)
      const valueScore = Math.min(100, (metrics.highValue * 20) + (metrics.salesRevenue / 1000));
      
      // Calculate silent performer score
      // High quality + high consistency + high value + not highest volume
      const volumeScore = Math.min(100, metrics.tasks * 5);
      const silentScore = (qualityScore * 0.4) + (consistencyScore * 0.3) + (valueScore * 0.3) - (volumeScore > 80 ? 20 : 0);
      
      return {
        userId,
        userName: userData.name,
        role: userData.role,
        branchId: userData.branchId,
        departmentId: userData.departmentId,
        tasks: metrics.tasks,
        completed: metrics.completed,
        completionRate,
        onTimeRate,
        highRated: metrics.highRated,
        avgRating,
        highValue: metrics.highValue,
        salesRevenue: metrics.salesRevenue,
        highPriority: metrics.highPriority,
        qualityScore,
        consistencyScore,
        valueScore,
        silentScore: Math.round(silentScore),
        isSilentPerformer: silentScore > 70 && metrics.tasks >= 5
      };
    }).filter(Boolean).sort((a: any, b: any) => b.silentScore - a.silentScore);
    
    // Identify silent performers
    const silentPerformers = performanceData.filter((user: any) => user.isSilentPerformer);
    
    // Generate distribution data for charts
    const qualityDistribution = [
      { name: 'Excellent (90-100)', value: performanceData.filter((u: any) => u.qualityScore >= 90).length },
      { name: 'Good (70-89)', value: performanceData.filter((u: any) => u.qualityScore >= 70 && u.qualityScore < 90).length },
      { name: 'Average (50-69)', value: performanceData.filter((u: any) => u.qualityScore >= 50 && u.qualityScore < 70).length },
      { name: 'Below Average (0-49)', value: performanceData.filter((u: any) => u.qualityScore < 50).length }
    ];
    
    const consistencyDistribution = [
      { name: 'Excellent (90-100)', value: performanceData.filter((u: any) => u.consistencyScore >= 90).length },
      { name: 'Good (70-89)', value: performanceData.filter((u: any) => u.consistencyScore >= 70 && u.consistencyScore < 90).length },
      { name: 'Average (50-69)', value: performanceData.filter((u: any) => u.consistencyScore >= 50 && u.consistencyScore < 70).length },
      { name: 'Below Average (0-49)', value: performanceData.filter((u: any) => u.consistencyScore < 50).length }
    ];
    
    const valueDistribution = [
      { name: 'Excellent (90-100)', value: performanceData.filter((u: any) => u.valueScore >= 90).length },
      { name: 'Good (70-89)', value: performanceData.filter((u: any) => u.valueScore >= 70 && u.valueScore < 90).length },
      { name: 'Average (50-69)', value: performanceData.filter((u: any) => u.valueScore >= 50 && u.valueScore < 70).length },
      { name: 'Below Average (0-49)', value: performanceData.filter((u: any) => u.valueScore < 50).length }
    ];
    
    return {
      silentPerformers,
      performanceMetrics: performanceData,
      qualityDistribution,
      consistencyDistribution,
      valueDistribution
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

  const performerData = generateSilentPerformerData();

  const exportSilentPerformersPDF = async () => {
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

      // Prepare role-based data for PDF generation
      const roleBasedData = {
        roleName: 'Silent Performers',
        description: 'Team members who consistently deliver high value with minimal supervision',
        period: { startDate, endDate },
        metrics: {
          totalAnalyzed: performerData.performanceMetrics.length,
          totalIdentified: performerData.silentPerformers.length,
          identificationRate: performerData.performanceMetrics.length > 0 ? 
            Math.round((performerData.silentPerformers.length / performerData.performanceMetrics.length) * 100) : 0,
          averageQuality: performerData.silentPerformers.length > 0 ? 
            Math.round(performerData.silentPerformers.reduce((sum, p) => sum + p.qualityScore, 0) / performerData.silentPerformers.length) : 0
        },
        members: performerData.silentPerformers.map(performer => ({
          name: performer.userName,
          role: performer.role || 'N/A',
          tasksCompleted: performer.tasks,
          completionRate: performer.completionRate,
          averageRating: performer.avgRating,
          specialMetrics: {
            silentScore: performer.silentScore,
            qualityScore: performer.qualityScore,
            consistencyScore: performer.consistencyScore,
            highValueTasks: performer.highValue
          }
        })),
        teamPerformance: performerData.performanceMetrics.slice(0, 10).map(performer => ({
          name: performer.userName,
          role: performer.role || 'N/A',
          tasksCompleted: performer.tasks,
          completionRate: performer.completionRate,
          averageRating: performer.avgRating
        }))
      };

      // Generate professional PDF with complete branding
      const doc = await generateRoleBasedReport(roleBasedData, organizationBranding);
      
      // Save the PDF
      doc.save(`${organizationBranding.name.toLowerCase().replace(/\s+/g, '-')}-silent-performers-report-${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error('Error generating silent performers PDF:', error);
      alert('Failed to generate PDF report. Please try again.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
        <div>
          <h1 className="text-3xl font-bold text-white">Silent Performer Detector</h1>
          <p className="text-gray-400 mt-2">Identify team members who consistently deliver high value</p>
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
            onClick={exportSilentPerformersPDF}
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
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <div className="flex space-x-2">
                <div className="flex-1">
                  <label className="monday-form-label">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="monday-input"
                  />
                </div>
                <div className="flex-1">
                  <label className="monday-form-label">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="monday-input"
                  />
                </div>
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
          
          <div className="mt-4">
            <label className="monday-form-label">Search Users</label>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
              <input
                type="text"
                placeholder="Search by name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
            </div>
          </div>
        </div>
      )}

      {/* Silent Performers Overview */}
      <div className="meta-card p-6">
        <h2 className="text-xl font-bold text-white mb-6">Silent Performers Overview</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-blue-900/20 p-4 rounded-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-blue-300">Silent Performers</h3>
              <div className="p-2 bg-blue-900/30 rounded-lg">
                <Zap className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
            <p className="text-3xl font-bold text-blue-700 dark:text-blue-300 mb-2">
              {performerData.silentPerformers.length}
            </p>
            <p className="text-sm text-blue-600 dark:text-blue-400">
              {performerData.performanceMetrics.length > 0 
                ? `${Math.round((performerData.silentPerformers.length / performerData.performanceMetrics.length) * 100)}% of team members`
                : 'No team members analyzed'}
            </p>
          </div>
          
          <div className="bg-purple-900/20 p-4 rounded-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-purple-800 dark:text-purple-300">Average Quality</h3>
              <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                <Star className="h-5 w-5 text-purple-400" />
              </div>
            </div>
            <p className="text-3xl font-bold text-purple-700 dark:text-purple-300 mb-2">
              {performerData.silentPerformers.length > 0 
                ? Math.round(performerData.silentPerformers.reduce((sum, u) => sum + u.qualityScore, 0) / performerData.silentPerformers.length)
                : 0}%
            </p>
            <p className="text-sm text-purple-400">
              Average quality score of silent performers
            </p>
          </div>
          
          <div className="bg-green-900/20 p-4 rounded-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-green-300">High-Value Tasks</h3>
              <div className="p-2 bg-green-900/30 rounded-lg">
                <Target className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
            </div>
            <p className="text-3xl font-bold text-green-700 dark:text-green-300 mb-2">
              {performerData.silentPerformers.reduce((sum, u) => sum + u.highValue, 0)}
            </p>
            <p className="text-sm text-green-600 dark:text-green-400">
              High-value tasks completed by silent performers
            </p>
          </div>
        </div>
        
        <div className="mt-6">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart outerRadius={150} data={performerData.silentPerformers.slice(0, 5).map(user => ({
                subject: user.userName,
                quality: user.qualityScore,
                consistency: user.consistencyScore,
                value: user.valueScore,
                completion: user.completionRate,
                onTime: user.onTimeRate
              }))}>
                <PolarGrid />
                <PolarAngleAxis dataKey="subject" />
                <PolarRadiusAxis angle={30} domain={[0, 100]} />
                <Radar name="Quality" dataKey="quality" stroke="#8884d8" fill="#8884d8" fillOpacity={0.6} />
                <Radar name="Consistency" dataKey="consistency" stroke="#82ca9d" fill="#82ca9d" fillOpacity={0.6} />
                <Radar name="Value" dataKey="value" stroke="#ffc658" fill="#ffc658" fillOpacity={0.6} />
                <Legend />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Silent Performers Table */}
      <div className="meta-card p-6">
        <h2 className="text-xl font-bold text-white mb-6">Silent Performer Details</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-700/50">
              <tr>
                <th className="teams-table-header">User</th>
                <th className="teams-table-header">Silent Score</th>
                <th className="teams-table-header">Quality</th>
                <th className="teams-table-header">Consistency</th>
                <th className="teams-table-header">Value</th>
                <th className="teams-table-header">Tasks</th>
                <th className="teams-table-header">Completion Rate</th>
                <th className="teams-table-header">Avg. Rating</th>
                <th className="teams-table-header">High-Value Tasks</th>
              </tr>
            </thead>
            <tbody className="monday-modal-content">
              {performerData.performanceMetrics.map((user: any) => (
                <tr key={user.userId} className={`hover:bg-gray-700/50 ${
                  user.isSilentPerformer ? 'bg-blue-900/10' : ''
                }`}>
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
                      {user.isSilentPerformer && (
                        <div className="p-1 bg-blue-900/30 rounded-full">
                          <Zap className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="teams-monday-table-cell">
                    <div className="flex items-center space-x-2">
                      <div className="w-16 bg-gray-700 dark:bg-gray-700 rounded-full h-2">
                        <div 
                          className={`h-2 rounded-full ${
                            user.silentScore >= 70 ? 'bg-blue-500' :
                            user.silentScore >= 50 ? 'bg-green-500' :
                            user.silentScore >= 30 ? 'bg-yellow-500' : 'bg-gray-500'
                          }`}
                          style={{ width: `${user.silentScore}%` }}
                        ></div>
                      </div>
                      <span className="text-sm font-medium text-white">{user.silentScore}</span>
                    </div>
                  </td>
                  <td className="teams-monday-table-cell">
                    <span className="text-sm text-white">{Math.round(user.qualityScore)}%</span>
                  </td>
                  <td className="teams-monday-table-cell">
                    <span className="text-sm text-white">{Math.round(user.consistencyScore)}%</span>
                  </td>
                  <td className="teams-monday-table-cell">
                    <span className="text-sm text-white">{Math.round(user.valueScore)}%</span>
                  </td>
                  <td className="teams-monday-table-cell">
                    <span className="text-sm text-white">{user.tasks}</span>
                  </td>
                  <td className="teams-monday-table-cell">
                    <span className="text-sm text-white">{Math.round(user.completionRate)}%</span>
                  </td>
                  <td className="teams-monday-table-cell">
                    <div className="flex items-center space-x-1">
                      <Star className="h-4 w-4 text-yellow-400" />
                      <span className="text-sm text-white">{user.avgRating.toFixed(1)}</span>
                    </div>
                  </td>
                  <td className="teams-monday-table-cell">
                    <span className="text-sm text-white">{user.highValue}</span>
                  </td>
                </tr>
              ))}
              {performerData.performanceMetrics.length === 0 && (
                <tr>
                  <td colSpan={9} className="teams-monday-table-cell text-center py-8">
                    <Users className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                    <p className="text-gray-500 dark:text-gray-400">No performance data available</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Performance Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quality Distribution */}
        <div className="meta-card p-6">
          <h2 className="text-lg font-bold text-white mb-4">Quality Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={performerData.qualityDistribution}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                >
                  {performerData.qualityDistribution.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={
                        index === 0 ? '#10B981' :
                        index === 1 ? '#3B82F6' :
                        index === 2 ? '#F59E0B' :
                        '#EF4444'
                      } 
                    />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => [value, 'Users']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Consistency Distribution */}
        <div className="meta-card p-6">
          <h2 className="text-lg font-bold text-white mb-4">Consistency Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={performerData.consistencyDistribution}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                >
                  {performerData.consistencyDistribution.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={
                        index === 0 ? '#10B981' :
                        index === 1 ? '#3B82F6' :
                        index === 2 ? '#F59E0B' :
                        '#EF4444'
                      } 
                    />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => [value, 'Users']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Value Distribution */}
        <div className="meta-card p-6">
          <h2 className="text-lg font-bold text-white mb-4">Value Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={performerData.valueDistribution}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                >
                  {performerData.valueDistribution.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={
                        index === 0 ? '#10B981' :
                        index === 1 ? '#3B82F6' :
                        index === 2 ? '#F59E0B' :
                        '#EF4444'
                      } 
                    />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => [value, 'Users']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Silent Performer Insights */}
      <div className="meta-card p-6">
        <h2 className="text-xl font-bold text-white mb-6">Silent Performer Insights</h2>
        
        <div className="space-y-4">
          {performerData.silentPerformers.length > 0 ? (
            <>
              <div className="bg-blue-900/20 p-4 rounded-xl border border-blue-700/50">
                <div className="flex items-start space-x-3">
                  <div className="p-2 bg-blue-900/30 rounded-lg mt-1">
                    <Zap className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-white">Silent Performer Summary</h3>
                    <p className="text-blue-700 dark:text-blue-400 mb-2">
                      {performerData.silentPerformers.length} team members have been identified as silent performers.
                    </p>
                    <p className="text-blue-700 dark:text-blue-400">
                      These individuals consistently deliver high-quality work but may not be receiving appropriate recognition.
                      They have completed {performerData.silentPerformers.reduce((sum, u) => sum + u.highValue, 0)} high-value tasks
                      with an average quality score of {Math.round(performerData.silentPerformers.reduce((sum, u) => sum + u.qualityScore, 0) / performerData.silentPerformers.length)}%.
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="bg-purple-900/20 p-4 rounded-xl border border-purple-200 dark:border-purple-700/50">
                <div className="flex items-start space-x-3">
                  <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg mt-1">
                    <Award className="h-5 w-5 text-purple-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-white">Recognition Opportunities</h3>
                    <p className="text-purple-700 dark:text-purple-400 mb-2">
                      Consider recognizing these team members for their consistent high-quality contributions.
                    </p>
                    <div className="space-y-2">
                      <p className="text-purple-700 dark:text-purple-400">Recommendations:</p>
                      <ul className="list-disc list-inside text-purple-700 dark:text-purple-400 text-sm">
                        <li>Acknowledge their consistent high-quality work in team meetings</li>
                        <li>Consider them for promotions or special projects</li>
                        <li>Provide opportunities for them to mentor other team members</li>
                        <li>Ensure their compensation reflects their valuable contributions</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="bg-green-900/20 p-4 rounded-xl border border-green-700/50">
                <div className="flex items-start space-x-3">
                  <div className="p-2 bg-green-900/30 rounded-lg mt-1">
                    <Target className="h-5 w-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-white">Top Silent Performers</h3>
                    <div className="mt-3 space-y-3">
                      {performerData.silentPerformers.slice(0, 3).map((performer: any) => (
                        <div key={performer.userId} className="flex items-center justify-between bg-gray-800 p-3 rounded-lg shadow-sm">
                          <div className="flex items-center space-x-3">
                            <div className="h-10 w-10 rounded-full overflow-hidden bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-md">
                              <span className="text-white font-semibold text-sm">
                                {performer.userName.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <div>
                              <p className="font-medium text-white">{performer.userName}</p>
                              <p className="text-sm text-gray-500 dark:text-gray-400">{performer.role}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-blue-600 dark:text-blue-400">Score: {performer.silentScore}</p>
                            <p className="text-sm text-gray-400">
                              {performer.highValue} high-value tasks
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-gray-700/50 p-4 rounded-xl">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-gray-600 rounded-lg mt-1">
                  <Users className="h-5 w-5 text-gray-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white">No Silent Performers Detected</h3>
                  <p className="text-gray-400">
                    No silent performers were identified in the selected date range and filters. Try expanding your date range or adjusting filters.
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

export default SilentPerformers;