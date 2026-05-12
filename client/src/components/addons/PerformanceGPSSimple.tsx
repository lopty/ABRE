import React, { useState, useEffect } from 'react';
import { Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { useApi } from '../../hooks/useApiOptimized';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface SimpleGoals {
  id: string;
  targets: { tasks: number; revenue: number; performance: number; };
  current: { tasks: number; revenue: number; performance: number; };
  duration: number;
  startDate: string;
  endDate: string;
}

interface PerformanceGPSSimpleProps {
  userRole: 'Admin' | 'Branch Manager' | 'Coordinator';
  showInDashboard?: boolean;
}

export function PerformanceGPSSimple({ userRole, showInDashboard = false }: PerformanceGPSSimpleProps) {
  // Simple state - no complex dependencies
  const [isSetupMode, setIsSetupMode] = useState(true);
  const [goals, setGoals] = useState<SimpleGoals | null>(null);
  const [taskTarget, setTaskTarget] = useState('50');
  const [revenueTarget, setRevenueTarget] = useState('10000');
  const [performanceTarget, setPerformanceTarget] = useState('500');
  const [duration, setDuration] = useState('30');

  // Simple API calls
  const { data: users } = useApi('/api/users');
  const { data: tasks } = useApi('/api/tasks');

  // Load saved goals on mount
  useEffect(() => {
    const saved = localStorage.getItem('simple-gps-goals');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setGoals(parsed);
        setIsSetupMode(false);
      } catch {
        localStorage.removeItem('simple-gps-goals');
      }
    }
  }, []);

  // Simple computation function - called when needed, no memoization
  const computeProgress = () => {
    if (!goals || !Array.isArray(tasks)) return { tasks: 0, revenue: 0, performance: 0 };
    
    const startDate = new Date(goals.startDate);
    let completedCount = 0;
    let totalRevenue = 0;
    
    tasks.forEach(task => {
      if (task.status === 'completed') {
        const completedDate = task.completedAt ? new Date(task.completedAt) : null;
        if (completedDate && completedDate >= startDate) {
          completedCount++;
          totalRevenue += task.salesRevenue || 0;
        }
      }
    });
    
    const performanceScore = completedCount * 15 + (totalRevenue > 0 ? 50 : 0);
    return { tasks: completedCount, revenue: totalRevenue, performance: performanceScore };
  };

  // Simple update function - no dependency cycles
  const updateProgress = () => {
    if (goals) {
      const progress = computeProgress();
      setGoals(prev => prev ? { ...prev, current: progress } : null);
    }
  };

  // Single simple interval - no complex dependencies
  useEffect(() => {
    if (!goals || isSetupMode) return;
    
    // Update immediately
    updateProgress();
    
    // Simple interval
    const interval = setInterval(updateProgress, 30000); // 30 seconds
    return () => clearInterval(interval);
  }, [goals?.id, isSetupMode]); // Only depend on goal ID and setup mode

  const createGoals = () => {
    const startDate = new Date();
    const endDate = new Date(startDate.getTime() + parseInt(duration) * 24 * 60 * 60 * 1000);
    
    const newGoals: SimpleGoals = {
      id: Date.now().toString(),
      targets: {
        tasks: parseInt(taskTarget),
        revenue: parseInt(revenueTarget),
        performance: parseInt(performanceTarget)
      },
      current: { tasks: 0, revenue: 0, performance: 0 },
      duration: parseInt(duration),
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString()
    };

    localStorage.setItem('simple-gps-goals', JSON.stringify(newGoals));
    setGoals(newGoals);
    setIsSetupMode(false);
  };

  const getProgressPercentage = (current: number, target: number): number => {
    if (target === 0) return 0;
    return Math.min((current / target) * 100, 100);
  };

  const resetGoals = () => {
    localStorage.removeItem('simple-gps-goals');
    setGoals(null);
    setIsSetupMode(true);
  };

  const daysLeft = goals ? Math.max(0, Math.ceil((new Date(goals.endDate).getTime() - new Date().getTime()) / (1000 * 3600 * 24))) : 0;
  const currentProgress = goals ? goals.current : { tasks: 0, revenue: 0, performance: 0 };

  // Generate chart data for performance trend
  const getChartData = () => {
    if (!goals || !Array.isArray(tasks)) return [];
    
    const startDate = new Date(goals.startDate);
    const today = new Date();
    const data = [];
    
    // Generate data points for the last 7 days or since start date
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      
      if (date >= startDate) {
        const dayTasks = tasks.filter(task => {
          if (task.status !== 'completed' || !task.completedAt) return false;
          const completedDate = new Date(task.completedAt);
          return completedDate.toDateString() === date.toDateString();
        });
        
        const tasksCompleted = dayTasks.length;
        const revenue = dayTasks.reduce((sum, task) => sum + (task.salesRevenue || 0), 0);
        
        data.push({
          date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          tasks: tasksCompleted,
          revenue: revenue
        });
      }
    }
    
    return data;
  };

  if (isSetupMode) {
    return (
      <Card className="p-4 border border-gray-600 bg-gray-800">
        <div className="mb-4">
          <h3 className="font-semibold text-white">Performance GPS</h3>
          <p className="text-sm text-gray-400">Real-time goal tracking</p>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Task Target
            </label>
            <Input
              value={taskTarget}
              onChange={(e) => setTaskTarget(e.target.value)}
              placeholder="50"
              className="h-9"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Revenue Target ($)
            </label>
            <Input
              value={revenueTarget}
              onChange={(e) => setRevenueTarget(e.target.value)}
              placeholder="10000"
              className="h-9"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Performance Target
            </label>
            <Input
              value={performanceTarget}
              onChange={(e) => setPerformanceTarget(e.target.value)}
              placeholder="500"
              className="h-9"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Duration (Days)
            </label>
            <Input
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="30"
              className="h-9"
            />
          </div>
        </div>

        <Button onClick={createGoals} className="w-full">
          Start GPS Tracking
        </Button>
      </Card>
    );
  }

  return (
    <Card className="p-4 border border-gray-600 bg-gray-800 relative overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 relative z-10">
        <div>
          <h3 className="font-semibold text-white">Performance GPS</h3>
          <p className="text-sm text-gray-400">Live tracking active</p>
        </div>
        <Button onClick={resetGoals} variant="outline" size="sm" className="text-xs">
          Reset
        </Button>
      </div>

      {/* Progress Cards */}
      <div className="grid grid-cols-3 gap-3 mb-4 relative z-10">
        <div className="text-center">
          <div className="text-lg font-bold text-green-600 dark:text-green-400">
            {currentProgress.tasks}
          </div>
          <div className="text-xs text-gray-400">
            Tasks ({getProgressPercentage(currentProgress.tasks, goals?.targets.tasks || 1).toFixed(0)}%)
          </div>
          <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-1.5 mt-1">
            <div 
              className="bg-green-500 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${getProgressPercentage(currentProgress.tasks, goals?.targets.tasks || 1)}%` }}
            />
          </div>
        </div>
        
        <div className="text-center">
          <div className="text-lg font-bold text-yellow-600 dark:text-yellow-400">
            ${currentProgress.revenue}
          </div>
          <div className="text-xs text-gray-400">
            Revenue ({getProgressPercentage(currentProgress.revenue, goals?.targets.revenue || 1).toFixed(0)}%)
          </div>
          <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-1.5 mt-1">
            <div 
              className="bg-yellow-500 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${getProgressPercentage(currentProgress.revenue, goals?.targets.revenue || 1)}%` }}
            />
          </div>
        </div>
        
        <div className="text-center">
          <div className="text-lg font-bold text-blue-600 dark:text-blue-400">
            {currentProgress.performance}
          </div>
          <div className="text-xs text-gray-400">
            Score ({getProgressPercentage(currentProgress.performance, goals?.targets.performance || 1).toFixed(0)}%)
          </div>
          <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-1.5 mt-1">
            <div 
              className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${getProgressPercentage(currentProgress.performance, goals?.targets.performance || 1)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Performance Trend Chart */}
      <div className="mb-4 relative z-10">
        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Performance Trend</h4>
        <div className="h-24 w-full bg-gray-900/50 rounded-lg border border-gray-600/30">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={getChartData()}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.3} />
              <XAxis 
                dataKey="date" 
                tick={{ fontSize: 10, fill: '#6B7280' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis hide />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#1F2937', 
                  border: '1px solid #374151',
                  borderRadius: '6px',
                  fontSize: '12px'
                }}
                labelStyle={{ color: '#E5E7EB' }}
              />
              <Line 
                type="monotone" 
                dataKey="tasks" 
                stroke="#10B981" 
                strokeWidth={2}
                dot={{ fill: '#10B981', strokeWidth: 2, r: 3 }}
                name="Tasks Completed"
              />
              <Line 
                type="monotone" 
                dataKey="revenue" 
                stroke="#F59E0B" 
                strokeWidth={2}
                dot={{ fill: '#F59E0B', strokeWidth: 2, r: 3 }}
                name="Revenue ($)"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Time Status */}
      <div className="flex items-center justify-between text-xs text-gray-400 mb-2 relative z-10">
        <span>{daysLeft} Days Left</span>
        <span>Platform Data</span>
      </div>

      {/* Simple GPS Map */}
      <SimpleGPSMap users={Array.isArray(users) ? users : []} tasks={Array.isArray(tasks) ? tasks : []} />

      {/* Simple Activity */}
      <div className="relative z-10 mt-3">
        <h4 className="text-sm font-medium text-gray-300 mb-2">Platform Sync</h4>
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <div className="w-1 h-1 bg-green-500 rounded-full"></div>
            <span>Syncing with tasks: {Array.isArray(tasks) ? tasks.length : 0} total</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <div className="w-1 h-1 bg-blue-500 rounded-full"></div>
            <span>Simple, navigation-friendly GPS</span>
          </div>
        </div>
      </div>
    </Card>
  );
}

// Simple GPS Map Component - no complex intervals or state management
const SimpleGPSMap: React.FC<{ users: any[]; tasks: any[]; }> = ({ users, tasks }) => {
  const [currentUserIndex, setCurrentUserIndex] = useState(0);

  // Simple user rotation
  useEffect(() => {
    if (!users.length) return;
    
    const interval = setInterval(() => {
      setCurrentUserIndex(prev => (prev + 1) % users.length);
    }, 8000); // 8 seconds
    
    return () => clearInterval(interval);
  }, [users.length]);

  // Simple user positioning
  const positionedUsers = users.map((user, index) => {
    const userTasks = tasks.filter(task => task.assignedTo === user.id && task.status === 'completed');
    const completedTasks = userTasks.length;
    const totalRevenue = userTasks.reduce((sum, task) => sum + (task.salesRevenue || 0), 0);

    const cols = Math.max(5, Math.ceil(Math.sqrt(users.length + 2)));
    const row = Math.floor(index / cols);
    const col = index % cols;
    
    const x = Math.min(10 + (col * (80 / cols)), 90);
    const y = Math.min(15 + (row * 30), 75);

    return {
      ...user,
      x,
      y,
      completedTasks,
      totalRevenue,
      performance: completedTasks * 15 + (totalRevenue > 0 ? 50 : 0)
    };
  });

  const currentUser = positionedUsers[currentUserIndex] || null;

  return (
    <div className="relative h-32 w-full bg-slate-800/50 rounded-lg overflow-hidden border border-gray-600/30">
      {/* GPS Grid Background */}
      <div className="absolute inset-0 opacity-10 dark:opacity-20 pointer-events-none">
        <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <pattern id="simpleGpsGrid" x="0" y="0" width="5" height="5" patternUnits="userSpaceOnUse">
              <path d="M 5 0 L 0 0 0 5" fill="none" stroke="currentColor" strokeWidth="0.2" className="text-gray-400 dark:text-green-500"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#simpleGpsGrid)" />
        </svg>
      </div>

      {/* Simple Routes */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 5 }}>
        <path 
          d="M 5 50 Q 25 30 50 35 Q 75 25 95 30"
          stroke="#10B981" 
          strokeWidth="2" 
          fill="none" 
          opacity="0.4"
        />
        <path 
          d="M 5 50 Q 35 40 70 45 Q 85 35 95 40"
          stroke="#F59E0B" 
          strokeWidth="2" 
          fill="none" 
          opacity="0.4"
        />
        <path 
          d="M 5 50 Q 30 60 95 55"
          stroke="#3B82F6" 
          strokeWidth="2" 
          fill="none" 
          opacity="0.4"
        />
      </svg>

      {/* Team Members */}
      {positionedUsers.map((user, index) => (
        <div
          key={user.id}
          className="absolute transform -translate-x-1/2 -translate-y-1/2 transition-all duration-500 pointer-events-none"
          style={{
            left: `${user.x}%`,
            top: `${user.y}%`,
            zIndex: index === currentUserIndex ? 20 : 10
          }}
        >
          <div className={`relative w-7 h-7 rounded-full border-2 border-white overflow-hidden transition-all duration-500 ${
            index === currentUserIndex ? 'scale-125 shadow-lg' : 'scale-100'
          }`}>
            {user.avatar ? (
              <img 
                src={user.avatar} 
                alt={user.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-bold text-white"
                style={{
                  background: `linear-gradient(135deg, ${
                    user.performance > 100 ? '#10B981' : 
                    user.performance > 50 ? '#F59E0B' : 
                    user.performance > 0 ? '#6366F1' : '#6B7280'
                  }, ${
                    user.performance > 100 ? '#059669' : 
                    user.performance > 50 ? '#D97706' : 
                    user.performance > 0 ? '#4F46E5' : '#374151'
                  })`
                }}>
                {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>
            )}
            
            {user.completedTasks > 0 && (
              <div className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full"></div>
            )}
          </div>

          {index === currentUserIndex && currentUser && (
            <div className="absolute top-8 left-1/2 transform -translate-x-1/2 bg-gray-800 dark:bg-black/90 text-white text-xs px-2 py-1 rounded whitespace-nowrap z-30">
              <div className="font-medium">{currentUser.name}</div>
              <div>Tasks: {currentUser.completedTasks} | ${currentUser.totalRevenue}</div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};