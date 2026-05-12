import { Task, User } from "./schema";

export interface PriorityInsight {
  id: string;
  type: "deadline_conflict" | "overdue_escalation" | "dependency_blocking" | "workload_imbalance";
  severity: "low" | "medium" | "high" | "critical";
  title: string;
  description: string;
  affectedTasks: string[]; // Task IDs
  affectedUsers: string[]; // User IDs
  suggestedAction: string;
  priority: {
    from: string;
    to: string;
  };
  metadata?: any;
}

export class PriorityIntelligenceAgent {
  private tasks: Task[] = [];
  private users: User[] = [];

  constructor(tasks: Task[], users: User[]) {
    this.tasks = tasks;
    this.users = users;
  }

  generateInsights(): PriorityInsight[] {
    const insights: PriorityInsight[] = [];

    // 1. Deadline Conflict Detection
    insights.push(...this.detectDeadlineConflicts());
    
    // 2. Overdue Task Escalation
    insights.push(...this.detectOverdueTasks());
    
    // 3. Dependency Blocking Detection
    insights.push(...this.detectDependencyBlocking());
    
    // 4. Workload Imbalance Analysis
    insights.push(...this.detectWorkloadImbalance());

    // Sort by severity (critical first)
    return insights.sort((a, b) => {
      const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      return severityOrder[b.severity] - severityOrder[a.severity];
    });
  }

  private detectDeadlineConflicts(): PriorityInsight[] {
    const insights: PriorityInsight[] = [];
    const userTasksByDate = new Map<string, Map<string, Task[]>>();

    // Group tasks by user and due date
    this.tasks
      .filter(task => task.status !== "Completed" && task.assigneeId)
      .forEach(task => {
        const userId = task.assigneeId!;
        const dateKey = task.dueDate.toISOString().split('T')[0];
        
        if (!userTasksByDate.has(userId)) {
          userTasksByDate.set(userId, new Map());
        }
        if (!userTasksByDate.get(userId)!.has(dateKey)) {
          userTasksByDate.get(userId)!.set(dateKey, []);
        }
        userTasksByDate.get(userId)!.get(dateKey)!.push(task);
      });

    // Detect conflicts
    userTasksByDate.forEach((dateMap, userId) => {
      dateMap.forEach((tasksOnDate, date) => {
        const highPriorityTasks = tasksOnDate.filter(task => task.priority === "High");
        
        if (highPriorityTasks.length > 1) {
          const user = this.users.find(u => u.id === userId);
          const userName = user?.name || "Unknown User";
          
          insights.push({
            id: `deadline_conflict_${userId}_${date}`,
            type: "deadline_conflict",
            severity: highPriorityTasks.length > 2 ? "critical" : "high",
            title: `Multiple High Priority Tasks Due ${date}`,
            description: `${userName} has ${highPriorityTasks.length} high priority tasks due on the same day`,
            affectedTasks: highPriorityTasks.map(t => t.id),
            affectedUsers: [userId],
            suggestedAction: `Consider adjusting priority or due dates for some tasks`,
            priority: {
              from: "High",
              to: "Medium"
            },
            metadata: { date, taskCount: highPriorityTasks.length }
          });
        }
      });
    });

    return insights;
  }

  private detectOverdueTasks(): PriorityInsight[] {
    const insights: PriorityInsight[] = [];
    const now = new Date();

    const overdueTasks = this.tasks.filter(task => 
      task.status !== "Completed" && 
      new Date(task.dueDate) < now
    );

    overdueTasks.forEach(task => {
      const daysOverdue = Math.floor((now.getTime() - new Date(task.dueDate).getTime()) / (1000 * 60 * 60 * 24));
      const user = this.users.find(u => u.id === task.assigneeId);
      
      let severity: "low" | "medium" | "high" | "critical";
      if (daysOverdue > 7) severity = "critical";
      else if (daysOverdue > 3) severity = "high";
      else if (daysOverdue > 1) severity = "medium";
      else severity = "low";

      insights.push({
        id: `overdue_${task.id}`,
        type: "overdue_escalation",
        severity,
        title: `Overdue Task Needs Priority Escalation`,
        description: `"${task.title}" is ${daysOverdue} days overdue and should be escalated to High priority`,
        affectedTasks: [task.id],
        affectedUsers: task.assigneeId ? [task.assigneeId] : [],
        suggestedAction: `Escalate to High priority and review with ${user?.name || "assignee"}`,
        priority: {
          from: task.priority,
          to: "High"
        },
        metadata: { daysOverdue }
      });
    });

    return insights;
  }

  private detectDependencyBlocking(): PriorityInsight[] {
    const insights: PriorityInsight[] = [];

    // Simple dependency detection based on task titles containing keywords
    const dependencyKeywords = ["review", "approve", "feedback", "sign-off", "check"];

    this.tasks
      .filter(task => task.status !== "Completed")
      .forEach(task => {
        const hasDepKeyword = dependencyKeywords.some(keyword => 
          task.title.toLowerCase().includes(keyword)
        );

        if (hasDepKeyword && task.priority === "Low") {
          const user = this.users.find(u => u.id === task.assigneeId);
          
          insights.push({
            id: `dependency_${task.id}`,
            type: "dependency_blocking",
            severity: "medium",
            title: `Potential Blocking Task with Low Priority`,
            description: `"${task.title}" appears to be a blocking task but has Low priority`,
            affectedTasks: [task.id],
            affectedUsers: task.assigneeId ? [task.assigneeId] : [],
            suggestedAction: `Consider increasing priority to prevent blocking other work`,
            priority: {
              from: "Low",
              to: "Medium"
            },
            metadata: { reason: "blocking_task" }
          });
        }
      });

    return insights;
  }

  private detectWorkloadImbalance(): PriorityInsight[] {
    const insights: PriorityInsight[] = [];
    const userTaskCounts = new Map<string, number>();

    // Count active tasks per user
    this.tasks
      .filter(task => task.status !== "Completed" && task.assigneeId)
      .forEach(task => {
        const userId = task.assigneeId!;
        userTaskCounts.set(userId, (userTaskCounts.get(userId) || 0) + 1);
      });

    const avgTaskCount = Array.from(userTaskCounts.values()).reduce((a, b) => a + b, 0) / userTaskCounts.size;

    userTaskCounts.forEach((taskCount, userId) => {
      const user = this.users.find(u => u.id === userId);
      
      if (taskCount > avgTaskCount * 1.5 && taskCount > 5) {
        // User is overloaded
        const userTasks = this.tasks.filter(t => t.assigneeId === userId && t.status !== "Completed");
        const lowPriorityTasks = userTasks.filter(t => t.priority === "Low");

        if (lowPriorityTasks.length > 0) {
          insights.push({
            id: `workload_overload_${userId}`,
            type: "workload_imbalance",
            severity: "medium",
            title: `Overloaded User - Consider Reducing Task Priority`,
            description: `${user?.name || "User"} has ${taskCount} active tasks (${Math.round(taskCount/avgTaskCount*100)}% above average)`,
            affectedTasks: lowPriorityTasks.slice(0, 2).map(t => t.id),
            affectedUsers: [userId],
            suggestedAction: `Consider reducing priority for some Low priority tasks to balance workload`,
            priority: {
              from: "Low",
              to: "Deferred"
            },
            metadata: { taskCount, averageLoad: avgTaskCount }
          });
        }
      }
    });

    return insights;
  }
}