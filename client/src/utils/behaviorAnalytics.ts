export interface BehaviorPattern {
  userId: string;
  patternType: 'productivity' | 'collaboration' | 'timing' | 'quality' | 'workload';
  pattern: string;
  confidence: number; // 0-1
  impact: 'positive' | 'negative' | 'neutral';
  frequency: number;
  lastObserved: Date;
  recommendations: string[];
  data?: any;
}

export interface ProductivityTrend {
  userId: string;
  timeframe: 'daily' | 'weekly' | 'monthly';
  metric: 'completion_rate' | 'task_velocity' | 'quality_score' | 'deadline_adherence';
  trend: 'improving' | 'declining' | 'stable';
  changePercentage: number;
  currentValue: number;
  previousValue: number;
  benchmarkValue?: number;
}

export interface BehaviorInsight {
  id: string;
  userId: string;
  type: 'strength' | 'opportunity' | 'risk' | 'anomaly';
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  actionable: boolean;
  recommendations: string[];
  supportingData: any;
  timestamp: Date;
}

export interface UserBehaviorProfile {
  userId: string;
  workingHours: {
    preferredStart: number; // 0-23 hours
    preferredEnd: number;
    peakProductivityHour: number;
    weekdayPattern: number[]; // Monday=0, productivity score for each day
  };
  taskPreferences: {
    preferredTaskTypes: string[];
    averageTaskDuration: number; // minutes
    multitaskingTendency: number; // 0-1
    complexityPreference: 'simple' | 'moderate' | 'complex';
  };
  collaborationStyle: {
    communicationFrequency: number; // messages per day
    responseTime: number; // average minutes
    teamInteractionScore: number; // 0-1
    mentorshipActivity: number; // 0-1
  };
  performanceCharacteristics: {
    consistencyScore: number; // 0-1
    deadlineReliability: number; // 0-1
    qualityConsistency: number; // 0-1
    improvementRate: number; // month-over-month growth
  };
}

export class BehaviorAnalytics {
  private tasks: any[];
  private users: any[];
  private messages: any[];
  private currentUser: any;

  constructor(tasks: any[], users: any[], currentUser: any, messages: any[] = []) {
    this.tasks = tasks || [];
    this.users = users || [];
    this.messages = messages || [];
    this.currentUser = currentUser;
  }

  // Main analysis methods
  analyzeUserBehaviorPatterns(userId: string): BehaviorPattern[] {
    const patterns: BehaviorPattern[] = [];
    const userTasks = this.tasks.filter(task => task.assigneeId === userId);
    
    if (userTasks.length < 3) return patterns;

    patterns.push(...this.analyzeProductivityPatterns(userId, userTasks));
    patterns.push(...this.analyzeTimingPatterns(userId, userTasks));
    patterns.push(...this.analyzeQualityPatterns(userId, userTasks));
    patterns.push(...this.analyzeWorkloadPatterns(userId, userTasks));
    patterns.push(...this.analyzeCollaborationPatterns(userId));

    return patterns.filter(pattern => pattern.confidence > 0.6);
  }

  generateProductivityTrends(userId: string): ProductivityTrend[] {
    const trends: ProductivityTrend[] = [];
    const userTasks = this.tasks.filter(task => task.assigneeId === userId);
    
    if (userTasks.length < 5) return trends;

    // Analyze different timeframes
    trends.push(...this.analyzeDailyTrends(userId, userTasks));
    trends.push(...this.analyzeWeeklyTrends(userId, userTasks));
    trends.push(...this.analyzeMonthlyTrends(userId, userTasks));

    return trends;
  }

  generateBehaviorInsights(userId: string): BehaviorInsight[] {
    const insights: BehaviorInsight[] = [];
    const patterns = this.analyzeUserBehaviorPatterns(userId);
    const trends = this.generateProductivityTrends(userId);
    const profile = this.generateUserBehaviorProfile(userId);

    // Generate insights from patterns
    insights.push(...this.insightsFromPatterns(patterns, userId));
    
    // Generate insights from trends
    insights.push(...this.insightsFromTrends(trends, userId));
    
    // Generate insights from profile analysis
    insights.push(...this.insightsFromProfile(profile, userId));

    return insights.sort((a, b) => {
      const severityOrder = { high: 3, medium: 2, low: 1 };
      return severityOrder[b.severity] - severityOrder[a.severity];
    });
  }

  generateUserBehaviorProfile(userId: string): UserBehaviorProfile {
    const userTasks = this.tasks.filter(task => task.assigneeId === userId);
    const userMessages = this.messages.filter(msg => 
      msg.senderId === userId || msg.receiverId === userId
    );

    return {
      userId,
      workingHours: this.analyzeWorkingHours(userTasks),
      taskPreferences: this.analyzeTaskPreferences(userTasks),
      collaborationStyle: this.analyzeCollaborationStyle(userId, userMessages),
      performanceCharacteristics: this.analyzePerformanceCharacteristics(userTasks)
    };
  }

  // Productivity pattern analysis
  private analyzeProductivityPatterns(userId: string, userTasks: any[]): BehaviorPattern[] {
    const patterns: BehaviorPattern[] = [];
    
    // Analyze completion velocity patterns
    const weeklyCompletions = this.getWeeklyCompletionCounts(userTasks);
    const velocityTrend = this.calculateTrend(weeklyCompletions);
    
    if (velocityTrend.strength > 0.7) {
      patterns.push({
        userId,
        patternType: 'productivity',
        pattern: velocityTrend.direction === 'increasing' ? 'accelerating_velocity' : 'declining_velocity',
        confidence: velocityTrend.strength,
        impact: velocityTrend.direction === 'increasing' ? 'positive' : 'negative',
        frequency: weeklyCompletions.length,
        lastObserved: new Date(),
        recommendations: velocityTrend.direction === 'increasing' 
          ? ['Maintain current momentum', 'Consider taking on more complex tasks']
          : ['Review workload balance', 'Identify productivity blockers', 'Consider time management training'],
        data: { weeklyCompletions, trend: velocityTrend }
      });
    }

    // Analyze burst vs steady patterns
    const completionGaps = this.analyzeCompletionGaps(userTasks);
    if (completionGaps.burstPattern > 0.6) {
      patterns.push({
        userId,
        patternType: 'productivity',
        pattern: 'burst_worker',
        confidence: completionGaps.burstPattern,
        impact: 'neutral',
        frequency: completionGaps.burstCount,
        lastObserved: new Date(),
        recommendations: [
          'Consider spreading workload more evenly',
          'Plan for consistent daily progress',
          'Use time-blocking techniques'
        ],
        data: completionGaps
      });
    }

    return patterns;
  }

  private analyzeTimingPatterns(userId: string, userTasks: any[]): BehaviorPattern[] {
    const patterns: BehaviorPattern[] = [];
    
    // Analyze deadline patterns
    const deadlinePerformance = this.analyzeDeadlinePerformance(userTasks);
    
    if (deadlinePerformance.earlyCompletionRate > 0.8) {
      patterns.push({
        userId,
        patternType: 'timing',
        pattern: 'early_completer',
        confidence: deadlinePerformance.earlyCompletionRate,
        impact: 'positive',
        frequency: deadlinePerformance.totalCompleted,
        lastObserved: new Date(),
        recommendations: [
          'Excellent deadline management',
          'Consider mentoring others on time management',
          'May be ready for more challenging deadlines'
        ],
        data: deadlinePerformance
      });
    } else if (deadlinePerformance.lateCompletionRate > 0.4) {
      patterns.push({
        userId,
        patternType: 'timing',
        pattern: 'deadline_struggles',
        confidence: deadlinePerformance.lateCompletionRate,
        impact: 'negative',
        frequency: deadlinePerformance.totalCompleted,
        lastObserved: new Date(),
        recommendations: [
          'Review task estimation skills',
          'Break large tasks into smaller milestones',
          'Consider deadline buffer time',
          'Time management training may help'
        ],
        data: deadlinePerformance
      });
    }

    // Analyze last-minute patterns
    const lastMinutePattern = this.analyzeLastMinuteCompletion(userTasks);
    if (lastMinutePattern.frequency > 0.5) {
      patterns.push({
        userId,
        patternType: 'timing',
        pattern: 'last_minute_rush',
        confidence: lastMinutePattern.frequency,
        impact: 'negative',
        frequency: lastMinutePattern.count,
        lastObserved: new Date(),
        recommendations: [
          'Start tasks earlier in the timeline',
          'Use daily progress tracking',
          'Set intermediate deadlines'
        ],
        data: lastMinutePattern
      });
    }

    return patterns;
  }

  private analyzeQualityPatterns(userId: string, userTasks: any[]): BehaviorPattern[] {
    const patterns: BehaviorPattern[] = [];
    const ratedTasks = userTasks.filter(task => task.rating && task.rating > 0);
    
    if (ratedTasks.length < 3) return patterns;

    const qualityTrend = this.analyzeQualityTrend(ratedTasks);
    
    if (qualityTrend.consistency > 0.8 && qualityTrend.averageRating >= 4) {
      patterns.push({
        userId,
        patternType: 'quality',
        pattern: 'consistent_high_quality',
        confidence: qualityTrend.consistency,
        impact: 'positive',
        frequency: ratedTasks.length,
        lastObserved: new Date(),
        recommendations: [
          'Maintain quality standards',
          'Consider quality mentorship role',
          'Document best practices for team'
        ],
        data: qualityTrend
      });
    } else if (qualityTrend.variance > 1.5) {
      patterns.push({
        userId,
        patternType: 'quality',
        pattern: 'inconsistent_quality',
        confidence: Math.min(qualityTrend.variance / 2, 1),
        impact: 'negative',
        frequency: ratedTasks.length,
        lastObserved: new Date(),
        recommendations: [
          'Establish quality checklists',
          'Review completed work before submission',
          'Seek feedback on quality improvement'
        ],
        data: qualityTrend
      });
    }

    return patterns;
  }

  private analyzeWorkloadPatterns(userId: string, userTasks: any[]): BehaviorPattern[] {
    const patterns: BehaviorPattern[] = [];
    
    const workloadAnalysis = this.analyzeWorkloadBalance(userTasks);
    
    if (workloadAnalysis.overloadFrequency > 0.6) {
      patterns.push({
        userId,
        patternType: 'workload',
        pattern: 'chronic_overload',
        confidence: workloadAnalysis.overloadFrequency,
        impact: 'negative',
        frequency: workloadAnalysis.overloadPeriods,
        lastObserved: new Date(),
        recommendations: [
          'Review task distribution',
          'Consider delegation opportunities',
          'Discuss workload with manager',
          'Prioritize high-impact tasks'
        ],
        data: workloadAnalysis
      });
    } else if (workloadAnalysis.underutilizationFrequency > 0.4) {
      patterns.push({
        userId,
        patternType: 'workload',
        pattern: 'underutilized_capacity',
        confidence: workloadAnalysis.underutilizationFrequency,
        impact: 'neutral',
        frequency: workloadAnalysis.underutilizedPeriods,
        lastObserved: new Date(),
        recommendations: [
          'Consider taking on additional responsibilities',
          'Explore skill development opportunities',
          'Volunteer for new projects'
        ],
        data: workloadAnalysis
      });
    }

    return patterns;
  }

  private analyzeCollaborationPatterns(userId: string): BehaviorPattern[] {
    const patterns: BehaviorPattern[] = [];
    const userMessages = this.messages.filter(msg => 
      msg.senderId === userId || msg.receiverId === userId
    );

    if (userMessages.length < 10) return patterns;

    const collaborationMetrics = this.analyzeCollaborationMetrics(userId, userMessages);
    
    if (collaborationMetrics.responseTime < 60 && collaborationMetrics.initiationRate > 0.3) {
      patterns.push({
        userId,
        patternType: 'collaboration',
        pattern: 'active_collaborator',
        confidence: 0.8,
        impact: 'positive',
        frequency: userMessages.length,
        lastObserved: new Date(),
        recommendations: [
          'Great collaboration skills',
          'Consider team lead opportunities',
          'Help mentor less active team members'
        ],
        data: collaborationMetrics
      });
    } else if (collaborationMetrics.responseTime > 240 || collaborationMetrics.initiationRate < 0.1) {
      patterns.push({
        userId,
        patternType: 'collaboration',
        pattern: 'limited_collaboration',
        confidence: 0.7,
        impact: 'negative',
        frequency: userMessages.length,
        lastObserved: new Date(),
        recommendations: [
          'Increase team communication',
          'Set up regular check-ins',
          'Participate more in team discussions'
        ],
        data: collaborationMetrics
      });
    }

    return patterns;
  }

  // Helper methods for trend analysis
  private getWeeklyCompletionCounts(tasks: any[]): number[] {
    const weeks = {};
    const completedTasks = tasks.filter(task => task.status === 'Completed' && task.completedAt);
    
    completedTasks.forEach(task => {
      const date = new Date(task.completedAt);
      const weekKey = this.getWeekKey(date);
      weeks[weekKey] = (weeks[weekKey] || 0) + 1;
    });

    return Object.values(weeks);
  }

  private calculateTrend(values: number[]): { direction: 'increasing' | 'decreasing' | 'stable', strength: number } {
    if (values.length < 2) return { direction: 'stable', strength: 0 };
    
    let increases = 0;
    let decreases = 0;
    
    for (let i = 1; i < values.length; i++) {
      if (values[i] > values[i-1]) increases++;
      else if (values[i] < values[i-1]) decreases++;
    }
    
    const total = values.length - 1;
    const increaseRatio = increases / total;
    const decreaseRatio = decreases / total;
    
    if (increaseRatio > 0.6) {
      return { direction: 'increasing', strength: increaseRatio };
    } else if (decreaseRatio > 0.6) {
      return { direction: 'decreasing', strength: decreaseRatio };
    } else {
      return { direction: 'stable', strength: Math.max(increaseRatio, decreaseRatio) };
    }
  }

  private analyzeCompletionGaps(tasks: any[]): any {
    const completedTasks = tasks
      .filter(task => task.status === 'Completed' && task.completedAt)
      .sort((a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime());

    const gaps = [];
    for (let i = 1; i < completedTasks.length; i++) {
      const gap = new Date(completedTasks[i].completedAt).getTime() - 
                  new Date(completedTasks[i-1].completedAt).getTime();
      gaps.push(gap / (1000 * 60 * 60 * 24)); // Convert to days
    }

    const avgGap = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
    const shortGaps = gaps.filter(gap => gap <= 1).length; // Same day or next day
    const burstPattern = shortGaps / gaps.length;

    return {
      averageGap: avgGap,
      burstPattern,
      burstCount: shortGaps,
      totalGaps: gaps.length
    };
  }

  private analyzeDeadlinePerformance(tasks: any[]): any {
    const completedTasks = tasks.filter(task => 
      task.status === 'Completed' && task.completedAt && task.dueDate
    );

    if (completedTasks.length === 0) {
      return { earlyCompletionRate: 0, lateCompletionRate: 0, totalCompleted: 0 };
    }

    let early = 0;
    let onTime = 0;
    let late = 0;

    completedTasks.forEach(task => {
      const completed = new Date(task.completedAt);
      const due = new Date(task.dueDate);
      
      if (completed < due) {
        early++;
      } else if (completed.toDateString() === due.toDateString()) {
        onTime++;
      } else {
        late++;
      }
    });

    return {
      earlyCompletionRate: early / completedTasks.length,
      onTimeCompletionRate: onTime / completedTasks.length,
      lateCompletionRate: late / completedTasks.length,
      totalCompleted: completedTasks.length,
      early,
      onTime,
      late
    };
  }

  private analyzeLastMinuteCompletion(tasks: any[]): any {
    const completedTasks = tasks.filter(task => 
      task.status === 'Completed' && task.completedAt && task.dueDate
    );

    const lastMinuteTasks = completedTasks.filter(task => {
      const completed = new Date(task.completedAt);
      const due = new Date(task.dueDate);
      const hoursDiff = (due.getTime() - completed.getTime()) / (1000 * 60 * 60);
      return hoursDiff <= 24 && hoursDiff >= 0; // Completed within 24 hours of deadline
    });

    return {
      frequency: completedTasks.length > 0 ? lastMinuteTasks.length / completedTasks.length : 0,
      count: lastMinuteTasks.length,
      total: completedTasks.length
    };
  }

  private analyzeQualityTrend(ratedTasks: any[]): any {
    const ratings = ratedTasks.map(task => task.rating);
    const average = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
    
    const variance = ratings.reduce((sum, rating) => 
      sum + Math.pow(rating - average, 2), 0
    ) / ratings.length;

    // Calculate trend over time
    const sortedTasks = ratedTasks.sort((a, b) => 
      new Date(a.completedAt || a.updatedAt).getTime() - 
      new Date(b.completedAt || b.updatedAt).getTime()
    );

    const firstHalf = sortedTasks.slice(0, Math.floor(sortedTasks.length / 2));
    const secondHalf = sortedTasks.slice(Math.floor(sortedTasks.length / 2));

    const firstHalfAvg = firstHalf.reduce((sum, task) => sum + task.rating, 0) / firstHalf.length;
    const secondHalfAvg = secondHalf.reduce((sum, task) => sum + task.rating, 0) / secondHalf.length;

    return {
      averageRating: average,
      variance,
      consistency: Math.max(0, 1 - variance / 2), // 0-1 scale
      trend: secondHalfAvg - firstHalfAvg,
      improvement: secondHalfAvg > firstHalfAvg
    };
  }

  private analyzeWorkloadBalance(tasks: any[]): any {
    // Group tasks by week
    const weeklyWorkload = {};
    
    tasks.forEach(task => {
      const date = new Date(task.createdAt);
      const weekKey = this.getWeekKey(date);
      weeklyWorkload[weekKey] = (weeklyWorkload[weekKey] || 0) + 1;
    });

    const workloads = Object.values(weeklyWorkload) as number[];
    const avgWorkload = workloads.reduce((sum, w) => sum + w, 0) / workloads.length;
    
    const overloadPeriods = workloads.filter(w => w > avgWorkload * 1.5).length;
    const underutilizedPeriods = workloads.filter(w => w < avgWorkload * 0.5).length;

    return {
      averageWorkload: avgWorkload,
      overloadFrequency: overloadPeriods / workloads.length,
      underutilizationFrequency: underutilizedPeriods / workloads.length,
      overloadPeriods,
      underutilizedPeriods,
      totalPeriods: workloads.length
    };
  }

  private analyzeCollaborationMetrics(userId: string, messages: any[]): any {
    const sentMessages = messages.filter(msg => msg.senderId === userId);
    const receivedMessages = messages.filter(msg => msg.receiverId === userId);
    
    // Calculate response times
    const responseTimes = [];
    receivedMessages.forEach(received => {
      const response = sentMessages.find(sent => 
        new Date(sent.createdAt) > new Date(received.createdAt) &&
        new Date(sent.createdAt).getTime() - new Date(received.createdAt).getTime() < 24 * 60 * 60 * 1000 // Within 24 hours
      );
      
      if (response) {
        const responseTime = new Date(response.createdAt).getTime() - new Date(received.createdAt).getTime();
        responseTimes.push(responseTime / (1000 * 60)); // Convert to minutes
      }
    });

    const avgResponseTime = responseTimes.length > 0 
      ? responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length 
      : 0;

    return {
      responseTime: avgResponseTime,
      initiationRate: sentMessages.length / (sentMessages.length + receivedMessages.length),
      messagesPerDay: messages.length / 30, // Assuming 30-day period
      responsiveness: responseTimes.length / receivedMessages.length
    };
  }

  // Additional helper methods for profile generation
  private analyzeWorkingHours(tasks: any[]): any {
    const completionTimes = tasks
      .filter(task => task.completedAt)
      .map(task => new Date(task.completedAt).getHours());

    if (completionTimes.length === 0) {
      return {
        preferredStart: 9,
        preferredEnd: 17,
        peakProductivityHour: 14,
        weekdayPattern: [1, 1, 1, 1, 1, 0.5, 0.5]
      };
    }

    const hourCounts = {};
    completionTimes.forEach(hour => {
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });

    const peakHour = Object.keys(hourCounts).reduce((peak, hour) => 
      hourCounts[hour] > hourCounts[peak] ? hour : peak
    );

    return {
      preferredStart: Math.min(...completionTimes),
      preferredEnd: Math.max(...completionTimes),
      peakProductivityHour: parseInt(peakHour),
      weekdayPattern: [1, 1, 1, 1, 1, 0.5, 0.5] // Default pattern
    };
  }

  private analyzeTaskPreferences(tasks: any[]): any {
    const taskTypes = {};
    const durations = [];

    tasks.forEach(task => {
      taskTypes[task.type] = (taskTypes[task.type] || 0) + 1;
      
      if (task.createdAt && task.completedAt) {
        const duration = new Date(task.completedAt).getTime() - new Date(task.createdAt).getTime();
        durations.push(duration / (1000 * 60)); // Convert to minutes
      }
    });

    const preferredTypes = Object.keys(taskTypes)
      .sort((a, b) => taskTypes[b] - taskTypes[a])
      .slice(0, 3);

    const avgDuration = durations.length > 0 
      ? durations.reduce((sum, d) => sum + d, 0) / durations.length 
      : 0;

    return {
      preferredTaskTypes: preferredTypes,
      averageTaskDuration: avgDuration,
      multitaskingTendency: 0.5, // Default value
      complexityPreference: avgDuration > 480 ? 'complex' : avgDuration > 120 ? 'moderate' : 'simple'
    };
  }

  private analyzeCollaborationStyle(userId: string, messages: any[]): any {
    const sentMessages = messages.filter(msg => msg.senderId === userId);
    const avgResponseTime = this.analyzeCollaborationMetrics(userId, messages).responseTime;

    return {
      communicationFrequency: sentMessages.length / 30, // Messages per day
      responseTime: avgResponseTime,
      teamInteractionScore: Math.min(sentMessages.length / 100, 1), // 0-1 scale
      mentorshipActivity: 0.5 // Default value
    };
  }

  private analyzePerformanceCharacteristics(tasks: any[]): any {
    const completedTasks = tasks.filter(task => task.status === 'Completed');
    const ratedTasks = completedTasks.filter(task => task.rating && task.rating > 0);
    
    if (completedTasks.length === 0) {
      return {
        consistencyScore: 0,
        deadlineReliability: 0,
        qualityConsistency: 0,
        improvementRate: 0
      };
    }

    const deadlinePerf = this.analyzeDeadlinePerformance(tasks);
    const qualityTrend = ratedTasks.length > 0 ? this.analyzeQualityTrend(ratedTasks) : { consistency: 0, trend: 0 };

    return {
      consistencyScore: Math.min(completedTasks.length / 20, 1), // Based on completion volume
      deadlineReliability: 1 - deadlinePerf.lateCompletionRate,
      qualityConsistency: qualityTrend.consistency,
      improvementRate: Math.max(0, qualityTrend.trend / 5) // Normalize to 0-1 scale
    };
  }

  // Insight generation methods
  private insightsFromPatterns(patterns: BehaviorPattern[], userId: string): BehaviorInsight[] {
    const insights: BehaviorInsight[] = [];

    patterns.forEach(pattern => {
      const insight: BehaviorInsight = {
        id: `pattern_${pattern.patternType}_${pattern.pattern}`,
        userId,
        type: pattern.impact === 'positive' ? 'strength' : 
              pattern.impact === 'negative' ? 'opportunity' : 'anomaly',
        title: this.getPatternTitle(pattern),
        description: this.getPatternDescription(pattern),
        severity: pattern.confidence > 0.8 ? 'high' : pattern.confidence > 0.6 ? 'medium' : 'low',
        actionable: pattern.recommendations.length > 0,
        recommendations: pattern.recommendations,
        supportingData: pattern.data,
        timestamp: new Date()
      };

      insights.push(insight);
    });

    return insights;
  }

  private insightsFromTrends(trends: ProductivityTrend[], userId: string): BehaviorInsight[] {
    const insights: BehaviorInsight[] = [];

    trends.forEach(trend => {
      if (Math.abs(trend.changePercentage) > 20) { // Significant change
        insights.push({
          id: `trend_${trend.metric}_${trend.timeframe}`,
          userId,
          type: trend.trend === 'improving' ? 'strength' : 
                trend.trend === 'declining' ? 'risk' : 'anomaly',
          title: `${trend.metric.replace('_', ' ').toUpperCase()} ${trend.trend}`,
          description: `Your ${trend.metric.replace('_', ' ')} has ${trend.trend} by ${Math.abs(trend.changePercentage)}% over the ${trend.timeframe} period.`,
          severity: Math.abs(trend.changePercentage) > 40 ? 'high' : 'medium',
          actionable: true,
          recommendations: this.getTrendRecommendations(trend),
          supportingData: trend,
          timestamp: new Date()
        });
      }
    });

    return insights;
  }

  private insightsFromProfile(profile: UserBehaviorProfile, userId: string): BehaviorInsight[] {
    const insights: BehaviorInsight[] = [];

    // Analyze working hours optimization
    if (profile.workingHours.peakProductivityHour < 10 || profile.workingHours.peakProductivityHour > 16) {
      insights.push({
        id: 'working_hours_optimization',
        userId,
        type: 'opportunity',
        title: 'Working Hours Optimization Opportunity',
        description: `Your peak productivity occurs at ${profile.workingHours.peakProductivityHour}:00, which may not align with typical business hours.`,
        severity: 'medium',
        actionable: true,
        recommendations: [
          'Consider adjusting your schedule to leverage peak productivity',
          'Discuss flexible working hours with your manager',
          'Schedule important tasks during your peak hours'
        ],
        supportingData: profile.workingHours,
        timestamp: new Date()
      });
    }

    // Analyze collaboration style
    if (profile.collaborationStyle.responseTime > 240) { // 4+ hours
      insights.push({
        id: 'collaboration_responsiveness',
        userId,
        type: 'opportunity',
        title: 'Improve Communication Responsiveness',
        description: `Your average response time is ${Math.round(profile.collaborationStyle.responseTime)} minutes, which may impact team collaboration.`,
        severity: 'medium',
        actionable: true,
        recommendations: [
          'Set up message notifications',
          'Check messages more frequently throughout the day',
          'Communicate your availability to the team'
        ],
        supportingData: profile.collaborationStyle,
        timestamp: new Date()
      });
    }

    return insights;
  }

  // Helper methods
  private getWeekKey(date: Date): string {
    const year = date.getFullYear();
    const week = Math.ceil(((date.getTime() - new Date(year, 0, 1).getTime()) / 86400000 + 1) / 7);
    return `${year}-W${week}`;
  }

  private getPatternTitle(pattern: BehaviorPattern): string {
    const titles = {
      'accelerating_velocity': 'Accelerating Task Completion',
      'declining_velocity': 'Declining Productivity Trend',
      'burst_worker': 'Burst Working Pattern',
      'early_completer': 'Excellent Deadline Management',
      'deadline_struggles': 'Deadline Management Challenges',
      'last_minute_rush': 'Last-Minute Completion Pattern',
      'consistent_high_quality': 'Consistent High-Quality Work',
      'inconsistent_quality': 'Quality Consistency Opportunity',
      'chronic_overload': 'Chronic Workload Issues',
      'underutilized_capacity': 'Underutilized Capacity',
      'active_collaborator': 'Strong Collaboration Skills',
      'limited_collaboration': 'Limited Team Collaboration'
    };
    return titles[pattern.pattern] || pattern.pattern;
  }

  private getPatternDescription(pattern: BehaviorPattern): string {
    const descriptions = {
      'accelerating_velocity': 'Your task completion rate has been steadily increasing, showing improved productivity.',
      'declining_velocity': 'Your task completion rate has been declining, which may indicate workload or motivation issues.',
      'burst_worker': 'You tend to complete multiple tasks in short bursts rather than steady progress.',
      'early_completer': 'You consistently complete tasks ahead of their deadlines.',
      'deadline_struggles': 'You frequently complete tasks after their due dates.',
      'last_minute_rush': 'You often complete tasks very close to their deadlines.',
      'consistent_high_quality': 'You consistently deliver high-quality work with good ratings.',
      'inconsistent_quality': 'Your work quality varies significantly between tasks.',
      'chronic_overload': 'You frequently have more tasks than optimal for productivity.',
      'underutilized_capacity': 'You often have capacity for additional work.',
      'active_collaborator': 'You actively communicate and collaborate with team members.',
      'limited_collaboration': 'Your team communication could be more frequent.'
    };
    return descriptions[pattern.pattern] || `Pattern: ${pattern.pattern}`;
  }

  private getTrendRecommendations(trend: ProductivityTrend): string[] {
    const recommendations = {
      'completion_rate': {
        'improving': ['Maintain current momentum', 'Consider taking on more challenging tasks'],
        'declining': ['Review your current workload', 'Identify potential blockers', 'Consider time management techniques']
      },
      'task_velocity': {
        'improving': ['Great progress! Keep up the current approach', 'Share your strategies with the team'],
        'declining': ['Break down large tasks into smaller chunks', 'Review your daily planning process']
      },
      'quality_score': {
        'improving': ['Excellent quality improvement', 'Consider mentoring others on quality practices'],
        'declining': ['Review quality standards', 'Seek feedback before task completion', 'Create quality checklists']
      },
      'deadline_adherence': {
        'improving': ['Great deadline management improvement', 'Help team members with planning'],
        'declining': ['Review task estimation', 'Add buffer time to deadlines', 'Use project management tools']
      }
    };

    return recommendations[trend.metric]?.[trend.trend] || ['Continue monitoring this metric'];
  }

  // Daily, weekly, monthly trend analysis
  private analyzeDailyTrends(userId: string, userTasks: any[]): ProductivityTrend[] {
    // Implementation for daily trend analysis
    return [];
  }

  private analyzeWeeklyTrends(userId: string, userTasks: any[]): ProductivityTrend[] {
    // Implementation for weekly trend analysis
    return [];
  }

  private analyzeMonthlyTrends(userId: string, userTasks: any[]): ProductivityTrend[] {
    // Implementation for monthly trend analysis
    return [];
  }
}