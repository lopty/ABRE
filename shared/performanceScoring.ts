import { Task } from './schema';

export interface PerformanceScore {
  totalPoints: number;
  taskPoints: number;
  ratingBonus: number;
  timelinessBonus: number;
  breakdown: {
    salesTasks: number;
    operationsTasks: number;
    averageRating: number;
    onTimePercentage: number;
  };
}

export function calculatePerformanceScore(tasks: Task[]): PerformanceScore {
  let totalTaskPoints = 0;
  let totalRatingBonus = 0;
  let totalTimelinessBonus = 0;
  let salesTaskCount = 0;
  let operationsTaskCount = 0;
  let totalRating = 0;
  let ratedTaskCount = 0;
  let onTimeTasks = 0;
  let completedTasks = 0;

  for (const task of tasks) {
    if (task.status !== 'Completed') continue;
    
    completedTasks++;
    let taskPoints = 0;
    
    // Calculate base task points using hybrid approach
    if (task.type === 'Sales') {
      salesTaskCount++;
      const salesAmount = parseFloat(task.salesApproved || '0');
      
      if (salesAmount >= 100000) {
        // Hard sales task
        taskPoints = 70;
      } else if (salesAmount >= 50000) {
        // Medium sales task  
        taskPoints = 60;
      } else if (salesAmount >= 10000) {
        // Simple sales task
        taskPoints = 50;
      } else {
        // Below threshold - proportional scoring based on simple sales
        // Linear scale: $0 = 0 points, $9,999 = 49 points
        taskPoints = Math.round((salesAmount / 10000) * 50);
      }
    } else {
      // Operations task - check difficulty level
      operationsTaskCount++;
      const difficulty = task.difficulty || 'Simple'; // Default to Simple if not set
      
      switch (difficulty.toLowerCase()) {
        case 'hard':
          taskPoints = 50;
          break;
        case 'medium':
          taskPoints = 40;
          break;
        case 'simple':
        default:
          taskPoints = 30;
          break;
      }
    }
    
    totalTaskPoints += taskPoints;
    
    // Calculate rating bonus (0-15 points, 3 points per star)
    if (task.rating && task.rating > 0) {
      const ratingBonus = task.rating * 3;
      totalRatingBonus += ratingBonus;
      totalRating += task.rating;
      ratedTaskCount++;
    }
    
    // Calculate timeliness bonus (15 points if on-time)
    if (task.dueDate) {
      const dueDate = new Date(task.dueDate);
      const completedDate = new Date(task.updatedAt || task.createdAt);
      
      if (completedDate <= dueDate) {
        totalTimelinessBonus += 15;
        onTimeTasks++;
      }
    }
  }

  const averageRating = ratedTaskCount > 0 ? totalRating / ratedTaskCount : 0;
  const onTimePercentage = completedTasks > 0 ? (onTimeTasks / completedTasks) * 100 : 0;
  
  return {
    totalPoints: totalTaskPoints + totalRatingBonus + totalTimelinessBonus,
    taskPoints: totalTaskPoints,
    ratingBonus: totalRatingBonus,
    timelinessBonus: totalTimelinessBonus,
    breakdown: {
      salesTasks: salesTaskCount,
      operationsTasks: operationsTaskCount,
      averageRating: Math.round(averageRating * 10) / 10,
      onTimePercentage: Math.round(onTimePercentage)
    }
  };
}

export function getSalesTaskDifficulty(salesAmount: number): 'Simple' | 'Medium' | 'Hard' | 'Below Threshold' {
  if (salesAmount >= 100000) return 'Hard';
  if (salesAmount >= 50000) return 'Medium';
  if (salesAmount >= 10000) return 'Simple';
  return 'Below Threshold';
}

export function getTaskBasePoints(task: Task): number {
  if (task.type === 'Sales') {
    const salesAmount = parseFloat(task.salesApproved || '0');
    
    if (salesAmount >= 100000) return 70; // Hard Sales
    if (salesAmount >= 50000) return 60;  // Medium Sales
    if (salesAmount >= 10000) return 50;  // Simple Sales
    
    // Below threshold - proportional
    return Math.round((salesAmount / 10000) * 50);
  } else {
    // Operations task
    const difficulty = task.difficulty || 'Simple';
    
    switch (difficulty.toLowerCase()) {
      case 'hard': return 50;
      case 'medium': return 40;
      case 'simple':
      default: return 30;
    }
  }
}

export function calculateMaxPossibleScore(tasks: Task[]): number {
  let maxScore = 0;
  
  for (const task of tasks) {
    if (task.status !== 'Completed') continue;
    
    // Max task points
    if (task.type === 'Sales') {
      maxScore += 70; // All sales tasks can get 70 points
    } else {
      maxScore += 30; // Operations tasks get 30 points
    }
    
    // Max bonuses
    maxScore += 15; // Max rating bonus (5 stars * 3)
    maxScore += 15; // Max timeliness bonus
  }
  
  return maxScore;
}

export function getPerformanceGrade(actualScore: number, maxScore: number): string {
  if (maxScore === 0) return 'N/A';
  
  const percentage = (actualScore / maxScore) * 100;
  
  if (percentage >= 90) return 'A+';
  if (percentage >= 85) return 'A';
  if (percentage >= 80) return 'A-';
  if (percentage >= 75) return 'B+';
  if (percentage >= 70) return 'B';
  if (percentage >= 65) return 'B-';
  if (percentage >= 60) return 'C+';
  if (percentage >= 55) return 'C';
  if (percentage >= 50) return 'C-';
  return 'D';
}