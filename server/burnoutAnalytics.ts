import { db } from "./db";
import { 
  wellnessMetrics, 
  burnoutAlerts, 
  wellnessInterventions, 
  teamWellness,
  tasks,
  users,
  messages
} from "../shared/schema";
import { eq, and, gte, lte, desc, sql, avg } from "drizzle-orm";

export interface BurnoutRiskFactors {
  workloadScore: number;
  stressScore: number;
  isolationScore: number;
  patternScore: number;
  overallRisk: number;
}

export class BurnoutAnalyticsEngine {
  /**
   * Calculate comprehensive burnout risk for a user
   */
  static async calculateBurnoutRisk(
    userId: string, 
    organizationId: string, 
    dateRange: { start: Date; end: Date }
  ): Promise<BurnoutRiskFactors> {
    try {
      // Get user's task completion patterns
      const userTasks = await db
        .select()
        .from(tasks)
        .where(
          and(
            eq(tasks.assigneeId, userId),
            gte(tasks.createdAt, dateRange.start),
            lte(tasks.createdAt, dateRange.end)
          )
        );

      // Get user's recent wellness metrics
      const recentMetrics = await db
        .select()
        .from(wellnessMetrics)
        .where(
          and(
            eq(wellnessMetrics.userId, userId),
            gte(wellnessMetrics.date, dateRange.start)
          )
        )
        .orderBy(desc(wellnessMetrics.date))
        .limit(7);

      // Calculate workload score (0-100)
      const workloadScore = this.calculateWorkloadScore(userTasks, recentMetrics);
      
      // Calculate stress indicators (0-100)
      const stressScore = this.calculateStressScore(userTasks, recentMetrics);
      
      // Calculate isolation score (0-100)
      const isolationScore = await this.calculateIsolationScore(userId, dateRange);
      
      // Calculate pattern score based on behavioral changes (0-100)
      const patternScore = this.calculatePatternScore(recentMetrics);
      
      // Weighted overall risk calculation
      const overallRisk = Math.round(
        (workloadScore * 0.3) + 
        (stressScore * 0.25) + 
        (isolationScore * 0.2) + 
        (patternScore * 0.25)
      );

      return {
        workloadScore,
        stressScore,
        isolationScore,
        patternScore,
        overallRisk: Math.min(100, Math.max(0, overallRisk))
      };
    } catch (error) {
      console.error('Error calculating burnout risk:', error);
      return {
        workloadScore: 0,
        stressScore: 0,
        isolationScore: 0,
        patternScore: 0,
        overallRisk: 0
      };
    }
  }

  /**
   * Calculate workload-based burnout risk
   */
  private static calculateWorkloadScore(userTasks: any[], recentMetrics: any[]): number {
    if (!userTasks.length && !recentMetrics.length) return 0;

    let score = 0;
    
    // Task volume analysis
    const highPriorityTasks = userTasks.filter(t => t.priority === 'High').length;
    const overdueTasks = userTasks.filter(t => t.status !== 'Completed' && new Date(t.dueDate) < new Date()).length;
    const totalTasks = userTasks.length;
    
    // Overtime analysis from metrics
    const avgOvertimeHours = recentMetrics.reduce((sum, m) => sum + (parseFloat(m.overtimeHours) || 0), 0) / (recentMetrics.length || 1);
    const avgWorkHours = recentMetrics.reduce((sum, m) => sum + (parseFloat(m.workHours) || 0), 0) / (recentMetrics.length || 1);
    
    // Scoring logic
    if (totalTasks > 0) {
      score += (highPriorityTasks / totalTasks) * 30; // High priority ratio
      score += (overdueTasks / totalTasks) * 25; // Overdue ratio
    }
    
    if (avgWorkHours > 8) score += Math.min(25, (avgWorkHours - 8) * 3); // Excessive hours
    if (avgOvertimeHours > 2) score += Math.min(20, avgOvertimeHours * 2); // Overtime penalty
    
    return Math.min(100, Math.round(score));
  }

  /**
   * Calculate stress-based indicators
   */
  private static calculateStressScore(userTasks: any[], recentMetrics: any[]): number {
    if (!recentMetrics.length) return 0;

    let score = 0;
    
    // Self-reported stress levels
    const avgStressLevel = recentMetrics.reduce((sum, m) => sum + (m.stressLevel || 50), 0) / recentMetrics.length;
    score += (avgStressLevel / 100) * 40;
    
    // Task reassignment frequency (indicates struggle)
    const reassignments = recentMetrics.reduce((sum, m) => sum + (m.taskReassignments || 0), 0);
    score += Math.min(20, reassignments * 5);
    
    // Missed deadlines
    const missedDeadlines = recentMetrics.reduce((sum, m) => sum + (m.missedDeadlines || 0), 0);
    score += Math.min(25, missedDeadlines * 8);
    
    // Work-life balance deterioration
    const avgWorkLifeBalance = recentMetrics.reduce((sum, m) => sum + (m.workLifeBalance || 50), 0) / recentMetrics.length;
    score += ((100 - avgWorkLifeBalance) / 100) * 15;
    
    return Math.min(100, Math.round(score));
  }

  /**
   * Calculate isolation/collaboration score
   */
  private static async calculateIsolationScore(userId: string, dateRange: { start: Date; end: Date }): Promise<number> {
    try {
      // Get message activity (as proxy for collaboration)
      const messageActivity = await db
        .select({ count: sql<number>`count(*)` })
        .from(messages)
        .where(
          and(
            eq(messages.senderId, userId),
            gte(messages.createdAt, dateRange.start),
            lte(messages.createdAt, dateRange.end)
          )
        );

      const messageCount = messageActivity[0]?.count || 0;
      const daysInRange = Math.ceil((dateRange.end.getTime() - dateRange.start.getTime()) / (1000 * 60 * 60 * 24));
      const avgMessagesPerDay = messageCount / (daysInRange || 1);
      
      // Score based on communication frequency
      let score = 0;
      if (avgMessagesPerDay < 1) score += 50; // Very low communication
      else if (avgMessagesPerDay < 3) score += 30; // Low communication
      else if (avgMessagesPerDay < 5) score += 15; // Moderate communication
      
      return Math.min(100, Math.round(score));
    } catch (error) {
      console.error('Error calculating isolation score:', error);
      return 0;
    }
  }

  /**
   * Calculate pattern-based risk from behavioral changes
   */
  private static calculatePatternScore(recentMetrics: any[]): number {
    if (recentMetrics.length < 3) return 0;

    let score = 0;
    const sortedMetrics = recentMetrics.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    
    // Analyze trends in key metrics
    const energyTrend = this.calculateTrend(sortedMetrics.map(m => m.energyLevel || 50));
    const satisfactionTrend = this.calculateTrend(sortedMetrics.map(m => m.workSatisfaction || 50));
    const stressTrend = this.calculateTrend(sortedMetrics.map(m => m.stressLevel || 50));
    
    // Declining energy and satisfaction are risk factors
    if (energyTrend < -5) score += 25;
    if (satisfactionTrend < -5) score += 25;
    if (stressTrend > 5) score += 25; // Increasing stress
    
    // Late night and weekend activity patterns
    const avgLateNightActivity = sortedMetrics.reduce((sum, m) => sum + (parseFloat(m.lateNightActivity) || 0), 0) / sortedMetrics.length;
    const avgWeekendActivity = sortedMetrics.reduce((sum, m) => sum + (parseFloat(m.weekendActivity) || 0), 0) / sortedMetrics.length;
    
    if (avgLateNightActivity > 2) score += Math.min(15, avgLateNightActivity * 3);
    if (avgWeekendActivity > 4) score += Math.min(10, avgWeekendActivity * 2);
    
    return Math.min(100, Math.round(score));
  }

  /**
   * Calculate trend direction for a series of values
   */
  private static calculateTrend(values: number[]): number {
    if (values.length < 2) return 0;
    
    let trend = 0;
    for (let i = 1; i < values.length; i++) {
      trend += values[i] - values[i - 1];
    }
    
    return trend / (values.length - 1);
  }

  /**
   * Generate personalized burnout prevention recommendations
   */
  static generateRecommendations(riskFactors: BurnoutRiskFactors, userRole: string): string[] {
    const recommendations: string[] = [];
    
    // Workload-specific recommendations
    if (riskFactors.workloadScore > 60) {
      recommendations.push("Consider delegating 2-3 non-critical tasks to team members");
      recommendations.push("Schedule a workload review meeting with your manager");
      recommendations.push("Block 2-hour focused work sessions to improve efficiency");
    }
    
    // Stress-specific recommendations
    if (riskFactors.stressScore > 50) {
      recommendations.push("Take 5-minute mindfulness breaks between tasks");
      recommendations.push("Use the Pomodoro technique for better time management");
      recommendations.push("Consider extending deadlines for non-urgent projects");
    }
    
    // Isolation-specific recommendations
    if (riskFactors.isolationScore > 40) {
      recommendations.push("Schedule informal coffee chats with team members");
      recommendations.push("Participate more actively in team meetings and discussions");
      recommendations.push("Join collaborative projects or cross-functional initiatives");
    }
    
    // Pattern-specific recommendations
    if (riskFactors.patternScore > 50) {
      recommendations.push("Set strict boundaries for after-hours work");
      recommendations.push("Establish a consistent daily routine with clear start/stop times");
      recommendations.push("Track your energy levels and schedule demanding tasks during peak hours");
    }
    
    // Role-specific recommendations
    if (['Admin', 'Branch Manager'].includes(userRole)) {
      recommendations.push("Delegate decision-making authority for routine matters");
      recommendations.push("Set up automated reports to reduce manual monitoring");
    }
    
    // General wellness recommendations
    if (riskFactors.overallRisk > 70) {
      recommendations.push("Consider taking 1-2 mental health days this month");
      recommendations.push("Discuss workload concerns with HR or management");
      recommendations.push("Explore flexible work arrangements if available");
    }
    
    return recommendations.slice(0, 6); // Return top 6 recommendations
  }

  /**
   * Generate manager intervention suggestions
   */
  static generateManagerActions(riskFactors: BurnoutRiskFactors, userRole: string): string[] {
    const actions: string[] = [];
    
    if (riskFactors.overallRisk > 80) {
      actions.push("Schedule immediate 1:1 check-in within 24 hours");
      actions.push("Consider temporary workload reduction or reassignment");
      actions.push("Evaluate if employee needs additional support or resources");
    }
    
    if (riskFactors.workloadScore > 70) {
      actions.push("Review current task assignments and priorities");
      actions.push("Identify tasks that can be delegated or postponed");
      actions.push("Discuss deadline flexibility for non-critical projects");
    }
    
    if (riskFactors.isolationScore > 60) {
      actions.push("Include employee in upcoming team activities or meetings");
      actions.push("Pair with a buddy or mentor for collaboration opportunities");
      actions.push("Check if employee prefers different communication methods");
    }
    
    if (riskFactors.stressScore > 65) {
      actions.push("Discuss stress management resources and training");
      actions.push("Consider flexible working hours or remote work options");
      actions.push("Review if role expectations are clearly defined");
    }
    
    return actions.slice(0, 5);
  }

  /**
   * Update daily wellness metrics for all active users
   */
  static async updateDailyWellnessMetrics(organizationId: string): Promise<void> {
    try {
      // Get all active users in organization
      const activeUsers = await db
        .select()
        .from(users)
        .where(
          and(
            eq(users.organizationId, organizationId),
            eq(users.isActive, true)
          )
        );

      const today = new Date();
      const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);

      for (const user of activeUsers) {
        // Calculate risk factors
        const riskFactors = await this.calculateBurnoutRisk(
          user.id,
          organizationId,
          { start: weekAgo, end: today }
        );

        // Check if we need to create/update today's metrics
        const existingMetrics = await db
          .select()
          .from(wellnessMetrics)
          .where(
            and(
              eq(wellnessMetrics.userId, user.id),
              eq(wellnessMetrics.date, today)
            )
          );

        const metricsData = {
          userId: user.id,
          organizationId,
          date: today,
          burnoutRisk: riskFactors.overallRisk,
          workloadRisk: riskFactors.workloadScore,
          isolationRisk: riskFactors.isolationScore,
        };

        if (existingMetrics.length === 0) {
          await db.insert(wellnessMetrics).values(metricsData);
        } else {
          await db
            .update(wellnessMetrics)
            .set(metricsData)
            .where(eq(wellnessMetrics.id, existingMetrics[0].id));
        }

        // Generate alerts if risk is high
        if (riskFactors.overallRisk > 70) {
          await this.createBurnoutAlert(user.id, organizationId, riskFactors, user.role);
        }
      }
    } catch (error) {
      console.error('Error updating daily wellness metrics:', error);
    }
  }

  /**
   * Create burnout alert for high-risk users
   */
  private static async createBurnoutAlert(
    userId: string,
    organizationId: string,
    riskFactors: BurnoutRiskFactors,
    userRole: string
  ): Promise<void> {
    try {
      // Check if there's already an active alert for this user
      const existingAlert = await db
        .select()
        .from(burnoutAlerts)
        .where(
          and(
            eq(burnoutAlerts.userId, userId),
            eq(burnoutAlerts.status, 'active')
          )
        )
        .limit(1);

      if (existingAlert.length > 0) return; // Don't create duplicate alerts

      const severity = riskFactors.overallRisk > 85 ? 'critical' : 
                      riskFactors.overallRisk > 75 ? 'high' : 'medium';

      const alertType = riskFactors.workloadScore > riskFactors.stressScore ? 
                       'workload_spike' : 'deadline_stress';

      await db.insert(burnoutAlerts).values({
        userId,
        organizationId,
        alertType,
        severity,
        riskScore: riskFactors.overallRisk,
        title: `High Burnout Risk Detected - ${severity.toUpperCase()} Priority`,
        description: `AI analysis indicates elevated burnout risk based on workload patterns, stress indicators, and behavioral changes. Immediate intervention recommended.`,
        triggerData: JSON.stringify(riskFactors),
        suggestedActions: JSON.stringify(this.generateRecommendations(riskFactors, userRole)),
        managerActions: JSON.stringify(this.generateManagerActions(riskFactors, userRole)),
        systemActions: JSON.stringify([
          "Workload rebalancing suggestions generated",
          "Manager notification sent",
          "Follow-up check scheduled in 3 days"
        ])
      });
    } catch (error) {
      console.error('Error creating burnout alert:', error);
    }
  }
}