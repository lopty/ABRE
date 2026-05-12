import React, { useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import { 
  Award, 
  Trophy, 
  Target, 
  Zap, 
  TrendingUp, 
  CheckSquare, 
  Star, 
  Medal,
  Calendar,
  Settings,
  X
} from 'lucide-react';
import PremiumIcon from './PremiumIcon';

interface Achievement {
  id: string;
  type: 'task_completion' | 'streak' | 'rating' | 'challenge' | 'points' | 'milestone';
  title: string;
  description: string;
  icon: React.ReactNode;
  value: string | number;
  progress?: number;
  maxProgress?: number;
  earnedAt?: Date;
  isNew?: boolean;
  color: string;
}

const AchievementsWidget: React.FC = () => {
  const { user } = useAuth();
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [widgetSettings, setWidgetSettings] = useState({
    showRecentAchievements: true,
    showProgress: true,
    showStreak: true,
    showChallenges: true,
    maxItems: 6
  });

  const { data: tasks } = useApi('/api/tasks');
  const { data: userChallenges } = useApi('/api/user-challenges');
  const { data: userPointsData } = useApi('/api/user-points');
  const { data: gameScores } = useApi('/api/game-scores');

  const totalPoints = userPointsData?.totalPoints || 0;

  // Calculate user achievements
  const calculateAchievements = (): Achievement[] => {
    const achievements: Achievement[] = [];
    
    if (!tasks || !user) return achievements;

    const userTasks = tasks.filter((task: any) => task.assigneeId === user.id);
    const completedTasks = userTasks.filter((task: any) => task.status === 'completed');
    const highRatedTasks = completedTasks.filter((task: any) => (task.rating || 0) >= 4);
    
    // Task completion achievements
    if (completedTasks.length >= 10) {
      achievements.push({
        id: 'task-master',
        type: 'task_completion',
        title: 'Task Master',
        description: `Completed ${completedTasks.length} tasks`,
        icon: <CheckSquare className="h-5 w-5" />,
        value: completedTasks.length,
        earnedAt: new Date(),
        color: 'text-blue-500'
      });
    }

    // High rating achievement
    if (highRatedTasks.length >= 5) {
      achievements.push({
        id: 'quality-star',
        type: 'rating',
        title: 'Quality Star',
        description: `${highRatedTasks.length} tasks rated 4+ stars`,
        icon: <Star className="h-5 w-5" />,
        value: `${highRatedTasks.length} high-rated`,
        earnedAt: new Date(),
        color: 'text-yellow-500'
      });
    }

    // Points achievement
    if (totalPoints >= 100) {
      achievements.push({
        id: 'point-collector',
        type: 'points',
        title: 'Point Collector',
        description: `Earned ${totalPoints} points`,
        icon: <Zap className="h-5 w-5" />,
        value: `${totalPoints} pts`,
        earnedAt: new Date(),
        color: 'text-purple-500'
      });
    }

    // Challenge achievements
    if (userChallenges?.length > 0) {
      const activeChallenges = userChallenges.filter((uc: any) => uc.status === 'active');
      const completedChallenges = userChallenges.filter((uc: any) => uc.status === 'completed');
      
      if (completedChallenges.length > 0) {
        achievements.push({
          id: 'challenge-winner',
          type: 'challenge',
          title: 'Challenge Winner',
          description: `Completed ${completedChallenges.length} challenges`,
          icon: <Trophy className="h-5 w-5" />,
          value: `${completedChallenges.length} completed`,
          earnedAt: new Date(),
          color: 'text-green-500'
        });
      }

      if (activeChallenges.length > 0) {
        achievements.push({
          id: 'challenge-active',
          type: 'challenge',
          title: 'Challenge Active',
          description: `${activeChallenges.length} ongoing challenges`,
          icon: <Target className="h-5 w-5" />,
          value: `${activeChallenges.length} active`,
          progress: activeChallenges.reduce((sum: number, uc: any) => sum + (uc.progress || 0), 0),
          maxProgress: activeChallenges.length * 100,
          color: 'text-orange-500'
        });
      }
    }

    // Streak achievement (simplified - based on recent task completions)
    const recentTasks = completedTasks.filter((task: any) => {
      const completedDate = new Date(task.updatedAt);
      const daysDiff = (new Date().getTime() - completedDate.getTime()) / (1000 * 3600 * 24);
      return daysDiff <= 7;
    });

    if (recentTasks.length >= 3) {
      achievements.push({
        id: 'weekly-streak',
        type: 'streak',
        title: 'Weekly Streak',
        description: `${recentTasks.length} tasks completed this week`,
        icon: <TrendingUp className="h-5 w-5" />,
        value: `${recentTasks.length} this week`,
        earnedAt: new Date(),
        color: 'text-red-500'
      });
    }

    // Game achievements
    if (gameScores?.length > 0) {
      const bestScore = Math.max(...gameScores.map((score: any) => score.score));
      if (bestScore >= 1000) {
        achievements.push({
          id: 'game-master',
          type: 'milestone',
          title: 'Game Master',
          description: `High score: ${bestScore}`,
          icon: <Medal className="h-5 w-5" />,
          value: `${bestScore} pts`,
          earnedAt: new Date(),
          color: 'text-indigo-500'
        });
      }
    }

    return achievements.slice(0, widgetSettings.maxItems);
  };

  const achievements = calculateAchievements();
  
  const getProgressPercentage = (achievement: Achievement) => {
    if (!achievement.progress || !achievement.maxProgress) return 100;
    return Math.min((achievement.progress / achievement.maxProgress) * 100, 100);
  };

  return (
    <div className="bg-gray-900 border border-gray-700 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-700 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-gradient-to-br from-purple-500 to-indigo-600 text-white">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">Personal Achievements</h3>
            <p className="text-sm text-gray-400">Your recent accomplishments</p>
          </div>
        </div>
        
        <button
          onClick={() => setIsCustomizing(true)}
          className="p-2 text-gray-400 hover:text-gray-300 transition-colors"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>

      <div className="p-6">
        {achievements.length === 0 ? (
          <div className="text-center py-8">
            <Award className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
            <h4 className="text-lg font-medium text-white mb-2">No Achievements Yet</h4>
            <p className="text-gray-400">Complete tasks and challenges to earn your first achievements!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {achievements.map((achievement) => (
              <div
                key={achievement.id}
                className={`relative p-4 border border-gray-700 bg-gradient-to-br from-gray-50 to-white dark:from-gray-800 dark:to-gray-900 hover:shadow-md transition-all duration-200 ${
                  achievement.isNew ? 'ring-2 ring-purple-500 ring-opacity-50' : ''
                }`}
              >
                {achievement.isNew && (
                  <div className="absolute -top-2 -right-2 w-4 h-4 bg-purple-500 rounded-full animate-pulse" />
                )}
                
                <div className="flex items-start space-x-3">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center bg-gradient-to-br from-purple-500 to-purple-600 shadow-lg">
                    {React.cloneElement(achievement.icon as React.ReactElement, { 
                      className: "h-5 w-5 text-white", 
                      strokeWidth: 1.5 
                    })}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-white text-sm">
                      {achievement.title}
                    </h4>
                    <p className="text-xs text-gray-400 mt-1">
                      {achievement.description}
                    </p>
                    
                    <div className="flex items-center justify-between mt-2">
                      <span className={`text-sm font-medium ${achievement.color}`}>
                        {achievement.value}
                      </span>
                      
                      {achievement.earnedAt && (
                        <span className="text-xs text-gray-500">
                          {achievement.earnedAt.toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    
                    {achievement.progress !== undefined && achievement.maxProgress && (
                      <div className="mt-2">
                        <div className="w-full bg-gray-700 dark:bg-gray-700 h-1.5">
                          <div
                            className={`h-1.5 bg-gradient-to-r from-purple-500 to-indigo-600 transition-all duration-300`}
                            style={{ width: `${getProgressPercentage(achievement)}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-500 mt-1 block">
                          {achievement.progress}/{achievement.maxProgress}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        
        {achievements.length > 0 && (
          <div className="mt-6 text-center">
            <button className="text-sm text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 font-medium">
              View All Achievements
            </button>
          </div>
        )}
      </div>

      {/* Customization Modal */}
      {isCustomizing && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center z-50 py-8 px-4 overflow-y-auto">
          <div className="bg-gray-800 p-6 max-w-md w-full h-fit">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Customize Widget</h3>
              <button
                onClick={() => setIsCustomizing(false)}
                className="text-gray-400 hover:text-gray-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-300">
                  Show Recent Achievements
                </label>
                <input
                  type="checkbox"
                  checked={widgetSettings.showRecentAchievements}
                  onChange={(e) => setWidgetSettings({
                    ...widgetSettings,
                    showRecentAchievements: e.target.checked
                  })}
                  className="h-4 w-4 text-purple-600 border-gray-300 focus:ring-purple-500"
                />
              </div>
              
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-300">
                  Show Progress Bars
                </label>
                <input
                  type="checkbox"
                  checked={widgetSettings.showProgress}
                  onChange={(e) => setWidgetSettings({
                    ...widgetSettings,
                    showProgress: e.target.checked
                  })}
                  className="h-4 w-4 text-purple-600 border-gray-300 focus:ring-purple-500"
                />
              </div>
              
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-300">
                  Show Challenges
                </label>
                <input
                  type="checkbox"
                  checked={widgetSettings.showChallenges}
                  onChange={(e) => setWidgetSettings({
                    ...widgetSettings,
                    showChallenges: e.target.checked
                  })}
                  className="h-4 w-4 text-purple-600 border-gray-300 focus:ring-purple-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Maximum Items: {widgetSettings.maxItems}
                </label>
                <input
                  type="range"
                  min="3"
                  max="12"
                  value={widgetSettings.maxItems}
                  onChange={(e) => setWidgetSettings({
                    ...widgetSettings,
                    maxItems: parseInt(e.target.value)
                  })}
                  className="w-full h-2 bg-gray-700 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer"
                />
              </div>
            </div>
            
            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => setIsCustomizing(false)}
                className="px-4 py-2 text-sm text-gray-300 border border-gray-600 hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => setIsCustomizing(false)}
                className="px-4 py-2 text-sm bg-purple-600 text-white hover:bg-purple-700 transition-colors"
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AchievementsWidget;