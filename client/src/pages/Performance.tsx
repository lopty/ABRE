import React, { useState, useMemo } from 'react';
import { useApi, apiCall } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { useSubscription } from '../contexts/SubscriptionContext';
import UpgradePrompt from '../components/UpgradePrompt';
import { Download, Star } from 'lucide-react';
import TimeFilter, { TimeRange } from '../components/TimeFilter';
import { startOfMonth, endOfMonth } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { 
  calculateTaskAnalytics,
  getUserPerformanceInTimeRange 
} from '../utils/taskAnalytics';

const Performance: React.FC = () => {
  const { user, token } = useAuth();
  const { limits, hasFeature, getUpgradeMessage } = useSubscription();
  const [currentTimeRange, setCurrentTimeRange] = useState<TimeRange>({
    startDate: startOfMonth(new Date()),
    endDate: endOfMonth(new Date()),
    label: 'This Month'
  });
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const [restrictedFeature, setRestrictedFeature] = useState('');
  
  const { data: tasks } = useApi('/api/tasks');
  const { data: users } = useApi('/api/users');

  // Calculate standardized user performance analytics
  const userPerformance = useMemo(() => {
    if (!tasks || !user) {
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

    // Use the selected time range for consistent filtering
    return calculateTaskAnalytics({
      tasks: tasks,
      users: users || [],
      userRole: user.role,
      userId: user.id,
      branchId: user.branchId,
      departmentId: user.departmentId,
      timeRange: currentTimeRange
    });
  }, [tasks, users, user, currentTimeRange]);
  
  // Legacy compatibility - extract individual values
  const userTasks = tasks?.filter((task: any) => task.assigneeId === user?.id) || [];
  const completedTasks = userTasks.filter((task: any) => task.status === 'Completed');
  const pendingTasks = userTasks.filter((task: any) => task.status === 'Pending');
  const inProgressTasks = userTasks.filter((task: any) => task.status === 'In Progress');
  
  // Use standardized calculations
  const performanceScore = Math.round(userPerformance.averageRating * 20); // Convert 0-5 to 0-100
  const averageRating = userPerformance.averageRating;
  const salesRevenue = userPerformance.totalRevenue;

  // Generate weekly performance data
  const generateWeeklyData = () => {
    const weeklyData = [];
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dayName = days[date.getDay()];
      
      // Count tasks created on this day
      const dayTasks = userTasks.filter((task: any) => {
        const taskDate = new Date(task.createdAt);
        return taskDate.toDateString() === date.toDateString();
      });
      
      // Count tasks completed on this day using completedAt
      const dayCompleted = userTasks.filter((task: any) => {
        if (task.status !== 'Completed' || !task.completedAt) return false;
        const taskDate = new Date(task.completedAt);
        return taskDate.toDateString() === date.toDateString();
      }).length;
      
      weeklyData.push({
        day: dayName,
        tasks: dayTasks.length,
        completed: dayCompleted,
        performance: dayTasks.length > 0 ? Math.round((dayCompleted / dayTasks.length) * 100) : 0
      });
    }
    
    return weeklyData;
  };

  const exportPersonalReport = async () => {
    try {
      if (!user) {
        alert('User information not available');
        return;
      }

      // Create simple PDF
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF();
      
      // Header
      doc.setFontSize(20);
      doc.text('Team-IT Performance Report', 20, 20);
      
      // User info
      doc.setFontSize(14);
      doc.text(`Employee: ${user.name || 'N/A'}`, 20, 40);
      doc.text(`Role: ${user.role || 'N/A'}`, 20, 55);
      doc.text(`Generated: ${new Date().toLocaleDateString()}`, 20, 70);
      
      // Performance stats
      const completionRate = userTasks.length > 0 ? Math.round((completedTasks.length / userTasks.length) * 100) : 0;
      const averageRating = completedTasks
        .filter((task: any) => task.rating)
        .reduce((sum: number, task: any) => sum + task.rating, 0) / 
        completedTasks.filter((task: any) => task.rating).length || 0;
      
      doc.setFontSize(12);
      doc.text(`Total Tasks: ${userTasks.length}`, 20, 90);
      doc.text(`Completed Tasks: ${completedTasks.length}`, 20, 105);
      doc.text(`Completion Rate: ${completionRate}%`, 20, 120);
      doc.text(`Performance Score: ${performanceScore}%`, 20, 135);
      doc.text(`Average Rating: ${averageRating ? averageRating.toFixed(1) : 'N/A'}`, 20, 150);
      
      // Recent tasks
      doc.setFontSize(14);
      doc.text('Recent Tasks:', 20, 170);
      
      doc.setFontSize(10);
      let yPos = 185;
      userTasks.slice(0, 10).forEach((task: any, index: number) => {
        if (yPos > 250) {
          doc.addPage();
          yPos = 20;
        }
        
        doc.text(`${index + 1}. ${task.title}`, 20, yPos);
        doc.text(`   Status: ${task.status} | Priority: ${task.priority}`, 20, yPos + 10);
        doc.text(`   Due: ${task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date'}`, 20, yPos + 20);
        yPos += 35;
      });
      
      // Save the PDF
      doc.save(`team-it-performance-${user.name?.replace(/\s+/g, '-')}-${new Date().toISOString().split('T')[0]}.pdf`);
      
      alert('Performance report exported successfully!');
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Failed to generate performance report. Please try again.');
    }
  };

  const weeklyData = generateWeeklyData();

  return (
    <div className="min-h-screen p-4">
      <div className="max-w-[1600px] mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0 mb-8">
        <div>
          <h1 className="text-lg font-semibold text-white">My Performance</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Track your personal performance and achievements</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
          <TimeFilter 
            onTimeRangeChange={setCurrentTimeRange}
            currentRange={currentTimeRange}
          />
          <button
            onClick={exportPersonalReport}
            className="px-4 py-2 border border-gray-700 rounded-lg text-sm font-medium text-gray-300 hover:bg-gray-700 transition-colors"
            style={{ backgroundColor: 'var(--card-bg-color)' }}
            data-testid="button-export-report"
          >
            Export My Report
          </button>
        </div>
      </div>

      {/* Performance Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="border border-gray-700 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs text-gray-300 font-medium bg-gray-700 px-2 py-1 rounded">
              {performanceScore >= 80 ? 'Needs Work' : performanceScore >= 60 ? 'Growing' : 'Improve'}
            </span>
          </div>
          <div>
            <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">PERFORMANCE SCORE</h3>
            <div className="flex items-baseline space-x-2">
              <span className="text-lg font-semibold text-white">{performanceScore}%</span>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {performanceScore >= 80 ? '-5%' : performanceScore >= 60 ? '+8%' : '+25%'}
              </span>
            </div>
          </div>
        </div>

        <div className="border border-gray-700 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs text-gray-300 font-medium bg-gray-700 px-2 py-1 rounded">
              +8%
            </span>
          </div>
          <div>
            <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">COMPLETED TASKS</h3>
            <div className="flex items-baseline space-x-2">
              <span className="text-lg font-semibold text-white">{userPerformance.completed}</span>
            </div>
          </div>
        </div>

        <div className="border border-gray-700 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs text-gray-300 font-medium bg-gray-700 px-2 py-1 rounded">
              / 5.0
            </span>
          </div>
          <div>
            <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">AVERAGE RATING</h3>
            <div className="flex items-baseline space-x-2">
              <span className="text-lg font-semibold text-white">{averageRating.toFixed(1)}</span>
            </div>
          </div>
        </div>

        <div className="border border-gray-700 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs text-gray-300 font-medium bg-gray-700 px-2 py-1 rounded">
              +25%
            </span>
          </div>
          <div>
            <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">SALES REVENUE</h3>
            <div className="flex items-baseline space-x-2">
              <span className="text-lg font-semibold text-white">${salesRevenue.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Performance Progress */}
      <div className="mb-8">
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-white mb-1">Performance Progress</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">Track your goals with motivational insights</p>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="border border-gray-700 rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-medium text-white">My Tasks</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">{completedTasks.length} of {userTasks.length} completed</p>
              </div>
              <span className="text-lg font-semibold text-white">
                {userTasks.length > 0 ? Math.round((completedTasks.length / userTasks.length) * 100) : 0}%
              </span>
            </div>
            <div className="space-y-2">
              <div className="bg-gray-700 dark:bg-gray-700 rounded-full h-2">
                <div 
                  className="bg-gray-600 dark:bg-gray-400 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${userTasks.length > 0 ? (completedTasks.length / userTasks.length) * 100 : 0}%` }}
                ></div>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Halfway there, keep pushing!</p>
            </div>
          </div>

          <div className="border border-gray-700 rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-medium text-white">Performance Score</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">{performanceScore}% overall rating</p>
              </div>
              <span className="text-lg font-semibold text-white">{performanceScore}%</span>
            </div>
            <div className="space-y-2">
              <div className="bg-gray-700 dark:bg-gray-700 rounded-full h-2">
                <div 
                  className="bg-gray-600 dark:bg-gray-400 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${performanceScore}%` }}
                ></div>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Room to grow!</p>
            </div>
          </div>

          <div className="border border-gray-700 rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-medium text-white">Quality Rating</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">{averageRating.toFixed(1)} out of 5.0 stars</p>
              </div>
              <span className="text-lg font-semibold text-white">{Math.round(averageRating * 20)}%</span>
            </div>
            <div className="space-y-2">
              <div className="bg-gray-700 dark:bg-gray-700 rounded-full h-2">
                <div 
                  className="bg-gray-600 dark:bg-gray-400 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${Math.round(averageRating * 20)}%` }}
                ></div>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Unlocking potential!</p>
            </div>
          </div>

          <div className="border border-gray-700 rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-medium text-white">Sales Revenue</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">${salesRevenue.toLocaleString()} earned</p>
              </div>
              <span className="text-lg font-semibold text-white">
                {Math.min(Math.round((salesRevenue / Math.max(salesRevenue + 1000, 2000)) * 100), 100)}%
              </span>
            </div>
            <div className="space-y-2">
              <div className="bg-gray-700 dark:bg-gray-700 rounded-full h-2">
                <div 
                  className="bg-gray-600 dark:bg-gray-400 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${Math.min((salesRevenue / Math.max(salesRevenue + 1000, 2000)) * 100, 100)}%` }}
                ></div>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Growing steadily!</p>
            </div>
          </div>
        </div>
      </div>

      {/* Performance Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Weekly Performance Trend */}
        <div className="border border-gray-700 rounded-lg p-6">
          <div className="mb-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">Performance Trend</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Daily completion rates</p>
              </div>
              <div className="px-3 py-1 rounded text-xs font-medium bg-gray-700 text-gray-300 border border-gray-600">
                Last 7 Days
              </div>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weeklyData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis 
                  dataKey="day" 
                  tick={{ fontSize: 12, fill: '#6b7280' }}
                  axisLine={{ stroke: '#d1d5db' }}
                  tickLine={false}
                />
                <YAxis 
                  tick={{ fontSize: 12, fill: '#6b7280' }}
                  axisLine={{ stroke: '#d1d5db' }}
                  tickLine={false}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: 'white',
                    border: '1px solid #d1d5db',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
                  }}
                />
                <Line 
                  type="monotone" 
                  dataKey="performance" 
                  stroke="#6b7280"
                  strokeWidth={2}
                  dot={{ fill: '#6b7280', strokeWidth: 2, r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Task Completion Trend */}
        <div className="border border-gray-700 rounded-lg p-6">
          <div className="mb-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">Task Completion</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Completed vs Total tasks</p>
              </div>
              <div className="px-3 py-1 rounded text-xs font-medium bg-gray-700 text-gray-300 border border-gray-600">
                Weekly View
              </div>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis 
                  dataKey="day" 
                  tick={{ fontSize: 12, fill: '#6b7280' }}
                  axisLine={{ stroke: '#d1d5db' }}
                  tickLine={false}
                />
                <YAxis 
                  tick={{ fontSize: 12, fill: '#6b7280' }}
                  axisLine={{ stroke: '#d1d5db' }}
                  tickLine={false}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: 'white',
                    border: '1px solid #d1d5db',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
                  }}
                />
                <Bar 
                  dataKey="completed" 
                  fill="#9ca3af" 
                  radius={[4, 4, 0, 0]} 
                  name="Completed"
                />
                <Bar 
                  dataKey="tasks" 
                  fill="#d1d5db" 
                  radius={[4, 4, 0, 0]} 
                  name="Total"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Tasks */}
      <div className="border border-gray-700 rounded-lg p-6">
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-white">Recent Tasks</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Your latest work activities</p>
            </div>
            <div className="px-3 py-1 rounded text-xs font-medium bg-gray-700 text-gray-300 border border-gray-600">
              {userTasks.length} Total Tasks
            </div>
          </div>
        </div>
        
        {/* Task Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {userTasks.slice(0, 9).map((task: any) => (
            <div key={task.id} className="bg-gray-700 rounded-lg p-4 border border-gray-600">
              {/* Task Header */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <h4 className="font-medium text-white text-sm mb-1">{task.title}</h4>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">{task.description}</p>
                </div>
                <div className="w-2 h-2 rounded-full flex-shrink-0 ml-2 bg-gray-400 dark:bg-gray-500"></div>
              </div>
              
              {/* Task Badges */}
              <div className="flex flex-wrap gap-2 mb-3">
                <span className="inline-flex px-2 py-1 text-xs font-medium rounded bg-gray-600 text-gray-300">
                  {task.type}
                </span>
                <span className="inline-flex px-2 py-1 text-xs font-medium rounded bg-gray-600 text-gray-300">
                  {task.status}
                </span>
              </div>
              
              {/* Task Footer */}
              <div className="flex items-center justify-between pt-2 border-t border-gray-600">
                <div className="flex items-center space-x-1">
                  {task.rating > 0 ? (
                    <span className="text-xs text-gray-500 dark:text-gray-400">Rating: {task.rating}/5</span>
                  ) : (
                    <span className="text-xs text-gray-500 dark:text-gray-400">No rating</span>
                  )}
                </div>
                <div className="flex items-center text-xs text-gray-500 dark:text-gray-400">
                  {new Date(task.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </div>
              </div>
            </div>
          ))}
        </div>
        
        {userTasks.length > 9 && (
          <div className="flex justify-center mt-6">
            <button className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded font-medium transition-colors">
              View All {userTasks.length} Tasks
            </button>
          </div>
        )}
      </div>
      </div>
    </div>
  );
};

export default Performance;