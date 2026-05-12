import { aiService } from "./aiService";
import { storage } from "./storage";
import { 
  fairnessRecords, 
  fairnessAlerts, 
  tasks,
  users,
  userPoints,
  type FairnessRecord,
  type FairnessAlert,
  type InsertFairnessRecord,
  type InsertFairnessAlert
} from "@shared/schema";
import { eq, and, desc, gte, lte, sql } from "drizzle-orm";
import { db } from "./db";

interface WorkloadMetric {
  userId: string;
  taskCount: number;
  averageDifficulty: number;
  totalPoints: number;
  overdueTasks: number;
  completionRate: number;
  averageRating: number;
}

interface RecognitionMetric {
  userId: string;
  totalRecognitions: number;
  totalPoints: number;
  averageRating: number;
  lastRecognition: Date | null;
  recognitionTypes: string[];
}

interface PromotionMetric {
  userId: string;
  promotionCount: number;
  lastPromotion: Date | null;
  careerProgression: string[];
  roleChanges: number;
}

export class FairnessEngine {
  
  /**
   * Records a fairness event in the ledger
   */
  async recordFairnessEvent(event: InsertFairnessRecord): Promise<FairnessRecord> {
    const [record] = await db
      .insert(fairnessRecords)
      .values(event)
      .returning();
    
    // Trigger fairness analysis after recording significant events
    if (['promotion', 'compensation_change', 'performance_review'].includes(event.recordType)) {
      await this.analyzeOrganizationalFairness(event.organizationId);
    }
    
    return record;
  }

  /**
   * Gets workload metrics for all employees in an organization
   */
  async getWorkloadMetrics(organizationId: string, startDate?: Date, endDate?: Date): Promise<WorkloadMetric[]> {
    const dateFilter = startDate && endDate 
      ? and(gte(tasks.createdAt, startDate), lte(tasks.createdAt, endDate))
      : undefined;

    const workloadData = await db
      .select({
        userId: tasks.assigneeId,
        taskCount: sql<number>`count(*)::int`,
        avgDifficulty: sql<number>`avg(case when ${tasks.difficulty} = 'Simple' then 1 when ${tasks.difficulty} = 'Medium' then 2 when ${tasks.difficulty} = 'Hard' then 3 else 2 end)::decimal`,
        totalPoints: sql<number>`sum(coalesce(${tasks.rating}, 0))::int`,
        overdueTasks: sql<number>`count(case when ${tasks.status} != 'Completed' and ${tasks.dueDate} < now() then 1 end)::int`,
        completionRate: sql<number>`(count(case when ${tasks.status} = 'Completed' then 1 end)::decimal / count(*)::decimal * 100)::decimal`,
        avgRating: sql<number>`avg(coalesce(${tasks.rating}, 0))::decimal`
      })
      .from(tasks)
      .innerJoin(users, eq(tasks.assigneeId, users.id))
      .where(and(
        eq(users.organizationId, organizationId),
        dateFilter
      ))
      .groupBy(tasks.assigneeId);

    return workloadData.map(data => ({
      userId: data.userId!,
      taskCount: data.taskCount,
      averageDifficulty: Number(data.avgDifficulty),
      totalPoints: data.totalPoints,
      overdueTasks: data.overdueTasks,
      completionRate: Number(data.completionRate),
      averageRating: Number(data.avgRating)
    }));
  }

  /**
   * Gets recognition metrics for all employees
   */
  async getRecognitionMetrics(organizationId: string, startDate?: Date, endDate?: Date): Promise<RecognitionMetric[]> {
    const dateFilter = startDate && endDate 
      ? and(gte(userPoints.createdAt, startDate), lte(userPoints.createdAt, endDate))
      : undefined;

    const recognitionData = await db
      .select({
        userId: userPoints.userId,
        totalRecognitions: sql<number>`count(*)::int`,
        totalPoints: sql<number>`sum(${userPoints.points})::int`,
        avgRating: sql<number>`avg(${userPoints.points})::decimal`,
        lastRecognition: sql<Date>`max(${userPoints.createdAt})`,
        recognitionSources: sql<string[]>`array_agg(distinct ${userPoints.source})`
      })
      .from(userPoints)
      .innerJoin(users, eq(userPoints.userId, users.id))
      .where(and(
        eq(users.organizationId, organizationId),
        eq(userPoints.source, 'challenge'),
        dateFilter
      ))
      .groupBy(userPoints.userId);

    return recognitionData.map(data => ({
      userId: data.userId,
      totalRecognitions: data.totalRecognitions,
      totalPoints: data.totalPoints,
      averageRating: Number(data.avgRating),
      lastRecognition: data.lastRecognition,
      recognitionTypes: data.recognitionSources || []
    }));
  }

  /**
   * Gets promotion and career progression metrics
   */
  async getPromotionMetrics(organizationId: string): Promise<PromotionMetric[]> {
    const promotionData = await db
      .select({
        userId: fairnessRecords.employeeId,
        promotionCount: sql<number>`count(*)::int`,
        lastPromotion: sql<Date>`max(${fairnessRecords.effectiveDate})`,
        roleChanges: sql<number>`count(distinct ${fairnessRecords.details})::int`
      })
      .from(fairnessRecords)
      .where(and(
        eq(fairnessRecords.organizationId, organizationId),
        eq(fairnessRecords.recordType, 'promotion')
      ))
      .groupBy(fairnessRecords.employeeId);

    return promotionData.map(data => ({
      userId: data.userId,
      promotionCount: data.promotionCount,
      lastPromotion: data.lastPromotion,
      careerProgression: [], // This would need additional tracking
      roleChanges: data.roleChanges
    }));
  }

  /**
   * Performs comprehensive AI analysis of organizational fairness
   */
  async analyzeOrganizationalFairness(organizationId: string): Promise<FairnessAlert[]> {
    try {
      // Get all employees in the organization
      const employees = await db
        .select()
        .from(users)
        .where(eq(users.organizationId, organizationId));

      // Get metrics for the last 90 days
      const endDate = new Date();
      const startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

      const [workloadMetrics, recognitionMetrics, promotionMetrics] = await Promise.all([
        this.getWorkloadMetrics(organizationId, startDate, endDate),
        this.getRecognitionMetrics(organizationId, startDate, endDate),
        this.getPromotionMetrics(organizationId)
      ]);

      // Get recent fairness records for context
      const recentRecords = await db
        .select()
        .from(fairnessRecords)
        .where(and(
          eq(fairnessRecords.organizationId, organizationId),
          gte(fairnessRecords.createdAt, startDate)
        ))
        .orderBy(desc(fairnessRecords.createdAt));

      // Prepare data for AI analysis
      const fairnessData = {
        employees: employees.map(emp => ({
          id: emp.id,
          name: emp.name,
          role: emp.role,
          department: emp.departmentId,
          branch: emp.branchId,
          jobTitle: emp.jobTitle
        })),
        recognitions: recognitionMetrics,
        promotions: promotionMetrics,
        workloadMetrics: workloadMetrics,
        salaryData: [] // Could be added if salary data is available
      };

      // Use AI service to analyze fairness
      const aiAnalysis = await aiService.analyzeFairness(fairnessData);

      // Convert AI analysis to fairness alerts
      const alerts: InsertFairnessAlert[] = aiAnalysis.imbalances.map(imbalance => ({
        organizationId,
        alertType: imbalance.type,
        severity: imbalance.severity,
        title: `${imbalance.type.replace('_', ' ').toUpperCase()} Alert`,
        description: imbalance.description,
        affectedEmployees: imbalance.affectedEmployees,
        detectedPatterns: {
          patterns: [imbalance.description],
          confidence: aiAnalysis.overallScore / 100,
          dataPoints: aiAnalysis.departmentScores
        },
        recommendations: imbalance.recommendations,
        aiAnalysis: {
          overallScore: aiAnalysis.overallScore,
          riskFactors: aiAnalysis.riskFactors,
          actionItems: aiAnalysis.actionItems,
          departmentScores: aiAnalysis.departmentScores,
          analysisDate: new Date().toISOString(),
          confidence: 0.85
        }
      }));

      // Insert new alerts
      const insertedAlerts = await Promise.all(
        alerts.map(async (alert) => {
          const [inserted] = await db
            .insert(fairnessAlerts)
            .values(alert)
            .returning();
          return inserted;
        })
      );

      return insertedAlerts;

    } catch (error) {
      console.error('Error analyzing organizational fairness:', error);
      throw new Error('Failed to analyze organizational fairness');
    }
  }

  /**
   * Gets current fairness alerts for an organization
   */
  async getFairnessAlerts(organizationId: string, status?: string): Promise<FairnessAlert[]> {
    const whereConditions = [eq(fairnessAlerts.organizationId, organizationId)];
    
    if (status) {
      whereConditions.push(eq(fairnessAlerts.status, status));
    }

    return await db
      .select()
      .from(fairnessAlerts)
      .where(and(...whereConditions))
      .orderBy(desc(fairnessAlerts.createdAt));
  }

  /**
   * Updates fairness alert status
   */
  async updateAlertStatus(
    alertId: string, 
    status: string, 
    userId: string, 
    notes?: string
  ): Promise<FairnessAlert> {
    const updateData: any = {
      status,
      updatedAt: new Date()
    };

    if (status === 'acknowledged') {
      updateData.acknowledgedBy = userId;
      updateData.acknowledgedAt = new Date();
    } else if (status === 'resolved') {
      updateData.resolvedBy = userId;
      updateData.resolvedAt = new Date();
      if (notes) {
        updateData.resolutionNotes = notes;
      }
    }

    const [updated] = await db
      .update(fairnessAlerts)
      .set(updateData)
      .where(eq(fairnessAlerts.id, alertId))
      .returning();

    return updated;
  }

  /**
   * Records a workload assignment for fairness tracking
   */
  async recordWorkloadAssignment(
    employeeId: string,
    assignerId: string,
    organizationId: string,
    taskDetails: any,
    impact: 'positive' | 'negative' | 'neutral' = 'neutral'
  ): Promise<FairnessRecord> {
    return await this.recordFairnessEvent({
      employeeId,
      organizationId,
      recordType: 'workload_assignment',
      details: {
        taskId: taskDetails.id,
        title: taskDetails.title,
        difficulty: taskDetails.difficulty,
        priority: taskDetails.priority,
        dueDate: taskDetails.dueDate,
        assignmentReason: 'capacity_based'
      },
      impact,
      initiatedBy: assignerId,
      category: 'performance',
      tags: ['workload', 'assignment'],
      effectiveDate: new Date()
    });
  }

  /**
   * Records recognition for fairness tracking
   */
  async recordRecognition(
    employeeId: string,
    initiatedBy: string,
    organizationId: string,
    recognitionDetails: any,
    value?: number
  ): Promise<FairnessRecord> {
    return await this.recordFairnessEvent({
      employeeId,
      organizationId,
      recordType: 'recognition',
      details: {
        type: recognitionDetails.type,
        reason: recognitionDetails.reason,
        public: recognitionDetails.public || false,
        points: recognitionDetails.points
      },
      impact: 'positive',
      value: value ? value.toString() : undefined,
      initiatedBy,
      category: 'performance',
      tags: ['recognition', recognitionDetails.type],
      effectiveDate: new Date()
    });
  }

  /**
   * Gets fairness insights for a specific employee
   */
  async getEmployeeFairnessInsights(employeeId: string): Promise<any> {
    const employee = await db
      .select()
      .from(users)
      .where(eq(users.id, employeeId))
      .limit(1);

    if (!employee.length) {
      throw new Error('Employee not found');
    }

    const organizationId = employee[0].organizationId!;

    // Get employee's fairness records
    const records = await db
      .select()
      .from(fairnessRecords)
      .where(eq(fairnessRecords.employeeId, employeeId))
      .orderBy(desc(fairnessRecords.createdAt))
      .limit(50);

    // Get organization-wide metrics for comparison
    const [workloadMetrics, recognitionMetrics] = await Promise.all([
      this.getWorkloadMetrics(organizationId),
      this.getRecognitionMetrics(organizationId)
    ]);

    const employeeWorkload = workloadMetrics.find(m => m.userId === employeeId);
    const employeeRecognition = recognitionMetrics.find(m => m.userId === employeeId);

    // Calculate percentiles
    const workloadPercentile = employeeWorkload 
      ? this.calculatePercentile(workloadMetrics.map(m => m.taskCount), employeeWorkload.taskCount)
      : 0;

    const recognitionPercentile = employeeRecognition
      ? this.calculatePercentile(recognitionMetrics.map(m => m.totalPoints), employeeRecognition.totalPoints)
      : 0;

    return {
      employee: employee[0],
      workloadPercentile,
      recognitionPercentile,
      recentRecords: records,
      fairnessScore: this.calculateEmployeeFairnessScore(workloadPercentile, recognitionPercentile),
      insights: {
        workloadStatus: workloadPercentile > 75 ? 'overloaded' : workloadPercentile < 25 ? 'underutilized' : 'balanced',
        recognitionStatus: recognitionPercentile > 75 ? 'highly_recognized' : recognitionPercentile < 25 ? 'under_recognized' : 'appropriately_recognized'
      }
    };
  }

  private calculatePercentile(values: number[], value: number): number {
    const sorted = values.sort((a, b) => a - b);
    const index = sorted.indexOf(value);
    return Math.round((index / (sorted.length - 1)) * 100);
  }

  private calculateEmployeeFairnessScore(workloadPercentile: number, recognitionPercentile: number): number {
    // Ideal fairness means balanced workload (around 50th percentile) and appropriate recognition
    const workloadBalance = 100 - Math.abs(workloadPercentile - 50);
    const recognitionBalance = recognitionPercentile; // Higher is better for recognition
    
    return Math.round((workloadBalance + recognitionBalance) / 2);
  }
}

export const fairnessEngine = new FairnessEngine();