import React, { useState, useEffect } from 'react';
import { Navigation, Target, Clock, Filter, User, DollarSign, CheckSquare, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { useApi } from '../../hooks/useApiOptimized';
import { KPIExplanation } from './KPIExplanation';

interface UnifiedGoals {
  id: string;
  targets: {
    tasks: number;
    revenue: number;
    performance: number;
  };
  current: {
    tasks: number;
    revenue: number;
    performance: number;
  };
  duration: number; // days
  startDate: Date;
  endDate: Date;
}

interface GPSSignal {
  id: string;
  source: string;
  memberName: string;
  memberId: string;
  value: number;
  type: string;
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

export function PerformanceGPS({ userRole, onGoalComplete, showInDashboard = false }: PerformanceGPSProps) {
  try {
    const [isSetupMode, setIsSetupMode] = useState(true);
    const [unifiedGoals, setUnifiedGoals] = useState<UnifiedGoals | null>(null);
    const [signals, setSignals] = useState<GPSSignal[]>([]);
    const [activeSignals, setActiveSignals] = useState<GPSSignal[]>([]);
    const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
    const [timeFilter, setTimeFilter] = useState<'today' | 'week' | 'month' | 'year'>('week');
    const [showKPIExplanation, setShowKPIExplanation] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Setup form state
    const [taskTarget, setTaskTarget] = useState('');
    const [revenueTarget, setRevenueTarget] = useState('');
    const [performanceTarget, setPerformanceTarget] = useState('');
    const [duration, setDuration] = useState('30');

    // Fetch real data with error handling
    const { data: users = [], loading: usersLoading, error: usersError } = useApi('/api/users');
    const { data: tasks = [], loading: tasksLoading, error: tasksError } = useApi('/api/tasks');
    const { data: branches = [], loading: branchesLoading, error: branchesError } = useApi('/api/branches');
    const { data: departments = [], loading: departmentsLoading, error: departmentsError } = useApi('/api/departments');

    // Initialize team members from real data with comprehensive error handling
    useEffect(() => {
      try {
        if (users && Array.isArray(users) && users.length > 0) {
          const members: TeamMember[] = users.map((user: any, index: number) => ({
            id: user?.id || `user-${index}`,
            name: user?.name || 'Unknown User',
            role: user?.role || 'Employee',
            department: user?.departmentName || 'General',
            branch: user?.branchName || 'Main',
            x: 20 + (index % 4) * 20, // Distribute across map
            y: 30 + (Math.floor(index / 4) % 3) * 25,
            recentActivity: {
              tasks: Math.floor(Math.random() * 10) + 1,
              sales: Math.floor(Math.random() * 5000) + 1000,
              lastActive: new Date(Date.now() - Math.random() * 24 * 60 * 60 * 1000)
            }
          }));
          setTeamMembers(members);
        }
      } catch (err) {
        console.error('Error initializing team members:', err);
        setError('Failed to load team data');
      }
    }, [users]);

  const createUnifiedGoals = () => {
    if (!taskTarget || !revenueTarget || !performanceTarget || !duration) return;

    const newGoals: UnifiedGoals = {
      id: Date.now().toString(),
      targets: {
        tasks: parseInt(taskTarget),
        revenue: parseInt(revenueTarget),
        performance: parseInt(performanceTarget)
      },
      current: {
        tasks: 0,
        revenue: 0,
        performance: 0
      },
      duration: parseInt(duration),
      startDate: new Date(),
      endDate: new Date(Date.now() + parseInt(duration) * 24 * 60 * 60 * 1000)
    };

    setUnifiedGoals(newGoals);
    setIsSetupMode(false);
    startGPSTracking(newGoals);
    if (onGoalComplete) onGoalComplete();
  };

  const startGPSTracking = (goals: UnifiedGoals) => {
    // Generate signals from real team members
    const interval = setInterval(() => {
      if (Math.random() > 0.6 && teamMembers && Array.isArray(teamMembers) && teamMembers.length > 0) { // 40% chance of new signal
        const randomMember = teamMembers[Math.floor(Math.random() * teamMembers.length)];
        const activityTypes: Array<'task' | 'sale' | 'meeting'> = ['task', 'sale', 'meeting'];
        const activityType = activityTypes[Math.floor(Math.random() * activityTypes.length)];
        
        let taskValue = 0, revenueValue = 0, performanceValue = 0;
        
        if (activityType === 'task') {
          taskValue = Math.floor(Math.random() * 3) + 1;
          performanceValue = taskValue * 5; // 5 points per task
        } else if (activityType === 'sale') {
          revenueValue = Math.floor(Math.random() * 1000) + 200;
          performanceValue = Math.floor(revenueValue / 100); // 10 points per $1000
        } else if (activityType === 'meeting') {
          performanceValue = Math.floor(Math.random() * 5) + 1;
        }

        const newSignal: GPSSignal = {
          id: Date.now().toString() + randomMember.id,
          source: randomMember.department || randomMember.branch || 'Team',
          memberName: randomMember.name,
          memberId: randomMember.id,
          value: taskValue + revenueValue + performanceValue,
          type: activityType === 'task' ? 'tasks' : activityType === 'sale' ? 'revenue' : 'kpi',
          timestamp: new Date(),
          x: randomMember.x,
          y: randomMember.y,
          progress: 0,
          activityType
        };

        setActiveSignals(prev => [...prev, newSignal]);
        
        // Animate signal movement toward target
        setTimeout(() => {
          setActiveSignals(prev => 
            prev.map(s => s.id === newSignal.id ? { ...s, progress: 100 } : s)
          );
          
          // Complete signal and update progress
          setTimeout(() => {
            setActiveSignals(prev => prev.filter(s => s.id !== newSignal.id));
            setSignals(prev => [...prev, newSignal]);
            setGoal(prev => prev ? { ...prev, current: prev.current + newSignal.value } : null);
          }, 2000);
        }, 100);
      }
    }, 2000);

    return () => clearInterval(interval);
  };

  const getActivityIcon = (activityType: 'task' | 'sale' | 'meeting') => {
    switch (activityType) {
      case 'task': return CheckSquare;
      case 'sale': return DollarSign;
      case 'meeting': return User;
      default: return CheckSquare;
    }
  };

  const progressPercentage = goal ? Math.min((goal.current / goal.target) * 100, 100) : 0;
  const daysRemaining = goal ? Math.max(0, Math.ceil((goal.endDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000))) : 0;
  const eta = goal && goal.current > 0 ? Math.ceil((goal.target - goal.current) / (goal.current / (goal.duration - daysRemaining))) : 0;

    // Show error state if there are API errors
    if (usersError || tasksError || branchesError || departmentsError || error) {
      return (
        <Card className={`p-4 ${showInDashboard ? 'bg-card border' : 'bg-card'}`}>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-red-600 flex items-center justify-center">
              <Navigation className="h-3 w-3 text-white" />
            </div>
            <div>
              <h3 className="font-medium text-white">Performance GPS</h3>
              <p className="text-xs text-red-600 dark:text-red-400">Unable to load data</p>
            </div>
          </div>
        </Card>
      );
    }

    // Show loading state if data is still loading
    if (usersLoading || tasksLoading || branchesLoading || departmentsLoading) {
      return (
        <Card className={`p-4 ${showInDashboard ? 'bg-card border' : 'bg-card'}`}>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-blue-600 flex items-center justify-center animate-pulse">
              <Navigation className="h-3 w-3 text-white" />
            </div>
            <div>
              <h3 className="font-medium text-white">Performance GPS</h3>
              <p className="text-xs text-gray-400">Loading team data...</p>
            </div>
          </div>
        </Card>
      );
    }

  if (isSetupMode) {
    return (
      <Card className={`p-4 ${showInDashboard ? 'bg-card border' : 'bg-card border-2 border-dashed border-gray-700'}`}>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 bg-blue-600 flex items-center justify-center">
            <Navigation className="h-4 w-4 text-white" />
          </div>
          <div>
            <h3 className="font-medium text-white">Performance GPS</h3>
            <p className="text-sm text-gray-400">Set team destination</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="text-sm text-gray-700 dark:text-gray-300 mb-1 block">Goal</label>
            <Select value={goalType} onValueChange={(value: any) => setGoalType(value)}>
              <SelectTrigger className="h-8 bg-gray-800 border border-gray-700">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-gray-800 border border-gray-700">
                <SelectItem value="tasks">Tasks Completed</SelectItem>
                <SelectItem value="revenue">Revenue Generated</SelectItem>
                <SelectItem value="kpi">
                  <div className="flex items-center gap-2">
                    Performance Score
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowKPIExplanation(true);
                      }}
                      className="text-blue-500 hover:text-blue-600"
                    >
                      <Info className="h-3 w-3" />
                    </button>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-sm text-gray-700 dark:text-gray-300 mb-1 block">Target</label>
            <Input
              type="number"
              value={targetValue}
              onChange={(e) => setTargetValue(e.target.value)}
              placeholder="Value"
              className="h-8 bg-gray-800 border border-gray-700"
            />
          </div>

          <div>
            <label className="text-sm text-gray-700 dark:text-gray-300 mb-1 block">Period</label>
            <Select value={duration} onValueChange={setDuration}>
              <SelectTrigger className="h-8 bg-gray-800 border border-gray-700">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-gray-800 border border-gray-700">
                <SelectItem value="7">1 Week</SelectItem>
                <SelectItem value="14">2 Weeks</SelectItem>
                <SelectItem value="30">1 Month</SelectItem>
                <SelectItem value="365">1 Year</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button onClick={createGoal} className="w-full mt-3 h-8 bg-gray-800 hover:bg-gray-900 text-white border border-gray-700">
          <Target className="h-3 w-3 mr-2" />
          Start Tracking
        </Button>
      </Card>
    );
  }

  return (
    <>
    <Card className={`p-4 ${showInDashboard ? 'bg-card border' : 'bg-gradient-to-br from-slate-900 to-gray-900'} relative overflow-hidden shadow-sm`}>
      {/* Subtle Grid Background */}
      <div className="absolute inset-0 opacity-20">
        <svg width="100%" height="100%" viewBox="0 0 400 300">
          <defs>
            <pattern id="grid" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeWidth="0.5"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>

      {/* Enhanced Header with Controls */}
      <div className="flex items-center justify-between mb-4 relative z-10">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse opacity-60"></div>
            <span className="text-xs font-medium text-gray-700 dark:text-gray-300">Live Tracking</span>
          </div>
          <div className="w-px h-4 bg-gray-300 dark:bg-gray-600"></div>
          <div>
            <h3 className={`font-medium ${showInDashboard ? 'text-white' : 'text-white'}`}>
              Performance GPS
            </h3>
            <p className={`text-xs ${showInDashboard ? 'text-gray-400' : 'text-gray-300'}`}>
              {goal?.type === 'tasks' ? 'Tasks' : goal?.type === 'revenue' ? 'Revenue' : 'Performance'} Target
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Select value={timeFilter} onValueChange={(value: any) => setTimeFilter(value)}>
            <SelectTrigger className="h-8 w-24 text-xs bg-gray-800 border border-gray-700">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-gray-800 border border-gray-700">
              <SelectItem value="today" className="text-xs">Today</SelectItem>
              <SelectItem value="week" className="text-xs">Week</SelectItem>
              <SelectItem value="month" className="text-xs">Month</SelectItem>
              <SelectItem value="year" className="text-xs">Year</SelectItem>
            </SelectContent>
          </Select>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => setIsSetupMode(true)}
            className={`h-8 px-3 text-xs ${showInDashboard ? 'hover:bg-gray-800' : 'text-white hover:bg-white/10'}`}
          >
            Reset
          </Button>
        </div>
      </div>

      {/* GPS Route Visualization */}
      <div className={`relative h-32 mb-4 ${showInDashboard ? 'bg-gray-800/30' : 'bg-blue-800/30'} overflow-hidden`}>
        {/* Route Path */}
        <svg className="absolute inset-0 w-full h-full">
          <path
            d="M 20 100 Q 150 60 250 80 T 360 40"
            stroke={showInDashboard ? "rgba(59, 130, 246, 0.4)" : "rgba(59, 130, 246, 0.6)"}
            strokeWidth="2"
            fill="none"
            strokeDasharray="6,3"
          />
        </svg>

        {/* Team Members as Profile Avatars */}
        {teamMembers && Array.isArray(teamMembers) && teamMembers.slice(0, 8).map((member, index) => (
          <div
            key={member.id}
            className="absolute flex items-center justify-center group"
            style={{ left: `${member.x}%`, top: `${member.y}%` }}
          >
            <div className="relative">
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 bg-opacity-70 flex items-center justify-center text-white text-xs font-medium shadow-lg border-2 border-white dark:border-gray-800">
                {member.name.charAt(0).toUpperCase()}
              </div>
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-white dark:border-gray-800 opacity-80"></div>
              <div className="absolute -top-10 left-1/2 transform -translate-x-1/2 bg-black/90 text-white text-xs px-2 py-1 rounded-md opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap z-20 shadow-lg">
                <div className="font-medium">{member.name}</div>
                <div className="text-gray-300">{member.role}</div>
                <div className="text-green-400">Active now</div>
              </div>
            </div>
          </div>
        ))}

        {/* Destination Target */}
        <div className="absolute right-4 top-3 flex items-center gap-2">
          <div className="flex items-center gap-1 bg-red-500/20 px-2 py-1 rounded-md">
            <div className="w-2 h-2 bg-red-500 rounded-full"></div>
            <span className={`text-xs font-medium ${showInDashboard ? 'text-red-600 dark:text-red-400' : 'text-red-300'}`}>
              {goal?.target?.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Current Progress Indicator */}
        <div 
          className="absolute bottom-3 transition-all duration-1000 ease-out"
          style={{ left: `${Math.min(progressPercentage * 0.75, 75)}%` }}
        >
          <div className="flex items-center gap-1 bg-green-500/20 px-2 py-1 rounded-md">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className={`text-xs font-medium ${showInDashboard ? 'text-green-600 dark:text-green-400' : 'text-green-300'}`}>
              {goal?.current?.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Active Signals from Members */}
        {activeSignals && Array.isArray(activeSignals) && activeSignals.map((signal) => {
          const ActivityIcon = getActivityIcon(signal.activityType);
          return (
            <div
              key={signal.id}
              className="absolute transition-all duration-2000 flex items-center justify-center"
              style={{
                left: `${signal.x + (signal.progress * 0.5)}%`,
                top: `${signal.y - (signal.progress * 0.3)}%`,
                transform: `scale(${1 + signal.progress * 0.01})`
              }}
            >
              <div className="w-4 h-4 bg-yellow-400 flex items-center justify-center shadow-sm relative group">
                <ActivityIcon className="w-2 h-2 text-yellow-900" />
                <div className="absolute -top-6 left-1/2 transform -translate-x-1/2 bg-black/80 text-white text-xs px-1 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                  {signal.memberName}: +{signal.value}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 relative z-10">
        <div className="text-center">
          <div className={`text-lg font-semibold ${showInDashboard ? 'text-green-600 dark:text-green-400' : 'text-green-400'}`}>
            {progressPercentage.toFixed(0)}%
          </div>
          <div className={`text-xs ${showInDashboard ? 'text-gray-400' : 'text-blue-200'}`}>
            Progress
          </div>
        </div>
        <div className="text-center">
          <div className={`text-lg font-semibold ${showInDashboard ? 'text-orange-600 dark:text-orange-400' : 'text-yellow-400'}`}>
            {daysRemaining}
          </div>
          <div className={`text-xs ${showInDashboard ? 'text-gray-400' : 'text-blue-200'}`}>
            Days Left
          </div>
        </div>
        <div className="text-center">
          <div className={`text-lg font-semibold ${showInDashboard ? 'text-blue-600 dark:text-blue-400' : 'text-blue-400'}`}>
            {eta || '--'}
          </div>
          <div className={`text-xs ${showInDashboard ? 'text-gray-400' : 'text-blue-200'}`}>
            ETA (days)
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className={`mt-3 ${showInDashboard ? 'bg-gray-700 dark:bg-gray-700' : 'bg-blue-800/30'} h-2 overflow-hidden`}>
        <div 
          className={`h-full ${showInDashboard ? 'bg-gradient-to-r from-green-500 to-blue-500' : 'bg-gradient-to-r from-green-400 to-blue-400'} transition-all duration-1000`}
          style={{ width: `${progressPercentage}%` }}
        />
      </div>

      {/* Recent Activity */}
      {showInDashboard && signals && Array.isArray(signals) && signals.length > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-800">
          <p className="text-xs text-gray-400 mb-2">Recent Activity</p>
          <div className="space-y-1">
            {signals && Array.isArray(signals) && signals.slice(-3).map((signal) => {
              const ActivityIcon = getActivityIcon(signal.activityType);
              return (
                <div key={signal.id} className="flex items-center gap-2 text-xs">
                  <ActivityIcon className="w-3 h-3 text-gray-500" />
                  <span className="text-gray-700 dark:text-gray-300">
                    {signal.memberName}: +{signal.value} {signal.type}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
    <KPIExplanation 
      isVisible={showKPIExplanation} 
      onClose={() => setShowKPIExplanation(false)} 
    />
  </>
  );
  } catch (componentError) {
    console.error('PerformanceGPS component error:', componentError);
    return (
      <Card className={`p-4 ${showInDashboard ? 'bg-card border' : 'bg-card'}`}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-red-600 flex items-center justify-center">
            <Navigation className="h-3 w-3 text-white" />
          </div>
          <div>
            <h3 className="font-medium text-white">Performance GPS</h3>
            <p className="text-xs text-red-600 dark:text-red-400">Component error occurred</p>
          </div>
        </div>
      </Card>
    );
  }
}