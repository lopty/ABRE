import React from 'react';
import { Target, Star, Clock, TrendingUp, Award } from 'lucide-react';
import { calculatePerformanceScore, getPerformanceGrade, calculateMaxPossibleScore, getSalesTaskDifficulty, getTaskBasePoints } from '@shared/performanceScoring';
import { Task } from '@shared/schema';

interface PerformanceScoreCardProps {
  tasks: Task[];
  title?: string;
  showDetailedBreakdown?: boolean;
}

const PerformanceScoreCard: React.FC<PerformanceScoreCardProps> = ({ 
  tasks, 
  title = "Performance Score",
  showDetailedBreakdown = false 
}) => {
  const score = calculatePerformanceScore(tasks);
  const maxScore = calculateMaxPossibleScore(tasks);
  const grade = getPerformanceGrade(score.totalPoints, maxScore);
  const percentage = maxScore > 0 ? Math.round((score.totalPoints / maxScore) * 100) : 0;

  const salesTasks = tasks.filter(t => t.type === 'Sales' && t.status === 'Completed');
  const operationsTasks = tasks.filter(t => t.type !== 'Sales' && t.status === 'Completed');

  return (
    <div className="monday-card p-6 hover-lift">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-xl font-bold text-white">{title}</h3>
          <p className="text-sm text-gray-400">Balanced performance evaluation</p>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-10 h-10 flex items-center justify-center bg-gradient-to-br from-blue-500 to-purple-500 border-2 border-blue-200" style={{ borderRadius: '0px' }}>
            <Award className="h-5 w-5 text-white" strokeWidth={1.5} />
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-white">{grade}</div>
            <div className="text-sm text-gray-500">{percentage}%</div>
          </div>
        </div>
      </div>

      {/* Score Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 p-4 rounded-xl">
          <div className="flex items-center space-x-2 mb-2">
            <div className="w-6 h-6 flex items-center justify-center bg-gradient-to-br from-blue-500 to-blue-600 border border-blue-200" style={{ borderRadius: '0px' }}>
              <Target className="h-3 w-3 text-white" strokeWidth={1.5} />
            </div>
            <span className="text-sm font-medium text-gray-300">Task Points</span>
          </div>
          <div className="text-xl font-bold text-blue-600">{score.taskPoints}</div>
          <div className="text-xs text-gray-500">Base performance</div>
        </div>

        <div className="bg-gradient-to-r from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 p-4 rounded-xl">
          <div className="flex items-center space-x-2 mb-2">
            <div className="w-6 h-6 flex items-center justify-center bg-gradient-to-br from-yellow-500 to-orange-500 border border-yellow-200" style={{ borderRadius: '0px' }}>
              <Star className="h-3 w-3 text-white" strokeWidth={1.5} />
            </div>
            <span className="text-sm font-medium text-gray-300">Rating Bonus</span>
          </div>
          <div className="text-xl font-bold text-yellow-600">{score.ratingBonus}</div>
          <div className="text-xs text-gray-500">{score.breakdown.averageRating}/5 avg rating</div>
        </div>

        <div className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 p-4 rounded-xl">
          <div className="flex items-center space-x-2 mb-2">
            <div className="w-6 h-6 flex items-center justify-center bg-gradient-to-br from-green-500 to-emerald-500 border border-green-200" style={{ borderRadius: '0px' }}>
              <Clock className="h-3 w-3 text-white" strokeWidth={1.5} />
            </div>
            <span className="text-sm font-medium text-gray-300">Timeliness Bonus</span>
          </div>
          <div className="text-xl font-bold text-green-600">{score.timelinessBonus}</div>
          <div className="text-xs text-gray-500">{score.breakdown.onTimePercentage}% on-time</div>
        </div>
      </div>

      {/* Total Score */}
      <div className="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 p-4 rounded-xl mb-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-medium text-gray-300">Total Score</div>
            <div className="text-2xl font-bold text-purple-600">{score.totalPoints} / {maxScore}</div>
          </div>
          <div className="text-right">
            <div className="text-sm text-gray-500">Performance Grade</div>
            <div className="text-2xl font-bold text-purple-600">{grade}</div>
          </div>
        </div>
      </div>

      {/* Detailed Breakdown */}
      {showDetailedBreakdown && (
        <div className="space-y-4">
          <h4 className="font-semibold text-white">Task Breakdown</h4>
          
          {/* Sales Tasks */}
          {salesTasks.length > 0 && (
            <div className="space-y-2">
              <h5 className="text-sm font-medium text-gray-300">Sales Tasks ({salesTasks.length})</h5>
              {salesTasks.map((task) => {
                const salesAmount = parseFloat(task.salesApproved || '0');
                const difficulty = getSalesTaskDifficulty(salesAmount);
                const basePoints = getTaskBasePoints(task);
                const ratingBonus = task.rating ? task.rating * 3 : 0;
                const timeBonus = task.dueDate && new Date(task.updatedAt || task.createdAt) <= new Date(task.dueDate) ? 15 : 0;
                
                return (
                  <div key={task.id} className="bg-gray-800 p-3 rounded-lg text-sm">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-medium">{task.title}</div>
                        <div className="text-gray-500">
                          {difficulty} Sales • ${salesAmount.toLocaleString()}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-blue-600">{basePoints + ratingBonus + timeBonus} pts</div>
                        <div className="text-xs text-gray-500">
                          {basePoints} + {ratingBonus} + {timeBonus}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Operations Tasks */}
          {operationsTasks.length > 0 && (
            <div className="space-y-2">
              <h5 className="text-sm font-medium text-gray-300">Operations Tasks ({operationsTasks.length})</h5>
              {operationsTasks.slice(0, 5).map((task) => {
                const basePoints = getTaskBasePoints(task);
                const difficulty = task.difficulty || 'Simple';
                const ratingBonus = task.rating ? task.rating * 3 : 0;
                const timeBonus = task.dueDate && new Date(task.updatedAt || task.createdAt) <= new Date(task.dueDate) ? 15 : 0;
                
                return (
                  <div key={task.id} className="bg-gray-800 p-3 rounded-lg text-sm">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-medium">{task.title}</div>
                        <div className="text-gray-500">{difficulty} Operations</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-green-600">{basePoints + ratingBonus + timeBonus} pts</div>
                        <div className="text-xs text-gray-500">
                          {basePoints} + {ratingBonus} + {timeBonus}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              {operationsTasks.length > 5 && (
                <div className="text-xs text-gray-500 text-center">
                  ... and {operationsTasks.length - 5} more operations tasks
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Scoring Legend */}
      <div className="mt-6 p-4 bg-gray-800 rounded-lg">
        <h5 className="text-sm font-medium text-gray-300 mb-2">Scoring System</h5>
        <div className="text-xs text-gray-400 space-y-1">
          <div>• Sales Tasks: Hard: 70pts ($100k+), Medium: 60pts ($50k-99k), Simple: 50pts ($10k-49k)</div>
          <div>• Operations Tasks: Hard: 50pts, Medium: 40pts, Simple: 30pts</div>
          <div>• Rating Bonus: 3 pts per star (max 15 pts)</div>
          <div>• Timeliness Bonus: 15 pts for on-time completion</div>
        </div>
      </div>
    </div>
  );
};

export default PerformanceScoreCard;