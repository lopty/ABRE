import React, { useState, useEffect } from 'react';
import { useApi } from '../../hooks/useApi';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { Progress } from '../ui/progress';
import { Badge } from '../ui/badge';
import { 
  MapPin, 
  Target, 
  TrendingUp, 
  Users, 
  Activity,
  Settings,
  Play,
  Pause,
  RotateCcw,
  Info
} from 'lucide-react';

interface UnifiedGoals {
  current: {
    tasks: number;
    revenue: number;
    performance: number;
  };
  targets: {
    tasks: number;
    revenue: number;
    performance: number;
  };
  taskGoal: number;
  revenueGoal: number; 
  performanceGoal: number;
  duration: number;
  startDate: Date;
  endDate: Date;
}

interface GPSSignal {
  id: string;
  source: string;
  memberName: string;
  memberId: string;
  taskValue: number;
  revenueValue: number;
  performanceValue: number;
  timestamp: Date;
  x: number;
  y: number;
  progress: number;
  activityType: 'task' | 'sale' | 'meeting';
}

interface TeamMember {
  id: string;
  name: string;
  role: string;
  department?: string;
  branch?: string;
  x: number;
  y: number;
  recentActivity: {
    tasks: number;
    sales: number;
    lastActive: Date;
  };
}

interface PerformanceGPSProps {
  userRole: 'Admin' | 'Branch Manager' | 'Coordinator';
  onGoalComplete?: () => void;
  showInDashboard?: boolean;
}

// Simple KPI Explanation Modal
function KPIExplanation({ isVisible, onClose }: { isVisible: boolean; onClose: () => void }) {
  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
      <Card className="p-6 max-w-md h-fit">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">Performance GPS Metrics</h3>
          <Button variant="ghost" size="sm" onClick={onClose}>×</Button>
        </div>
        <div className="space-y-3 text-sm">
          <div>
            <strong>Tasks:</strong> Number of completed tasks
          </div>
          <div>
            <strong>Revenue:</strong> Total sales revenue generated
          </div>
          <div>
            <strong>Performance:</strong> Overall productivity score
          </div>
        </div>
      </Card>
    </div>
  );
}

export function PerformanceGPSUnified({ userRole, onGoalComplete, showInDashboard = false }: PerformanceGPSProps) {
  const [isSetupMode, setIsSetupMode] = useState(true);
  const [unifiedGoals, setUnifiedGoals] = useState<UnifiedGoals | null>(null);
  const [signals, setSignals] = useState<GPSSignal[]>([]);
  const [activeSignals, setActiveSignals] = useState<GPSSignal[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [timeFilter, setTimeFilter] = useState<'week' | 'month' | 'quarter' | 'year'>('week');
  const [showKPIExplanation, setShowKPIExplanation] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Setup form state
  const [taskTarget, setTaskTarget] = useState('50');
  const [revenueTarget, setRevenueTarget] = useState('10000');
  const [performanceTarget, setPerformanceTarget] = useState('500');
  const [duration, setDuration] = useState('30');

  // Fetch real data with error handling
  const { data: users = [], loading: usersLoading, error: usersError } = useApi('/api/users');
  const { data: tasks = [], loading: tasksLoading, error: tasksError } = useApi('/api/tasks');
  const { data: branches = [], loading: branchesLoading, error: branchesError } = useApi('/api/branches');
  const { data: departments = [], loading: departmentsLoading, error: departmentsError } = useApi('/api/departments');

  // Load saved goals from localStorage on component mount
  useEffect(() => {
    const savedGoals = localStorage.getItem('performance-gps-goals');
    if (savedGoals) {
      try {
        const parsed = JSON.parse(savedGoals);
        setUnifiedGoals(parsed);
        setIsSetupMode(false);
      } catch (err) {
        console.error('Error loading saved goals:', err);
        localStorage.removeItem('performance-gps-goals');
      }
    }
  }, []);

  // Calculate real current progress from platform data
  const getCurrentProgress = () => {
    if (!unifiedGoals || !Array.isArray(tasks)) return { tasks: 0, revenue: 0, performance: 0 };

    const now = new Date();
    const startDate = new Date(unifiedGoals.startDate);
    const endDate = new Date(unifiedGoals.endDate);
    
    const relevantTasks = tasks.filter((task: any) => {
      const taskDate = new Date(task.createdAt);
      return taskDate >= startDate && taskDate <= endDate && task.status === 'completed';
    });

    const completedTasks = relevantTasks.length;
    const totalRevenue = relevantTasks.reduce((sum: number, task: any) => sum + (task.revenue || 0), 0);
    const performanceScore = completedTasks * 10 + totalRevenue * 0.01;

    return {
      tasks: completedTasks,
      revenue: totalRevenue,
      performance: Math.round(performanceScore)
    };
  };

  // Generate mock signals for demonstration
  const generateSignals = () => {
    if (!Array.isArray(users) || users.length === 0) return [];

    return users.slice(0, 5).map((user: any, index: number) => ({
      id: `signal-${index}`,
      source: 'platform',
      memberName: user.name || `User ${index + 1}`,
      memberId: user.id,
      taskValue: Math.floor(Math.random() * 5),
      revenueValue: Math.floor(Math.random() * 1000),
      performanceValue: Math.floor(Math.random() * 50),
      timestamp: new Date(),
      x: Math.random() * 300,
      y: Math.random() * 200,
      progress: Math.random() * 100,
      activityType: ['task', 'sale', 'meeting'][Math.floor(Math.random() * 3)] as 'task' | 'sale' | 'meeting'
    }));
  };

  // Setup new goals
  const handleSetupGoals = () => {
    const newGoals: UnifiedGoals = {
      current: getCurrentProgress(),
      targets: {
        tasks: parseInt(taskTarget),
        revenue: parseInt(revenueTarget),
        performance: parseInt(performanceTarget)
      },
      taskGoal: parseInt(taskTarget),
      revenueGoal: parseInt(revenueTarget),
      performanceGoal: parseInt(performanceTarget),
      duration: parseInt(duration),
      startDate: new Date(),
      endDate: new Date(Date.now() + parseInt(duration) * 24 * 60 * 60 * 1000)
    };

    setUnifiedGoals(newGoals);
    localStorage.setItem('performance-gps-goals', JSON.stringify(newGoals));
    setIsSetupMode(false);
    
    // Generate initial signals
    const newSignals = generateSignals();
    setSignals(newSignals);
    setActiveSignals(newSignals.slice(0, 3));

    if (onGoalComplete) {
      onGoalComplete();
    }
  };

  // Reset goals
  const handleResetGoals = () => {
    setUnifiedGoals(null);
    setSignals([]);
    setActiveSignals([]);
    setIsSetupMode(true);
    localStorage.removeItem('performance-gps-goals');
  };

  // Show setup mode
  if (isSetupMode) {
    return (
      <Card className={`p-6 ${showInDashboard ? 'bg-gray-900 border border-gray-800' : 'bg-gradient-to-br from-slate-900 to-gray-900'} relative overflow-hidden shadow-sm`}>
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <Target className="h-6 w-6 text-purple-500" />
            <h3 className="text-xl font-semibold">Performance GPS Setup</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Task Target</label>
              <input
                type="number"
                value={taskTarget}
                onChange={(e) => setTaskTarget(e.target.value)}
                className="w-full p-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700"
                placeholder="50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Revenue Target ($)</label>
              <input
                type="number"
                value={revenueTarget}
                onChange={(e) => setRevenueTarget(e.target.value)}
                className="w-full p-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700"
                placeholder="10000"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Performance Score Target</label>
              <input
                type="number"
                value={performanceTarget}
                onChange={(e) => setPerformanceTarget(e.target.value)}
                className="w-full p-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700"
                placeholder="500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Duration (days)</label>
              <input
                type="number"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full p-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700"
                placeholder="30"
              />
            </div>
          </div>

          <Button onClick={handleSetupGoals} className="w-full bg-purple-600 hover:bg-purple-700">
            <Play className="h-4 w-4 mr-2" />
            Start Performance GPS
          </Button>
        </div>
      </Card>
    );
  }

  // Calculate progress for display mode
  const current = getCurrentProgress();
  const taskProgress = unifiedGoals ? Math.min((current.tasks / unifiedGoals.targets.tasks) * 100, 100) : 0;
  const revenueProgress = unifiedGoals ? Math.min((current.revenue / unifiedGoals.targets.revenue) * 100, 100) : 0;
  const performanceProgress = unifiedGoals ? Math.min((current.performance / unifiedGoals.targets.performance) * 100, 100) : 0;
  const daysLeft = unifiedGoals ? Math.max(0, Math.ceil((unifiedGoals.endDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : 0;

  return (
    <>
      <Card className={`p-4 ${showInDashboard ? 'bg-gray-900 border border-gray-800' : 'bg-gradient-to-br from-slate-900 to-gray-900'} relative overflow-hidden shadow-sm`}>
        {/* Grid Background */}
        <div className="absolute inset-0 opacity-10 pointer-events-none">
          <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M 10 0 L 0 0 0 10" fill="none" stroke="currentColor" strokeWidth="0.5"/>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>
        </div>

        {/* Header */}
        <div className="relative flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
              <MapPin className="h-5 w-5 text-purple-400" />
            </div>
            <div>
              <h3 className="text-lg font-semibold">Performance GPS</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">Real-time team tracking</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowKPIExplanation(true)}
            >
              <Info className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetGoals}
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Progress Overview */}
        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white/10 dark:bg-gray-800/50 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Tasks</span>
              <Badge variant="secondary">{current.tasks}/{unifiedGoals?.targets.tasks || 0}</Badge>
            </div>
            <Progress value={taskProgress} className="h-2" />
            <p className="text-xs text-gray-500 mt-1">{Math.round(taskProgress)}% Complete</p>
          </div>
          
          <div className="bg-white/10 dark:bg-gray-800/50 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Revenue</span>
              <Badge variant="secondary">${current.revenue.toLocaleString()}</Badge>
            </div>
            <Progress value={revenueProgress} className="h-2" />
            <p className="text-xs text-gray-500 mt-1">{Math.round(revenueProgress)}% Complete</p>
          </div>
          
          <div className="bg-white/10 dark:bg-gray-800/50 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Performance</span>
              <Badge variant="secondary">{current.performance}</Badge>
            </div>
            <Progress value={performanceProgress} className="h-2" />
            <p className="text-xs text-gray-500 mt-1">{Math.round(performanceProgress)}% Complete</p>
          </div>
        </div>

        {/* GPS Visualization Area */}
        <div className="relative bg-white/5 dark:bg-gray-800/30 rounded-lg p-4 mb-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-medium">Team Activity Radar</h4>
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-green-500" />
              <span className="text-xs text-green-500">{activeSignals.length} Active</span>
            </div>
          </div>
          
          {/* Simplified radar display */}
          <div className="relative h-32 bg-gradient-to-br from-blue-900/20 to-purple-900/20 rounded-lg border border-blue-500/20 pointer-events-none">
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-400">{activeSignals.length}</div>
                <div className="text-xs text-gray-400">Active Signals</div>
              </div>
            </div>
            
            {/* Signal indicators */}
            {activeSignals.map((signal, index) => (
              <div
                key={signal.id}
                className="absolute w-2 h-2 bg-green-400 rounded-full animate-pulse pointer-events-none"
                style={{
                  left: `${20 + index * 25}%`,
                  top: `${30 + index * 15}%`
                }}
                title={`${signal.memberName}: ${signal.activityType}`}
              />
            ))}
          </div>
        </div>

        {/* Status Footer */}
        <div className="relative flex items-center justify-between text-sm text-gray-500 dark:text-gray-400">
          <div className="flex items-center gap-4">
            <span>Days left: {daysLeft}</span>
            <span>Team size: {users.length}</span>
          </div>
          <div className="space-y-0.5">
            {signals.slice(-3).map((signal) => (
              <div key={signal.id} className="flex items-center gap-2 text-xs text-gray-400">
                <div className="w-1 h-1 bg-green-500 rounded-full"></div>
                <span>{signal.memberName}:</span>
                {signal.taskValue > 0 && <span>+{signal.taskValue} tasks</span>}
                {signal.revenueValue > 0 && <span>+${signal.revenueValue} revenue</span>}
                {signal.performanceValue > 0 && <span>+{signal.performanceValue} performance</span>}
              </div>
            ))}
          </div>
        </div>
      </Card>
      
      <KPIExplanation 
        isVisible={showKPIExplanation} 
        onClose={() => setShowKPIExplanation(false)} 
      />
    </>
  );
}

export default PerformanceGPSUnified;