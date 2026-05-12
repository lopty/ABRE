import { useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { Brain, TrendingUp, Lightbulb, User, Zap, Clock, Target, Users, BarChart3, AlertTriangle, CheckCircle2, Loader2, Activity, Award, Calendar, Eye, Trophy, Star } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import StatCard from '@/components/StatCard';
import { apiCall } from '@/hooks/useApi';
import { useAuth } from '@/contexts/AuthContext';

interface BehaviorAnalyticsDashboardProps {
  userId: string;
  userRole: string;
}

export function BehaviorAnalyticsDashboard({ userId, userRole }: BehaviorAnalyticsDashboardProps) {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedPeriod, setSelectedPeriod] = useState('week');

  // Role-based team data fetching - analytics for teams, not individuals
  const getApiUrl = (endpoint: string) => {
    // All users see team behavior analytics based on their scope
    const roleParam = userRole ? `&role=${userRole}` : '';
    return `${endpoint}?userId=${userId}&period=${selectedPeriod}${roleParam}&scope=team`;
  };

  // Fetch team behavior patterns with role-based filtering
  const { data: behaviorPatternsData, loading: patternsLoading } = useApi(getApiUrl('/api/behavior-patterns'));
  const behaviorPatterns = behaviorPatternsData || [];

  // Fetch team productivity trends with role-based filtering
  const { data: productivityTrendsData, loading: trendsLoading } = useApi(getApiUrl('/api/productivity-trends'));
  const productivityTrends = productivityTrendsData || [];

  // Fetch team behavior insights with role-based filtering
  const { data: behaviorInsightsData, loading: insightsLoading } = useApi(`/api/behavior-insights?userId=${userId}&role=${userRole}&scope=team`);
  const behaviorInsights = behaviorInsightsData || [];

  // Fetch team behavior profile
  const { data: behaviorProfileData, loading: profileLoading } = useApi(`/api/user-behavior-profile/${userId}?role=${userRole}&scope=team`);
  const behaviorProfile = behaviorProfileData || null;

  // Fetch additional data for insights and profiles
  const { data: tasks = [], loading: tasksLoading } = useApi('/api/tasks');
  const { data: users = [], loading: usersLoading } = useApi('/api/users');
  const { data: branches = [], loading: branchesLoading } = useApi('/api/branches');
  const { data: departments = [], loading: departmentsLoading } = useApi('/api/departments');

  const isLoading = patternsLoading || trendsLoading || insightsLoading || profileLoading || tasksLoading || usersLoading || branchesLoading || departmentsLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-3 text-gray-400">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span>Loading behavior analytics...</span>
        </div>
      </div>
    );
  }

  // Use authentic productivity data from API or empty array if no data exists
  const productivityData = productivityTrends && productivityTrends.length > 0 ? productivityTrends : [];

  const TabButton = ({ id, label, icon: Icon, isActive, onClick }: any) => (
    <button
      onClick={() => onClick(id)}
      className={`relative px-6 py-3 font-medium transition-all duration-200 ${
        isActive
          ? 'text-blue-600 dark:text-blue-400'
          : 'text-gray-400 hover:text-white'
      }`}
    >
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4" />
        {label}
      </div>
      {isActive && (
        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 dark:bg-blue-400"></div>
      )}
    </button>
  );

  // Period selector component with enhanced styling
  const PeriodSelector = () => (
    <div className="flex gap-1 bg-muted rounded-lg p-1">
      {[
        { value: 'week', label: 'Week' },
        { value: 'month', label: 'Month' },
        { value: 'quarter', label: 'Quarter' }
      ].map(period => (
        <button
          key={period.value}
          onClick={() => setSelectedPeriod(period.value)}
          className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all duration-200 ${
            selectedPeriod === period.value
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-gray-400 hover:text-white hover:bg-gray-700'
          }`}
        >
          {period.label}
        </button>
      ))}
    </div>
  );


  const OverviewTab = () => (
    <div className="space-y-8">
      {/* Key Metrics - Mobile First */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card rounded-lg border p-4 sm:p-6">
          <div className="flex items-center mb-3">
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-blue-900/30 flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0">
              <TrendingUp className="h-3 w-3 sm:h-4 sm:w-4 text-blue-600 dark:text-blue-400" />
            </div>
            <h3 className="text-xs sm:text-sm font-medium text-white truncate">Productivity Score</h3>
          </div>
          <div className="text-lg sm:text-2xl font-bold text-white mb-1">
            {behaviorProfile?.productivityScore ? `${behaviorProfile.productivityScore}%` : "0%"}
          </div>
          <p className="text-xs text-gray-400 truncate">
            {behaviorProfile?.dataPoints ? `Based on ${behaviorProfile.dataPoints} tasks` : "No task data"}
          </p>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-xs text-gray-500">Trend:</span>
            <span className={`text-xs font-medium ${
              behaviorProfile?.productivityTrend?.startsWith('+') ? 'text-green-600' : 
              behaviorProfile?.productivityTrend?.startsWith('-') ? 'text-red-600' : 'text-gray-600'
            }`}>
              {behaviorProfile?.productivityTrend || "Stable"}
            </span>
          </div>
        </div>

        <div className="bg-card rounded-lg border p-4 sm:p-6">
          <div className="flex items-center mb-3">
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-green-900/30 flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0">
              <Zap className="h-3 w-3 sm:h-4 sm:w-4 text-green-600 dark:text-green-400" />
            </div>
            <h3 className="text-xs sm:text-sm font-medium text-white truncate">Task Velocity</h3>
          </div>
          <div className="text-lg sm:text-2xl font-bold text-white mb-1">
            {behaviorProfile?.taskVelocity || 0}
            <span className="text-sm sm:text-base font-normal text-gray-500">/week</span>
          </div>
          <p className="text-xs text-gray-400">tasks per week</p>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-xs text-gray-500">Benchmark:</span>
            <span className="text-xs font-medium text-white">12/week</span>
          </div>
        </div>

        <div className="bg-card rounded-lg border p-4 sm:p-6">
          <div className="flex items-center mb-3">
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-yellow-900/30 flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0">
              <Award className="h-3 w-3 sm:h-4 sm:w-4 text-yellow-600 dark:text-yellow-400" />
            </div>
            <h3 className="text-xs sm:text-sm font-medium text-white truncate">Quality Rating</h3>
          </div>
          <div className="text-2xl font-bold text-white mb-1">
            {behaviorProfile?.qualityRating || 0}
            <span className="text-base font-normal text-gray-500">/5</span>
          </div>
          <p className="text-xs text-gray-400">average rating</p>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-xs text-gray-500">Rating:</span>
            <div className="flex">
              {[1, 2, 3, 4, 5].map((star) => (
                <Award
                  key={star}
                  className={`h-3 w-3 ${
                    star <= (behaviorProfile?.qualityRating || 0)
                      ? 'text-yellow-400 fill-current'
                      : 'text-gray-300'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="bg-card rounded-lg border p-4 sm:p-6">
          <div className="flex items-center mb-3">
            <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center mr-2 sm:mr-3 flex-shrink-0">
              <Users className="h-3 w-3 sm:h-4 sm:w-4 text-purple-400" />
            </div>
            <h3 className="text-xs sm:text-sm font-medium text-white truncate">Collaboration</h3>
          </div>
          <div className="text-2xl font-bold text-white mb-1">
            {behaviorProfile?.collaborationLevel || "Low"}
          </div>
          <p className="text-xs text-gray-400">team interaction</p>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-xs text-gray-500">Activity:</span>
            <span className={`text-xs font-medium px-2 py-1 rounded-full ${
              behaviorProfile?.collaborationLevel === 'High' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
              behaviorProfile?.collaborationLevel === 'Medium' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' :
              'bg-gray-800 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400'
            }`}>
              {behaviorProfile?.collaborationLevel || "Low"}
            </span>
          </div>
        </div>
      </div>

      {/* Productivity Trends Chart - Mobile Responsive */}
      <div className="bg-card rounded-lg border p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-6 mb-4 sm:mb-6">
          <h3 className="text-base sm:text-lg font-semibold text-white flex items-center gap-2">
            <Activity className="h-4 w-4 sm:h-5 sm:w-5 text-blue-500 flex-shrink-0" />
            <span className="truncate">Productivity Trends</span>
          </h3>
          <div className="flex-shrink-0">
            <PeriodSelector />
          </div>
        </div>
        <div className="h-48 sm:h-64">
          {productivityData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={productivityData}>
                <XAxis 
                  dataKey="periodEnd" 
                  tick={{ fontSize: 12, fill: '#6B7280' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(date) => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                />
                <YAxis 
                  tick={{ fontSize: 12, fill: '#6B7280' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: 'white',
                    border: '1px solid #E5E7EB',
                    borderRadius: '8px',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                  }}
                  formatter={(value: any, name: string) => [
                    `${parseFloat(value).toFixed(1)}${name.includes('rate') ? '%' : name.includes('velocity') ? ' tasks' : ''}`,
                    name.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())
                  ]}
                  labelFormatter={(date) => new Date(date).toLocaleDateString()}
                />
                <Line 
                  type="monotone" 
                  dataKey="currentValue" 
                  stroke="#3B82F6" 
                  strokeWidth={2} 
                  dot={{ r: 4, fill: '#3B82F6' }}
                  activeDot={{ r: 6, fill: '#3B82F6' }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-gray-500 dark:text-gray-400">
                <Activity className="h-12 w-12 mx-auto mb-3 text-gray-300 dark:text-gray-600" />
                <p className="text-sm">No productivity data available</p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Complete tasks to see trends</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Insights - Clean Design */}
      <div className="bg-card rounded-lg border p-6">
        <h3 className="text-lg font-semibold text-white flex items-center gap-2 mb-6">
          <Brain className="h-5 w-5 text-blue-500" />
          Behavioral Insights
        </h3>
        <div className="space-y-4">
          {behaviorInsights && behaviorInsights.length > 0 ? (
            behaviorInsights.slice(0, 4).map((insight: any, index: number) => (
              <div key={insight.id || index} className="flex items-start gap-3 p-4 bg-muted/30 rounded-lg border">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  insight.type === 'strength' ? 'bg-green-900/30' :
                  insight.type === 'opportunity' ? 'bg-blue-900/30' :
                  insight.type === 'risk' ? 'bg-red-900/30' :
                  'bg-yellow-900/30'
                }`}>
                  {insight.type === 'strength' ? (
                    <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                  ) : insight.type === 'opportunity' ? (
                    <Target className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  ) : insight.type === 'risk' ? (
                    <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
                  ) : (
                    <Lightbulb className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <p className="font-medium text-white text-sm">{insight.title}</p>
                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                      insight.severity === 'high' ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                      insight.severity === 'medium' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' :
                      'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                    }`}>
                      {insight.severity}
                    </span>
                  </div>
                  <p className="text-gray-400 text-xs leading-relaxed">{insight.description}</p>
                  {insight.recommendations && insight.recommendations.length > 0 && (
                    <div className="mt-2">
                      <p className="text-xs font-medium text-white mb-1">Recommendations:</p>
                      <ul className="text-xs text-gray-400 space-y-1">
                        {insight.recommendations.slice(0, 2).map((rec: string, i: number) => (
                          <li key={i} className="flex items-start gap-1">
                            <span className="text-blue-500 mt-0.5">•</span>
                            <span>{rec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">
              <Brain className="h-16 w-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
              <p className="text-sm font-medium">No behavioral insights available yet</p>
              <p className="text-xs mt-1">Complete more tasks to generate personalized insights</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const PatternsTab = () => (
    <div className="space-y-6">
      <div className="bg-card rounded-xl p-6 shadow-lg border border-gray-700">
        <h3 className="text-lg font-semibold text-white flex items-center gap-2 mb-4">
          <Brain className="h-5 w-5 text-purple-500" />
          Behavior Patterns
        </h3>
        {behaviorPatterns && behaviorPatterns.length > 0 ? (
          <div className="space-y-4">
            {behaviorPatterns.map((pattern: any, index: number) => (
              <div key={pattern.id || index} className="border border-gray-700 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-medium text-white">{pattern.pattern || `Pattern ${index + 1}`}</h4>
                  <div className={`px-2 py-1 rounded-full text-xs ${
                    pattern.impact === 'positive' ? 'bg-green-900/30 text-green-600 dark:text-green-400' :
                    pattern.impact === 'negative' ? 'bg-red-900/30 text-red-600 dark:text-red-400' :
                    'bg-muted text-gray-400'
                  }`}>
                    {pattern.impact || 'neutral'}
                  </div>
                </div>
                <p className="text-sm text-gray-400 mb-2">
                  Confidence: {pattern.confidence || 85}% | Frequency: {pattern.frequency || 'Weekly'}
                </p>
                {pattern.recommendations && pattern.recommendations.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs font-medium text-gray-300 mb-1">Recommendations:</p>
                    <ul className="text-xs text-gray-400 space-y-1">
                      {pattern.recommendations.map((rec: string, i: number) => (
                        <li key={i} className="flex items-start gap-1">
                          <span className="text-blue-500 mt-1">•</span>
                          {rec}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            <Brain className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>No behavior patterns identified yet.</p>
            <p className="text-sm">Continue working to build your behavioral profile.</p>
          </div>
        )}
      </div>
    </div>
  );

  // Calculate team insights based on role scope
  const calculateTeamInsights = () => {
    if (!tasks || tasks.length === 0 || !users || users.length === 0) return [];

    const insights = [];
    const currentUser = users.find((u: any) => u.id === userId);
    
    // Get team members based on role
    const getTeamMembers = () => {
      if (userRole === 'Admin' || userRole === 'Manager' || userRole === 'Super Admin') {
        return users; // All organization users
      } else if (userRole === 'Branch Manager') {
        return users.filter((u: any) => u.branchId === currentUser?.branchId);
      } else if (userRole === 'Coordinator') {
        return users.filter((u: any) => u.departmentId === currentUser?.departmentId);
      } else {
        // Employees see their department team
        return users.filter((u: any) => u.departmentId === currentUser?.departmentId);
      }
    };

    const teamMembers = getTeamMembers();
    const teamMemberIds = teamMembers.map((u: any) => u.id);
    const teamTasks = tasks.filter((task: any) => teamMemberIds.includes(task.assigneeId));
    const completedTeamTasks = teamTasks.filter((task: any) => task.status === 'Completed');
    const overdueTeamTasks = teamTasks.filter((task: any) => 
      new Date(task.dueDate) < new Date() && task.status !== 'Completed'
    );

    // Team productivity insight
    const teamCompletionRate = teamTasks.length > 0 ? (completedTeamTasks.length / teamTasks.length) * 100 : 0;
    if (teamCompletionRate > 80) {
      insights.push({
        id: 'team-productivity-high',
        type: 'strength',
        title: 'High Team Productivity',
        description: `Excellent team completion rate of ${teamCompletionRate.toFixed(1)}% across ${teamMembers.length} team members`,
        recommendation: 'Continue fostering this productive team environment',
        priority: 'low'
      });
    } else if (teamCompletionRate < 50) {
      insights.push({
        id: 'team-productivity-low',
        type: 'improvement',
        title: 'Team Productivity Opportunity',
        description: `Team completion rate is ${teamCompletionRate.toFixed(1)}% across ${teamMembers.length} members`,
        recommendation: 'Consider team meetings to review workflow and remove blockers',
        priority: 'high'
      });
    }

    // Team overdue tasks insight
    if (overdueTeamTasks.length > 0) {
      insights.push({
        id: 'team-overdue-tasks',
        type: 'warning',
        title: 'Team Overdue Tasks',
        description: `${overdueTeamTasks.length} overdue task(s) across the team`,
        recommendation: 'Review team workload distribution and provide support where needed',
        priority: 'high'
      });
    }

    // Team collaboration insight
    const activeTeamMembers = teamMembers.filter((member: any) => 
      teamTasks.some((task: any) => task.assigneeId === member.id && task.status !== 'Completed')
    );
    
    if (activeTeamMembers.length > 0) {
      insights.push({
        id: 'team-collaboration',
        type: 'strength',
        title: 'Active Team Collaboration',
        description: `${activeTeamMembers.length} out of ${teamMembers.length} team members actively working on tasks`,
        recommendation: 'Maintain regular team check-ins to sustain collaboration',
        priority: 'low'
      });
    }

    return insights;
  };

  // Insights Tab Component
  const InsightsTab = () => {
    const teamInsights = calculateTeamInsights();
    const allInsights = [...behaviorInsights, ...teamInsights];

    return (
      <div className="space-y-6">
        <div className="bg-card rounded-lg border p-6">
          <h3 className="text-lg font-semibold text-white flex items-center gap-2 mb-4">
            <Lightbulb className="h-5 w-5 text-yellow-500" />
            AI-Powered Insights
          </h3>
          
          {allInsights && allInsights.length > 0 ? (
            <div className="space-y-4">
              {allInsights.map((insight: any, index: number) => (
                <div key={insight.id || index} className="border border-gray-700 rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-full ${
                      insight.type === 'strength' ? 'bg-green-900/30 text-green-600 dark:text-green-400' :
                      insight.type === 'improvement' ? 'bg-blue-900/30 text-blue-600 dark:text-blue-400' :
                      'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400'
                    }`}>
                      {insight.type === 'strength' ? <CheckCircle2 className="h-4 w-4" /> :
                       insight.type === 'improvement' ? <Target className="h-4 w-4" /> :
                       <AlertTriangle className="h-4 w-4" />}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-medium text-white">{insight.title}</h4>
                        <span className={`px-2 py-1 text-xs rounded-full ${
                          insight.priority === 'high' ? 'bg-red-900/30 text-red-600 dark:text-red-400' :
                          insight.priority === 'medium' ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400' :
                          'bg-green-900/30 text-green-600 dark:text-green-400'
                        }`}>
                          {insight.priority} priority
                        </span>
                      </div>
                      <p className="text-gray-400 text-sm mb-2">{insight.description}</p>
                      <p className="text-blue-600 dark:text-blue-400 text-sm font-medium">{insight.recommendation}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Lightbulb className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-400">No insights available yet. Complete more tasks to generate personalized insights.</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Profile Tab Component with User Performance List
  const ProfileTab = () => {
    if (!tasks || !users || tasks.length === 0 || users.length === 0) {
      return (
        <div className="text-center py-8">
          <Brain className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-400">Loading team behavior analysis...</p>
        </div>
      );
    }

    const currentUser = users.find((u: any) => u.id === userId);
    
    // Get team members based on role
    const getTeamMembers = () => {
      if (userRole === 'Admin' || userRole === 'Manager' || userRole === 'Super Admin') {
        return users; // All organization users
      } else if (userRole === 'Branch Manager') {
        return users.filter((u: any) => u.branchId === currentUser?.branchId);
      } else if (userRole === 'Coordinator') {
        return users.filter((u: any) => u.departmentId === currentUser?.departmentId);
      } else {
        return users.filter((u: any) => u.departmentId === currentUser?.departmentId);
      }
    };

    const teamMembers = getTeamMembers();

    // Calculate performance metrics for each team member
    const performanceData = teamMembers.map((member: any, index: number) => {
      const memberTasks = tasks.filter((task: any) => task.assigneeId === member.id);
      const completedTasks = memberTasks.filter((task: any) => task.status === 'Completed');
      const completionRate = memberTasks.length > 0 ? (completedTasks.length / memberTasks.length) * 100 : 0;
      const avgRating = completedTasks.length > 0 ? 
        completedTasks.reduce((sum: number, task: any) => sum + (task.rating || 0), 0) / completedTasks.length : 0;
      const salesRevenue = completedTasks.reduce((sum: number, task: any) => sum + (task.salesRevenue || 0), 0);

      return {
        rank: index + 1,
        id: member.id,
        name: member.name,
        email: member.email,
        role: member.role,
        performance: Math.round(completionRate),
        tasks: memberTasks.length,
        completion: Math.round(completionRate),
        rating: avgRating,
        sales: salesRevenue,
        avatar: member.name?.charAt(0)?.toUpperCase() || '?'
      };
    }).sort((a, b) => b.performance - a.performance);

    return (
      <div className="space-y-6">
        {/* User Performance Ranking Table - Matching Team Directory Style */}
        <div className="bg-card rounded-lg border overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-700">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Trophy className="h-5 w-5 text-yellow-500" />
              User Performance Ranking
            </h3>
            <p className="text-sm text-gray-400 mt-1">
              Performance analytics based on task completion and quality ratings
            </p>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-700">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Rank</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">User</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Role</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Performance</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Tasks</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Completion</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Rating</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Sales</th>
                </tr>
              </thead>
              <tbody className="bg-card divide-y divide-gray-200 dark:divide-gray-700">
                {performanceData.map((user, index) => (
                  <tr key={user.id} className="hover:bg-gray-700 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-medium ${
                          index === 0 ? 'bg-yellow-900/30 text-yellow-300 dark:bg-yellow-900 dark:text-yellow-300' :
                          index === 1 ? 'bg-gray-800 text-gray-300 dark:bg-gray-700 dark:text-gray-300' :
                          index === 2 ? 'bg-orange-900/30 text-orange-300 dark:bg-orange-900 dark:text-orange-300' :
                          'bg-gray-50 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                        }`}>
                          {user.rank}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-8 w-8">
                          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-sm font-medium">
                            {user.avatar}
                          </div>
                        </div>
                        <div className="ml-3">
                          <div className="text-sm font-medium text-white">{user.name}</div>
                          <div className="text-sm text-gray-500 dark:text-gray-400">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        user.role === 'Admin' ? 'bg-red-900/30 text-red-300 dark:bg-red-900 dark:text-red-300' :
                        user.role === 'Branch Manager' ? 'bg-purple-900/30 text-purple-300 dark:bg-purple-900 dark:text-purple-300' :
                        user.role === 'Coordinator' ? 'bg-blue-900/30 text-blue-300 dark:bg-blue-900 dark:text-blue-300' :
                        user.role === 'Employee' ? 'bg-green-900/30 text-green-300 dark:bg-green-900 dark:text-green-300' :
                        'bg-gray-800 text-gray-300 dark:bg-gray-700 dark:text-gray-300'
                      }`}>
                        {user.role}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-24 bg-gray-700 dark:bg-gray-700 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${
                              user.performance >= 80 ? 'bg-green-500' :
                              user.performance >= 60 ? 'bg-yellow-500' :
                              user.performance >= 40 ? 'bg-orange-500' :
                              'bg-red-500'
                            }`}
                            style={{ width: `${Math.min(user.performance, 100)}%` }}
                          ></div>
                        </div>
                        <span className="ml-2 text-sm text-gray-400">{user.performance}%</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-white">{user.tasks}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-white">{user.completion}%</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <Star className="h-4 w-4 text-yellow-400 mr-1" />
                        <span className="text-sm text-white">
                          {user.rating > 0 ? user.rating.toFixed(1) : '0'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-white">
                      ${user.sales.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="w-full p-6 space-y-8">
        {/* Header - Clean Design */}
        <div className="bg-card rounded-lg border p-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-white flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                  <Brain className="h-5 w-5 text-white" />
                </div>
                Behavior Analytics
              </h1>
              <p className="text-gray-400 mt-2">
                AI-powered insights into team performance and behavioral patterns
              </p>
            </div>
            <div className="flex items-center gap-3">
              <PeriodSelector />
            </div>
          </div>
        </div>

        {/* Navigation Tabs - Clean Design */}
        <div className="bg-card rounded-lg border">
          <div className="flex border-b border-gray-700">
            <TabButton
              id="overview"
              label="Overview"
              icon={BarChart3}
              isActive={activeTab === 'overview'}
              onClick={setActiveTab}
            />
            <TabButton
              id="patterns"
              label="Patterns"
              icon={Brain}
              isActive={activeTab === 'patterns'}
              onClick={setActiveTab}
            />
            <TabButton
              id="insights"
              label="Insights"
              icon={Lightbulb}
              isActive={activeTab === 'insights'}
              onClick={setActiveTab}
            />
            <TabButton
              id="profile"
              label="Profile"
              icon={User}
              isActive={activeTab === 'profile'}
              onClick={setActiveTab}
            />
          </div>
          
          {/* Tab Content */}
          <div className="p-6">
            {activeTab === 'overview' && <OverviewTab />}
            {activeTab === 'patterns' && <PatternsTab />}
            {activeTab === 'insights' && <InsightsTab />}
            {activeTab === 'profile' && <ProfileTab />}
          </div>
        </div>
      </div>
    </div>
  );
}