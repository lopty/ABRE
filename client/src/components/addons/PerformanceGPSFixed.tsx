import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { useApi } from '../../hooks/useApiOptimized';
import { KPIExplanation } from './KPIExplanation';

interface UnifiedGoals {
  id: string;
  targets: { tasks: number; revenue: number; performance: number; };
  current: { tasks: number; revenue: number; performance: number; };
  duration: number;
  startDate: Date;
  endDate: Date;
}

interface PerformanceGPSProps {
  userRole: 'Admin' | 'Branch Manager' | 'Coordinator';
  showInDashboard?: boolean;
}

export function PerformanceGPSFixed({ userRole, showInDashboard = false }: PerformanceGPSProps) {
  const [isSetupMode, setIsSetupMode] = useState(true);
  const [unifiedGoals, setUnifiedGoals] = useState<UnifiedGoals | null>(null);
  const [showKPIExplanation, setShowKPIExplanation] = useState(false);

  // Setup form state
  const [taskTarget, setTaskTarget] = useState('50');
  const [revenueTarget, setRevenueTarget] = useState('10000');
  const [performanceTarget, setPerformanceTarget] = useState('500');
  const [duration, setDuration] = useState('30');
  const [timeFilter, setTimeFilter] = useState<'week' | 'month' | 'quarter' | 'year'>('week');

  // Fetch real platform data with null safety
  const { data: users } = useApi('/api/users');
  const { data: tasks } = useApi('/api/tasks');
  
  // Ensure arrays are always defined
  const safeUsers = Array.isArray(users) ? users : [];
  const safeTasks = Array.isArray(tasks) ? tasks : [];

  // Load saved goals on component mount
  useEffect(() => {
    const savedGoals = localStorage.getItem('performance-gps-goals');
    if (savedGoals) {
      try {
        const parsed = JSON.parse(savedGoals);
        setUnifiedGoals(parsed);
        setIsSetupMode(false);
      } catch (err) {
        localStorage.removeItem('performance-gps-goals');
      }
    }
  }, []);

  // FIXED: Remove dependency cycle - compute progress without depending on state that gets updated
  const computeCurrentProgress = useCallback(() => {
    if (!unifiedGoals || !safeTasks.length) return { tasks: 0, revenue: 0, performance: 0 };
    
    const startDate = new Date(unifiedGoals.startDate);
    
    // Single pass through tasks for all calculations
    let completedTaskCount = 0;
    let totalRevenue = 0;
    
    for (const task of safeTasks) {
      if (task.status === 'completed') {
        const completedDate = task.completedAt ? new Date(task.completedAt) : null;
        if (completedDate && completedDate >= startDate) {
          completedTaskCount++;
          totalRevenue += task.salesRevenue || 0;
        }
      }
    }
    
    const performanceScore = completedTaskCount * 15 + (totalRevenue > 0 ? 50 : 0);
    
    return {
      tasks: completedTaskCount,
      revenue: totalRevenue,
      performance: performanceScore
    };
  }, [unifiedGoals, safeTasks]);

  // Current progress without dependency cycle
  const currentProgress = computeCurrentProgress();

  // FIXED: Break dependency cycle - interval updates goals without depending on computed value
  useEffect(() => {
    if (!unifiedGoals || isSetupMode) return;
    
    const updateGoals = () => {
      // Compute fresh progress inside the interval - no dependency cycle!
      const freshProgress = computeCurrentProgress();
      setUnifiedGoals(prev => prev ? { ...prev, current: freshProgress } : null);
    };
    
    // Initial update
    updateGoals();
    
    // Longer interval to reduce render pressure
    const interval = setInterval(updateGoals, 30000); // 30 seconds
    return () => clearInterval(interval);
  }, [unifiedGoals?.id, isSetupMode, computeCurrentProgress]); // Only depend on stable values

  // Create goals and add sample tasks to platform
  const createUnifiedGoals = useCallback(async () => {
    try {
      if (!taskTarget || !revenueTarget || !performanceTarget || !duration) return;

      const startDate = new Date();
      const endDate = new Date(startDate.getTime() + parseInt(duration) * 24 * 60 * 60 * 1000);
      
      const newGoals: UnifiedGoals = {
        id: Date.now().toString(),
        targets: {
          tasks: parseInt(taskTarget),
          revenue: parseInt(revenueTarget),
          performance: parseInt(performanceTarget)
        },
        current: currentProgress,
        duration: parseInt(duration),
        startDate,
        endDate
      };

      // Save goals to localStorage for persistence
      localStorage.setItem('performance-gps-goals', JSON.stringify(newGoals));
      setUnifiedGoals(newGoals);
      setIsSetupMode(false);
    } catch (error) {
      console.error('Error creating goals:', error);
    }
  }, [taskTarget, revenueTarget, performanceTarget, duration, currentProgress]);

  const getProgressPercentage = useCallback((current: number, target: number): number => {
    if (target === 0) return 0;
    return Math.min((current / target) * 100, 100);
  }, []);

  const resetGoals = useCallback(() => {
    localStorage.removeItem('performance-gps-goals');
    setUnifiedGoals(null);
    setIsSetupMode(true);
  }, []);

  // Calculate days left efficiently
  const daysLeft = useMemo(() => {
    if (!unifiedGoals) return 0;
    const now = new Date();
    const endDate = new Date(unifiedGoals.endDate);
    const timeDiff = endDate.getTime() - now.getTime();
    return Math.max(0, Math.ceil(timeDiff / (1000 * 3600 * 24)));
  }, [unifiedGoals]);

  if (isSetupMode) {
    return (
      <Card className="p-4 border border-gray-600 bg-gray-800">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
            <Target className="w-4 h-4 text-purple-400" />
          </div>
          <div>
            <h3 className="font-semibold text-white">Performance GPS</h3>
            <p className="text-sm text-gray-400">Real-time goal tracking</p>
          </div>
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

        <Button onClick={createUnifiedGoals} className="w-full">
          Start GPS Tracking
        </Button>
      </Card>
    );
  }

  return (
    <>
      <Card className="p-4 border border-gray-600 bg-gray-800 relative overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between mb-4 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
              <Target className="w-4 h-4 text-purple-400" />
            </div>
            <div>
              <h3 className="font-semibold text-white">Performance GPS</h3>
              <p className="text-xs text-gray-400">Live tracking active</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setShowKPIExplanation(true)}
              className="text-xs"
            >
              Info
            </Button>
            <Button variant="ghost" size="sm" onClick={resetGoals} className="text-xs">
              Reset
            </Button>
          </div>
        </div>

        {/* Progress Overview */}
        <div className="grid grid-cols-3 gap-3 mb-4 relative z-10">
          <div className="text-center">
            <div className="text-lg font-bold text-green-600 dark:text-green-400">
              {unifiedGoals?.current.tasks || 0}
            </div>
            <div className="text-xs text-gray-400">
              Tasks ({getProgressPercentage(unifiedGoals?.current.tasks || 0, unifiedGoals?.targets.tasks || 1).toFixed(0)}%)
            </div>
            <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-1.5 mt-1">
              <div 
                className="bg-green-500 h-1.5 rounded-full transition-all duration-300"
                style={{ width: `${getProgressPercentage(unifiedGoals?.current.tasks || 0, unifiedGoals?.targets.tasks || 1)}%` }}
              />
            </div>
          </div>
          <div className="text-center">
            <div className="text-lg font-bold text-yellow-600 dark:text-yellow-400">
              ${(unifiedGoals?.current.revenue || 0).toLocaleString()}
            </div>
            <div className="text-xs text-gray-400">
              Revenue ({getProgressPercentage(unifiedGoals?.current.revenue || 0, unifiedGoals?.targets.revenue || 1).toFixed(0)}%)
            </div>
            <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-1.5 mt-1">
              <div 
                className="bg-yellow-500 h-1.5 rounded-full transition-all duration-300"
                style={{ width: `${getProgressPercentage(unifiedGoals?.current.revenue || 0, unifiedGoals?.targets.revenue || 1)}%` }}
              />
            </div>
          </div>
          <div className="text-center">
            <div className="text-lg font-bold text-blue-600 dark:text-blue-400">
              {unifiedGoals?.current.performance || 0}
            </div>
            <div className="text-xs text-gray-400">
              Score ({getProgressPercentage(unifiedGoals?.current.performance || 0, unifiedGoals?.targets.performance || 1).toFixed(0)}%)
            </div>
            <div className="w-full bg-gray-700 dark:bg-gray-700 rounded-full h-1.5 mt-1">
              <div 
                className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
                style={{ width: `${getProgressPercentage(unifiedGoals?.current.performance || 0, unifiedGoals?.targets.performance || 1)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Time Status */}
        <div className="flex items-center justify-between text-xs text-gray-400 mb-2 relative z-10">
          <span>{daysLeft} Days Left</span>
          <span>Platform Data</span>
        </div>

        {/* Optimized GPS Map Area */}
        <OptimizedGPSMap 
          users={safeUsers}
          tasks={safeTasks}
          unifiedGoals={unifiedGoals}
          getProgressPercentage={getProgressPercentage}
        />

        {/* Recent Activity */}
        <div className="relative z-10">
          <h4 className="text-sm font-medium text-gray-300 mb-2">Platform Sync</h4>
          <div className="space-y-0.5 max-h-12 overflow-y-auto">
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <div className="w-1 h-1 bg-green-500 rounded-full"></div>
              <span>Syncing with tasks: {safeTasks.length} total</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <div className="w-1 h-1 bg-blue-500 rounded-full"></div>
              <span>Optimized performance</span>
            </div>
          </div>
        </div>
      </Card>
      
      {showKPIExplanation && (
        <KPIExplanation isVisible={showKPIExplanation} onClose={() => setShowKPIExplanation(false)} />
      )}
    </>
  );
}

// Optimized GPS Map Component - No heavy intervals
interface OptimizedGPSMapProps {
  users: any[];
  tasks: any[];
  unifiedGoals: UnifiedGoals | null;
  getProgressPercentage: (current: number, target: number) => number;
}

const OptimizedGPSMap: React.FC<OptimizedGPSMapProps> = ({ users, tasks, unifiedGoals, getProgressPercentage }) => {
  const [currentUserIndex, setCurrentUserIndex] = useState(0);
  const [floatingElements, setFloatingElements] = useState<any[]>([]);

  // Optimized user positioning with memoization
  const positionedUsers = useMemo(() => {
    if (!users.length) return [];
    
    return users.map((user, index) => {
      // Single pass calculation
      const userTasks = tasks.filter(task => task.assignedTo === user.id && task.status === 'completed');
      const completedTasks = userTasks.length;
      const totalRevenue = userTasks.reduce((sum, task) => sum + (task.salesRevenue || 0), 0);

      // Optimized positioning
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
  }, [users, tasks]);

  // FIXED: User rotation with stable dependency
  useEffect(() => {
    if (!positionedUsers.length) return;
    
    const interval = setInterval(() => {
      setCurrentUserIndex(prev => (prev + 1) % positionedUsers.length);
    }, 8000); // 8 seconds - balanced performance
    
    return () => clearInterval(interval);
  }, [positionedUsers.length]);

  // FIXED: Optimized floating elements - less frequent updates
  useEffect(() => {
    const generateElements = () => {
      const elements = [];
      
      // Even less frequent element generation
      if (Math.random() > 0.9) {
        elements.push({
          type: 'revenue',
          x: Math.random() * 70 + 15,
          y: Math.random() * 50 + 25,
          value: `$${Math.floor(Math.random() * 500) + 100}`,
          id: Date.now()
        });
      }
      
      setFloatingElements(elements);
    };

    generateElements();
    const interval = setInterval(generateElements, 15000); // 15 seconds - reduced frequency
    return () => clearInterval(interval);
  }, []);

  const currentUser = positionedUsers[currentUserIndex] || null;

  return (
    <div className="relative h-32 w-full bg-slate-800/50 rounded-lg overflow-hidden border border-gray-600/30 mb-3">
      {/* GPS Grid Background */}
      <div className="absolute inset-0 opacity-10 dark:opacity-20 pointer-events-none">
        <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <pattern id="gpsGrid" x="0" y="0" width="5" height="5" patternUnits="userSpaceOnUse">
              <path d="M 5 0 L 0 0 0 5" fill="none" stroke="currentColor" strokeWidth="0.2" className="text-gray-400 dark:text-green-500"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#gpsGrid)" />
        </svg>
      </div>

      {/* Progress Routes */}
      {unifiedGoals && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 5 }}>
          <path 
            d={`M 5 50 Q 25 ${Math.max(20, 50 - (getProgressPercentage(unifiedGoals.current.tasks || 0, unifiedGoals.targets.tasks || 1) * 0.3))} 50 ${Math.max(15, 50 - (getProgressPercentage(unifiedGoals.current.tasks || 0, unifiedGoals.targets.tasks || 1) * 0.4))}`}
            stroke="#10B981" 
            strokeWidth="2" 
            fill="none" 
            opacity="0.4"
          />
          <path 
            d={`M 5 50 Q 35 ${Math.max(20, 50 - (getProgressPercentage(unifiedGoals.current.revenue || 0, unifiedGoals.targets.revenue || 1) * 0.25))} 70 ${Math.max(15, 50 - (getProgressPercentage(unifiedGoals.current.revenue || 0, unifiedGoals.targets.revenue || 1) * 0.35))}`}
            stroke="#F59E0B" 
            strokeWidth="2" 
            fill="none" 
            opacity="0.4"
          />
          <path 
            d={`M 5 50 Q 30 ${Math.max(20, 50 - (getProgressPercentage(unifiedGoals.current.performance || 0, unifiedGoals.targets.performance || 1) * 0.35))} 95 ${Math.max(15, 50 - (getProgressPercentage(unifiedGoals.current.performance || 0, unifiedGoals.targets.performance || 1) * 0.45))}`}
            stroke="#3B82F6" 
            strokeWidth="2" 
            fill="none" 
            opacity="0.4"
          />
        </svg>
      )}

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

      {/* Floating Elements */}
      {floatingElements.map((element) => (
        <div
          key={element.id}
          className="absolute text-xs font-bold text-green-400 pointer-events-none animate-bounce"
          style={{
            left: `${element.x}%`,
            top: `${element.y}%`,
            zIndex: 15
          }}
        >
          {element.value}
        </div>
      ))}
    </div>
  );
};