// Auto-Priority Engine
// This engine calculates dynamic priority scores for tasks and suggests optimal task sequences

export interface TaskPriorityData {
  taskId: string;
  urgencyWeight: number; // 0.1-5.0 based on deadline proximity
  impactScore: number; // 0.1-5.0 based on business value
  effortEstimate: number; // 1-5 complexity/time estimate
  userCapacityFactor: number; // 0.1-2.0 user's current workload
  deadlinePressure: number; // 0.1-3.0 time pressure multiplier
  dependencyScore: number; // 0.1-2.0 how many tasks depend on this
  finalPriorityScore: number; // Calculated composite score
}

export interface TaskRecommendation {
  taskId: string;
  title: string;
  reason: string;
  confidence: number; // 0-1
  shouldWorkNext: boolean;
  estimatedCompletionTime: string;
  priorityRank: number;
}

export interface WorkloadOptimization {
  userId: string;
  currentWorkload: number;
  optimalWorkload: number;
  recommendedActions: string[];
  tasksToReassign: string[];
  tasksToReceive: string[];
}

export class PriorityEngine {
  private tasks: any[];
  private users: any[];
  private currentUser: any;

  constructor(tasks: any[], users: any[], currentUser: any) {
    this.tasks = tasks || [];
    this.users = users || [];
    this.currentUser = currentUser;
  }

  // Calculate dynamic priority score for a task
  calculateTaskPriority(task: any, assigneeWorkload: number = 0): TaskPriorityData {
    const now = new Date();
    const dueDate = new Date(task.dueDate);
    const hoursUntilDue = (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60);

    // 1. Urgency Weight (0.1-5.0) - Based on deadline proximity
    let urgencyWeight = 1.0;
    if (hoursUntilDue < 24) urgencyWeight = 5.0; // Due within 24 hours
    else if (hoursUntilDue < 72) urgencyWeight = 3.0; // Due within 3 days
    else if (hoursUntilDue < 168) urgencyWeight = 2.0; // Due within 1 week
    else if (hoursUntilDue < 0) urgencyWeight = 5.0; // Overdue
    else urgencyWeight = Math.max(0.1, 5.0 - (hoursUntilDue / 168)); // Linear decay

    // 2. Impact Score (0.1-5.0) - Based on task type and business value
    let impactScore = 1.0;
    switch (task.type) {
      case 'Sales': impactScore = 4.0; break;
      case 'Operations': impactScore = 3.0; break;
      case 'Marketing': impactScore = 2.5; break;
      case 'Administrative': impactScore = 1.5; break;
      case 'Training': impactScore = 2.0; break;
      default: impactScore = 2.0;
    }

    // Adjust for task priority
    switch (task.priority) {
      case 'High': impactScore *= 1.5; break;
      case 'Medium': impactScore *= 1.0; break;
      case 'Low': impactScore *= 0.7; break;
    }

    // 3. Effort Estimate (1-5) - Based on difficulty and type
    let effortEstimate = 3; // Default medium effort
    switch (task.difficulty) {
      case 'Simple': effortEstimate = 1; break;
      case 'Medium': effortEstimate = 3; break;
      case 'Hard': effortEstimate = 5; break;
    }

    // 4. User Capacity Factor (0.1-2.0) - Current workload consideration
    let userCapacityFactor = 1.0;
    if (assigneeWorkload > 8) userCapacityFactor = 0.3; // Overloaded
    else if (assigneeWorkload > 5) userCapacityFactor = 0.6; // High load
    else if (assigneeWorkload < 2) userCapacityFactor = 1.5; // Underutilized
    else userCapacityFactor = 1.0; // Normal load

    // 5. Deadline Pressure (0.1-3.0) - Time pressure multiplier
    let deadlinePressure = 1.0;
    if (hoursUntilDue < 0) deadlinePressure = 3.0; // Overdue
    else if (hoursUntilDue < 24) deadlinePressure = 2.5; // Critical
    else if (hoursUntilDue < 72) deadlinePressure = 1.8; // High pressure
    else deadlinePressure = 1.0; // Normal

    // 6. Dependency Score (0.1-2.0) - How many tasks depend on this
    // For now, we'll use a simple heuristic based on task type and date
    let dependencyScore = 1.0;
    if (task.type === 'Sales' || task.type === 'Operations') {
      dependencyScore = 1.5; // Higher dependency for critical business tasks
    }

    // Calculate final composite score
    const finalPriorityScore = (urgencyWeight * impactScore * deadlinePressure * dependencyScore) / 
                              (effortEstimate * userCapacityFactor);

    return {
      taskId: task.id,
      urgencyWeight: Math.round(urgencyWeight * 100) / 100,
      impactScore: Math.round(impactScore * 100) / 100,
      effortEstimate,
      userCapacityFactor: Math.round(userCapacityFactor * 100) / 100,
      deadlinePressure: Math.round(deadlinePressure * 100) / 100,
      dependencyScore: Math.round(dependencyScore * 100) / 100,
      finalPriorityScore: Math.round(finalPriorityScore * 100) / 100
    };
  }

  // Get next best task recommendation for a user
  getNextTaskRecommendation(userId: string): TaskRecommendation | null {
    const userTasks = this.tasks.filter(task => 
      task.assigneeId === userId && 
      task.status !== 'Completed'
    );

    if (userTasks.length === 0) return null;

    const userWorkload = userTasks.length;
    const taskPriorities = userTasks.map(task => ({
      task,
      priority: this.calculateTaskPriority(task, userWorkload)
    }));

    // Sort by priority score (highest first)
    taskPriorities.sort((a, b) => b.priority.finalPriorityScore - a.priority.finalPriorityScore);

    const bestTask = taskPriorities[0];
    
    // Generate recommendation reason
    let reason = "Highest priority based on ";
    const factors = [];
    if (bestTask.priority.urgencyWeight > 3) factors.push("urgent deadline");
    if (bestTask.priority.impactScore > 3) factors.push("high business impact");
    if (bestTask.priority.deadlinePressure > 2) factors.push("time pressure");
    if (bestTask.priority.effortEstimate <= 2) factors.push("quick completion");
    
    reason += factors.join(", ") || "overall priority analysis";

    // Estimate completion time based on effort
    const completionTimes = {
      1: "30 minutes - 1 hour",
      2: "1-2 hours", 
      3: "2-4 hours",
      4: "4-8 hours",
      5: "1-2 days"
    };

    return {
      taskId: bestTask.task.id,
      title: bestTask.task.title,
      reason,
      confidence: Math.min(0.95, bestTask.priority.finalPriorityScore / 10),
      shouldWorkNext: true,
      estimatedCompletionTime: completionTimes[bestTask.priority.effortEstimate as keyof typeof completionTimes] || "2-4 hours",
      priorityRank: 1
    };
  }

  // Analyze workload distribution and suggest optimizations
  analyzeWorkloadOptimization(): WorkloadOptimization[] {
    const userWorkloads = this.users.map(user => {
      const activeTasks = this.tasks.filter(task => 
        task.assigneeId === user.id && 
        task.status !== 'Completed'
      );

      const totalPriorityLoad = activeTasks.reduce((sum, task) => {
        const priority = this.calculateTaskPriority(task, activeTasks.length);
        return sum + priority.finalPriorityScore;
      }, 0);

      return {
        userId: user.id,
        userName: user.name,
        taskCount: activeTasks.length,
        priorityLoad: totalPriorityLoad,
        tasks: activeTasks
      };
    });

    const avgWorkload = userWorkloads.reduce((sum, u) => sum + u.taskCount, 0) / userWorkloads.length;
    
    return userWorkloads.map(userLoad => {
      const recommendations: string[] = [];
      const tasksToReassign: string[] = [];
      const tasksToReceive: string[] = [];

      if (userLoad.taskCount > avgWorkload * 1.5) {
        // Overloaded user
        recommendations.push("Redistribute high-effort tasks to less busy team members");
        recommendations.push("Focus on highest priority tasks first");
        
        // Suggest tasks to reassign (lowest priority, highest effort)
        const candidateTasks = userLoad.tasks
          .map(task => ({ task, priority: this.calculateTaskPriority(task, userLoad.taskCount) }))
          .sort((a, b) => (a.priority.finalPriorityScore / a.priority.effortEstimate) - 
                         (b.priority.finalPriorityScore / b.priority.effortEstimate))
          .slice(0, Math.min(2, Math.floor((userLoad.taskCount - avgWorkload) / 2)));
        
        tasksToReassign.push(...candidateTasks.map(ct => ct.task.id));
      } else if (userLoad.taskCount < avgWorkload * 0.7) {
        // Underutilized user
        recommendations.push("Can take on additional high-priority tasks");
        recommendations.push("Consider complex tasks that match skill set");
      } else {
        // Well-balanced user
        recommendations.push("Well-balanced workload");
        recommendations.push("Focus on timely completion of current tasks");
      }

      return {
        userId: userLoad.userId,
        currentWorkload: userLoad.taskCount,
        optimalWorkload: Math.round(avgWorkload),
        recommendedActions: recommendations,
        tasksToReassign,
        tasksToReceive
      };
    });
  }

  // Get priority-ranked task list for a user
  getPriorityRankedTasks(userId: string): (TaskRecommendation & { task: any })[] {
    const userTasks = this.tasks.filter(task => 
      task.assigneeId === userId && 
      task.status !== 'Completed'
    );

    const userWorkload = userTasks.length;
    const taskPriorities = userTasks.map(task => ({
      task,
      priority: this.calculateTaskPriority(task, userWorkload)
    }));

    // Sort by priority score
    taskPriorities.sort((a, b) => b.priority.finalPriorityScore - a.priority.finalPriorityScore);

    return taskPriorities.map((tp, index) => {
      const completionTimes = {
        1: "30min-1hr", 2: "1-2hrs", 3: "2-4hrs", 4: "4-8hrs", 5: "1-2days"
      };

      return {
        taskId: tp.task.id,
        title: tp.task.title,
        reason: `Priority score: ${tp.priority.finalPriorityScore}`,
        confidence: Math.min(0.95, tp.priority.finalPriorityScore / 10),
        shouldWorkNext: index === 0,
        estimatedCompletionTime: completionTimes[tp.priority.effortEstimate as keyof typeof completionTimes] || "2-4hrs",
        priorityRank: index + 1,
        task: tp.task
      };
    });
  }
}