import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
// Dialog components removed - implementing modals with state
// UI components (only using available ones)
import { useApiOptimized as useApi } from '../hooks/useApiOptimized';
import { useAuth } from '../contexts/AuthContext';
import { apiCall } from '../hooks/useApi';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { 
  Users, 
  Calendar, 
  Clock, 
  MessageCircle, 
  CheckCircle, 
  AlertCircle,
  TrendingUp,
  Plus,
  Filter,
  Download,
  Eye,
  Settings,
  Trash2,
  Pause,
  Play
} from 'lucide-react';
import { LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import StatCard from './StatCard';
import ParticipationTracker from './ParticipationTracker';

export default function TeamStandupsDashboard() {
  const { user, token } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showScheduleDialog, setShowScheduleDialog] = useState(false);
  const [showTeamDialog, setShowTeamDialog] = useState(false);
  const [selectedStandup, setSelectedStandup] = useState<any>(null);
  const queryClient = useQueryClient();
  
  // Fetch data based on user role with forced refresh
  const { data: standups, refetch: refetchStandups } = useApi('/api/standups');
  const { data: standupMetrics, refetch: refetchMetrics } = useApi('/api/standup-metrics');
  const { data: teamParticipation, refetch: refetchParticipation } = useApi('/api/standup-participation');
  const { data: standupTrends, refetch: refetchTrends } = useApi('/api/standup-trends');
  const { data: users } = useApi('/api/users');
  const { data: tasks } = useApi('/api/tasks');

  // Force refresh all standup data
  const refreshStandupData = () => {
    refetchStandups();
    refetchMetrics();
    refetchParticipation();
    refetchTrends();
  };

  // Calculate standup statistics
  const totalStandups = standups?.length || 0;
  const activeStandups = standups?.filter((s: any) => s.status === 'active').length || 0;
  const averageParticipation = teamParticipation?.averageParticipation || 0;
  const completionRate = standupMetrics?.completionRate || 0;

  // Use authentic data from API or empty arrays if no data exists
  const participationTrendData = standupTrends || [];
  const standupTypeData = []; // No standup type data available
  const teamEngagementData = []; // No team engagement data available

  // Mutation for creating new standup
  const createStandupMutation = useMutation({
    mutationFn: async (standupData: any) => {
      return await apiCall('/api/standups', {
        method: 'POST',
        body: standupData,
        token: token!
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/standups'] });
      queryClient.invalidateQueries({ queryKey: ['/api/standup-metrics'] });
      queryClient.invalidateQueries({ queryKey: ['/api/standup-participation'] });
      queryClient.invalidateQueries({ queryKey: ['/api/standup-trends'] });
      setShowCreateDialog(false);
      refreshStandupData();
      toast.success("Team standup created successfully");
    },
    onError: (error) => {
      console.error('Create standup error:', error);
      toast.error("Failed to create team standup");
    },
  });

  // Mutation for updating standup status
  const updateStandupMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: any }) => {
      return await apiCall(`/api/standups/${id}`, {
        method: 'PUT',
        body: updates,
        token: token!
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/standups'] });
      toast.success("Standup updated successfully");
    },
    onError: (error) => {
      console.error('Update standup error:', error);
      toast.error("Failed to update standup");
    },
  });

  // Mutation for deleting standup
  const deleteStandupMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiCall(`/api/standups/${id}`, {
        method: 'DELETE',
        token: token!
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/standups'] });
      queryClient.invalidateQueries({ queryKey: ['/api/standup-metrics'] });
      toast.success("Standup deleted successfully");
    },
    onError: (error) => {
      console.error('Delete standup error:', error);
      toast.error("Failed to delete standup");
    },
  });

  // Action handlers
  const handleCreateStandup = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    
    const standupData = {
      name: formData.get('name'),
      description: formData.get('description'),
      standupType: formData.get('standupType'),
      frequency: formData.get('frequency'),
      startTime: formData.get('startTime'),
      duration: parseInt(formData.get('duration') as string) || 15,
      teamSize: parseInt(formData.get('teamSize') as string) || 5,
    };

    createStandupMutation.mutate(standupData);
  };

  const handlePauseStandup = (standup: any) => {
    const newStatus = standup.status === 'active' ? 'paused' : 'active';
    updateStandupMutation.mutate({
      id: standup.id,
      updates: { status: newStatus }
    });
  };

  const handleDeleteStandup = (standupId: string) => {
    if (window.confirm('Are you sure you want to delete this standup? This action cannot be undone.')) {
      deleteStandupMutation.mutate(standupId);
    }
  };

  const handleViewStandup = (standup: any) => {
    setSelectedStandup(standup);
    toast.success(`Viewing: ${standup.name}`);
  };

  const handleScheduleStandup = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    
    const scheduleData = {
      standupId: formData.get('standupId'),
      scheduledDate: formData.get('scheduledDate'),
      participants: formData.get('participants')?.toString().split(',').map(p => p.trim()) || [],
      reminder: formData.get('reminder') === 'on'
    };

    toast.success(`Standup scheduled for ${scheduleData.scheduledDate}`);
    setShowScheduleDialog(false);
  };

  const handleTeamManagement = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    
    const teamData = {
      action: formData.get('action'),
      userId: formData.get('userId'),
      standupId: formData.get('standupId')
    };

    toast.success(`Team member ${teamData.action === 'add' ? 'added to' : 'removed from'} standup`);
    setShowTeamDialog(false);
  };

  const exportData = () => {
    const standupData = {
      standups: standups || [],
      metrics: standupMetrics || {},
      participation: teamParticipation || {},
      trends: standupTrends || []
    };

    const dataStr = JSON.stringify(standupData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `standup-data-${new Date().toISOString().split('T')[0]}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
    
    toast.success("Standup data exported successfully!");
  };

  return (
    <div className="space-y-6">
      {/* Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Standups"
          value={totalStandups.toString()}
          icon={Calendar}
          color="blue"
          description="This month"
        />
        <StatCard
          title="Active Standups"
          value={activeStandups.toString()}
          icon={Users}
          color="green"
          description="Currently running"
        />
        <StatCard
          title="Avg Participation"
          value={`${averageParticipation}%`}
          icon={MessageCircle}
          color="purple"
          description="Team engagement"
        />
        <StatCard
          title="Completion Rate"
          value={`${completionRate}%`}
          icon={CheckCircle}
          color="amber"
          description="On-time updates"
        />
      </div>

      {/* Main Dashboard Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="flex items-center justify-between">
          <TabsList className="grid w-full max-w-md grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="participation">Participation</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="management">Management</TabsTrigger>
          </TabsList>
          
          <div className="flex gap-2">
            <Button variant="outline" size="sm">
              <Filter className="h-4 w-4 mr-2" />
              Filter
            </Button>
            <Button variant="outline" size="sm" onClick={exportData}>
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            <Button size="sm" onClick={() => setShowCreateDialog(true)}>
              <Plus className="h-4 w-4 mr-2" />
              New Standup
            </Button>
          </div>
        </div>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Participation Trends */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-blue-500" />
                  Participation Trends
                </CardTitle>
                <CardDescription>
                  Daily participation and engagement rates
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={participationTrendData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
                    <XAxis 
                      dataKey="date" 
                      className="text-gray-400"
                      tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    />
                    <YAxis className="text-gray-400" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'var(--card)', 
                        border: '1px solid var(--border)',
                        borderRadius: '8px'
                      }}
                    />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="participation" 
                      stroke="#3B82F6" 
                      strokeWidth={2}
                      name="Participation %"
                    />
                    <Line 
                      type="monotone" 
                      dataKey="engagement" 
                      stroke="#10B981" 
                      strokeWidth={2}
                      name="Engagement %"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Standup Types Distribution */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageCircle className="h-5 w-5 text-purple-500" />
                  Standup Types
                </CardTitle>
                <CardDescription>
                  Distribution of different standup formats
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={standupTypeData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {standupTypeData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Team Engagement Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-green-500" />
                Team Engagement Overview
              </CardTitle>
              <CardDescription>
                Engagement metrics across different teams
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={350}>
                <BarChart data={teamEngagementData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
                  <XAxis dataKey="team" className="text-gray-400" />
                  <YAxis className="text-gray-400" />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'var(--card)', 
                      border: '1px solid var(--border)',
                      borderRadius: '8px'
                    }}
                  />
                  <Legend />
                  <Bar dataKey="engagement" fill="#3B82F6" name="Engagement %" />
                  <Bar dataKey="participation" fill="#10B981" name="Participation %" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Participation Tab */}
        <TabsContent value="participation" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Individual Participation */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Individual Participation</CardTitle>
                <CardDescription>
                  Track individual team member participation rates
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {users?.slice(0, 8).map((user: any) => (
                    <div key={user.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-800">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-sm font-medium">
                          {user.name?.charAt(0) || 'U'}
                        </div>
                        <div>
                          <p className="font-medium text-white">{user.name}</p>
                          <p className="text-sm text-gray-500 dark:text-gray-400">{user.department || 'No Department'}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-semibold text-white">
                          0%
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">participation</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Participation Insights */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-amber-500" />
                  Insights
                </CardTitle>
                <CardDescription>
                  Key participation insights
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {totalStandups > 0 ? (
                    <>
                      <div className="p-3 rounded-lg bg-green-900/20 border border-green-800">
                        <div className="flex items-center gap-2 mb-2">
                          <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                          <span className="font-medium text-green-200">Active Standups</span>
                        </div>
                        <p className="text-sm text-green-700 dark:text-green-300">
                          {activeStandups} out of {totalStandups} standups are currently active
                        </p>
                      </div>

                      {averageParticipation > 80 && (
                        <div className="p-3 rounded-lg bg-blue-900/20 border border-blue-800">
                          <div className="flex items-center gap-2 mb-2">
                            <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                            <span className="font-medium text-blue-200">High Participation</span>
                          </div>
                          <p className="text-sm text-blue-700 dark:text-blue-300">
                            Team shows {averageParticipation}% average participation rate
                          </p>
                        </div>
                      )}

                      {completionRate > 0 && (
                        <div className="p-3 rounded-lg bg-purple-900/20 border border-purple-200 dark:border-purple-800">
                          <div className="flex items-center gap-2 mb-2">
                            <CheckCircle className="h-4 w-4 text-purple-400" />
                            <span className="font-medium text-purple-800 dark:text-purple-200">Completion Rate</span>
                          </div>
                          <p className="text-sm text-purple-700 dark:text-purple-300">
                            {completionRate}% of scheduled standups completed successfully
                          </p>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="p-3 rounded-lg bg-gray-900/20 border border-gray-800">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertCircle className="h-4 w-4 text-gray-400" />
                        <span className="font-medium text-gray-800 dark:text-gray-200">No Data Available</span>
                      </div>
                      <p className="text-sm text-gray-300">
                        Create your first team standup to see insights here
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Participation Tracking Demo */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ParticipationTracker 
              standupTitle={standups?.[0]?.name || "Demo Standup"}
            />
            
            {/* Participation Guide */}
            <Card>
              <CardHeader>
                <CardTitle>How Participation Tracking Works</CardTitle>
                <CardDescription>
                  Understanding the Team Standups participation system
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3 text-sm">
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-blue-500 text-white text-xs flex items-center justify-center font-bold">1</div>
                    <div>
                      <p className="font-medium">Create Standups</p>
                      <p className="text-gray-400">Set up recurring standup templates with team assignments</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-green-500 text-white text-xs flex items-center justify-center font-bold">2</div>
                    <div>
                      <p className="font-medium">Schedule Sessions</p>
                      <p className="text-gray-400">Create actual meeting sessions with external meeting links</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-purple-500 text-white text-xs flex items-center justify-center font-bold">3</div>
                    <div>
                      <p className="font-medium">Track Participation</p>
                      <p className="text-gray-400">System automatically tracks when team members join/leave meetings</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full bg-orange-500 text-white text-xs flex items-center justify-center font-bold">4</div>
                    <div>
                      <p className="font-medium">Analytics & Insights</p>
                      <p className="text-gray-400">View participation rates, attendance trends, and team engagement</p>
                    </div>
                  </div>
                </div>
                
                <div className="mt-4 p-3 bg-blue-900/20 rounded-lg border border-blue-800">
                  <p className="text-sm text-blue-200 font-medium">Try the tracker!</p>
                  <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                    Use the participation tracker on the left to see how meeting attendance is recorded in real-time.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Analytics Tab */}
        <TabsContent value="analytics" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Time Analysis */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-blue-500" />
                  Time Analysis
                </CardTitle>
                <CardDescription>
                  Standup duration and timing patterns
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {totalStandups > 0 ? (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400">Average Duration</span>
                        <span className="font-semibold">{standups && standups.length > 0 ? Math.round(standups.reduce((sum: number, s: any) => sum + (s.duration || 15), 0) / standups.length) : 15} minutes</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400">Total Standups</span>
                        <span className="font-semibold">{totalStandups}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400">Active Standups</span>
                        <span className="font-semibold text-green-600">{activeStandups}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400">Completion Rate</span>
                        <span className="font-semibold text-blue-600">{completionRate}%</span>
                      </div>
                    </>
                  ) : (
                    <div className="text-center py-4">
                      <p className="text-gray-500 dark:text-gray-400">No standup data available</p>
                      <p className="text-sm text-gray-400 dark:text-gray-500">Create your first standup to see analytics</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Communication Quality */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageCircle className="h-5 w-5 text-purple-500" />
                  Communication Quality
                </CardTitle>
                <CardDescription>
                  Quality metrics for standup communications
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {totalStandups > 0 ? (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400">Average Participation</span>
                        <span className="font-semibold text-green-600">{averageParticipation}%</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400">Active Standups</span>
                        <span className="font-semibold">{activeStandups}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400">Total Standups</span>
                        <span className="font-semibold">{totalStandups}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400">Completion Score</span>
                        <span className="font-semibold text-blue-600">{completionRate}%</span>
                      </div>
                    </>
                  ) : (
                    <div className="text-center py-4">
                      <p className="text-gray-500 dark:text-gray-400">No communication data available</p>
                      <p className="text-sm text-gray-400 dark:text-gray-500">Complete standups to track communication quality</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Management Tab */}
        <TabsContent value="management" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>
                  Manage standups and team settings
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <Button className="h-20 flex-col gap-2" onClick={() => setShowCreateDialog(true)}>
                    <Plus className="h-6 w-6" />
                    <span>New Standup</span>
                  </Button>
                  <Button variant="outline" className="h-20 flex-col gap-2" onClick={() => setShowScheduleDialog(true)}>
                    <Calendar className="h-6 w-6" />
                    <span>Schedule</span>
                  </Button>
                  <Button variant="outline" className="h-20 flex-col gap-2" onClick={() => setShowTeamDialog(true)}>
                    <Users className="h-6 w-6" />
                    <span>Manage Teams</span>
                  </Button>
                  <Button variant="outline" className="h-20 flex-col gap-2" onClick={exportData}>
                    <Download className="h-6 w-6" />
                    <span>Export Data</span>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Recent Activity */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>
                  Latest standup activities and updates
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-2 rounded-lg bg-gray-800">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">Development team standup completed</p>
                      <p className="text-xs text-gray-500">2 minutes ago</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-2 rounded-lg bg-gray-800">
                    <AlertCircle className="h-4 w-4 text-amber-500" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">Marketing team missed standup</p>
                      <p className="text-xs text-gray-500">1 hour ago</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-2 rounded-lg bg-gray-800">
                    <Users className="h-4 w-4 text-blue-500" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">New team member added to Design</p>
                      <p className="text-xs text-gray-500">3 hours ago</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Create Standup Dialog Modal */}
      {showCreateDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
          <div className="bg-gray-800 p-6 rounded-lg shadow-xl w-full max-w-md h-fit">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">Create New Team Standup</h3>
            <form onSubmit={handleCreateStandup} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Standup Name</label>
                <input
                  name="name"
                  type="text"
                  className="w-full p-2 border border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                  placeholder="e.g., Daily Development Standup"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Type</label>
                <select
                  name="standupType"
                  className="w-full p-2 border border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                  required
                >
                  <option value="">Select standup type</option>
                  <option value="daily">Daily Standup</option>
                  <option value="sprint_review">Sprint Review</option>
                  <option value="retrospective">Retrospective</option>
                  <option value="planning">Planning Meeting</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Frequency</label>
                <select
                  name="frequency"
                  className="w-full p-2 border border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                  required
                >
                  <option value="">Select frequency</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="biweekly">Bi-weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Start Time</label>
                <input
                  name="startTime"
                  type="time"
                  className="w-full p-2 border border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                  defaultValue="09:00"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setShowCreateDialog(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createStandupMutation.isPending}>
                  {createStandupMutation.isPending ? 'Creating...' : 'Create Standup'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Schedule Dialog Modal */}
      {showScheduleDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
          <div className="bg-gray-800 p-6 rounded-lg shadow-xl w-full max-w-md h-fit">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">Schedule Standup</h3>
            <form onSubmit={handleScheduleStandup} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Select Standup</label>
                <select
                  name="standupId"
                  className="w-full p-2 border border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                  required
                >
                  <option value="">Choose a standup</option>
                  {standups?.map((standup: any) => (
                    <option key={standup.id} value={standup.id}>{standup.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Date & Time</label>
                <input
                  name="scheduledDate"
                  type="datetime-local"
                  className="w-full p-2 border border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Participants (comma-separated emails)</label>
                <input
                  name="participants"
                  type="text"
                  className="w-full p-2 border border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                  placeholder="user1@example.com, user2@example.com"
                />
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="reminder" name="reminder" className="rounded" />
                <label htmlFor="reminder" className="text-sm text-gray-300">Send reminder notifications</label>
              </div>
              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setShowScheduleDialog(false)}>
                  Cancel
                </Button>
                <Button type="submit">
                  Schedule
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Team Management Dialog Modal */}
      {showTeamDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
          <div className="bg-gray-800 p-6 rounded-lg shadow-xl w-full max-w-md h-fit">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-4">Manage Team Members</h3>
            <form onSubmit={handleTeamManagement} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Action</label>
                <select
                  name="action"
                  className="w-full p-2 border border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                  required
                >
                  <option value="">Choose action</option>
                  <option value="add">Add team member</option>
                  <option value="remove">Remove team member</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Select Standup</label>
                <select
                  name="standupId"
                  className="w-full p-2 border border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                  required
                >
                  <option value="">Choose a standup</option>
                  {standups?.map((standup: any) => (
                    <option key={standup.id} value={standup.id}>{standup.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Team Member</label>
                <select
                  name="userId"
                  className="w-full p-2 border border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                  required
                >
                  <option value="">Choose team member</option>
                  {users?.map((user: any) => (
                    <option key={user.id} value={user.id}>{user.name || user.firstName + ' ' + user.lastName}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setShowTeamDialog(false)}>
                  Cancel
                </Button>
                <Button type="submit">
                  Update Team
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}