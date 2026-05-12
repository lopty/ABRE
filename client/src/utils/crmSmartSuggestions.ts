// CRM Smart Suggestions Engine for Effective Lead Management
export interface CRMSuggestion {
  id: string;
  type: 'follow_up' | 'priority' | 'conversion' | 'assignment' | 'temperature' | 'channel' | 'timing' | 'workload';
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  action: string;
  data: any;
  targetRole: 'assigner' | 'assignee' | 'both';
  isReminder?: boolean;
}

export interface ClientData {
  id: string;
  name: string;
  company: string;
  email?: string;
  phone?: string;
  status: 'lead' | 'prospect' | 'active' | 'inactive' | 'not_qualified';
  value: number;
  lastReachedOut?: string;
  reachOutChannels?: string[];
  notes?: string;
  leadTemperature: 'hot' | 'cold';
  assignedUserId?: string;
  createdByUserId: string;
  successfulReachOuts?: number;
  unsuccessfulReachOuts?: number;
  totalReachOutAttempts?: number;
  createdAt: string;
  updatedAt: string;
  assignedUserName?: string;
}

export interface UserData {
  id: string;
  name: string;
  role: string;
}

export class CRMSmartSuggestionEngine {
  private clients: ClientData[];
  private users: UserData[];
  private currentUser: UserData;

  constructor(clients: ClientData[], users: UserData[], currentUser: UserData) {
    this.clients = clients;
    this.users = users;
    this.currentUser = currentUser;
  }

  // Generate CRM-specific intelligent suggestions
  generateSuggestions(): CRMSuggestion[] {
    const suggestions: CRMSuggestion[] = [];

    // Reminder notices for scheduled outreach
    suggestions.push(...this.generateScheduledReminders());
    
    // Follow-up suggestions
    suggestions.push(...this.generateFollowUpSuggestions());
    
    // Lead temperature optimization
    suggestions.push(...this.generateTemperatureSuggestions());
    
    // Conversion opportunity insights
    suggestions.push(...this.generateConversionSuggestions());
    
    // Assignment and workload suggestions
    suggestions.push(...this.generateAssignmentSuggestions());
    
    // Channel optimization suggestions
    suggestions.push(...this.generateChannelSuggestions());
    
    // Timing optimization
    suggestions.push(...this.generateTimingSuggestions());
    
    // Smart lead insights
    suggestions.push(...this.generateLeadInsights());

    // Priority-based sorting
    return suggestions.sort((a, b) => {
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
  }

  private generateScheduledReminders(): CRMSuggestion[] {
    const suggestions: CRMSuggestion[] = [];
    const scheduledReachOuts = JSON.parse(localStorage.getItem('scheduledReachOuts') || '[]');
    const now = new Date();
    
    // Check for upcoming scheduled outreach (within next 2 hours)
    const upcomingReminders = scheduledReachOuts.filter((scheduled: any) => {
      const scheduledDate = new Date(scheduled.scheduledDate);
      const timeDiff = scheduledDate.getTime() - now.getTime();
      const hoursUntil = timeDiff / (1000 * 60 * 60);
      return hoursUntil > 0 && hoursUntil <= 2;
    });

    upcomingReminders.forEach((reminder: any) => {
      const client = this.clients.find(c => c.id === reminder.clientId);
      if (client && client.assignedUserId === this.currentUser.id) {
        const scheduledDate = new Date(reminder.scheduledDate);
        const minutesUntil = Math.round((scheduledDate.getTime() - now.getTime()) / (1000 * 60));
        
        suggestions.push({
          id: `reminder-${reminder.clientId}`,
          type: 'follow_up',
          title: `Upcoming Outreach: ${client.name}`,
          description: `Scheduled ${reminder.channel} contact with ${client.name} (${client.company}) in ${minutesUntil} minutes. ${reminder.notes ? 'Notes: ' + reminder.notes : ''}`,
          priority: 'high',
          action: 'prepare-outreach',
          data: { client, reminder },
          targetRole: 'assignee',
          isReminder: true
        });
      }
    });

    // Check for overdue scheduled outreach
    const overdueReminders = scheduledReachOuts.filter((scheduled: any) => {
      const scheduledDate = new Date(scheduled.scheduledDate);
      return scheduledDate.getTime() < now.getTime();
    });

    if (overdueReminders.length > 0) {
      suggestions.push({
        id: 'overdue-outreach',
        type: 'follow_up',
        title: `${overdueReminders.length} Overdue Outreach Activities`,
        description: `You have missed scheduled outreach activities. Consider rescheduling or completing these contacts.`,
        priority: 'high',
        action: 'review-overdue',
        data: { overdueReminders },
        targetRole: 'assignee'
      });
    }

    return suggestions;
  }

  private generateFollowUpSuggestions(): CRMSuggestion[] {
    const suggestions: CRMSuggestion[] = [];
    const now = new Date();

    // Find leads that haven't been contacted recently
    const staleLeads = this.clients.filter(client => {
      if (!client.lastReachedOut) return true;
      
      const daysSinceContact = Math.floor((now.getTime() - new Date(client.lastReachedOut).getTime()) / (1000 * 60 * 60 * 24));
      
      // Hot leads need contact within 3 days, cold leads within 7 days
      const maxDays = client.leadTemperature === 'hot' ? 3 : 7;
      return daysSinceContact > maxDays && client.status !== 'inactive' && client.status !== 'not_qualified';
    });

    if (staleLeads.length > 0) {
      const hotStale = staleLeads.filter(c => c.leadTemperature === 'hot');
      const coldStale = staleLeads.filter(c => c.leadTemperature === 'cold');

      if (hotStale.length > 0) {
        suggestions.push({
          id: 'hot-leads-stale',
          type: 'follow_up',
          title: `${hotStale.length} Hot Leads Need Immediate Attention`,
          description: `Hot leads haven't been contacted in over 3 days. These high-priority prospects need immediate follow-up to prevent loss.`,
          priority: 'high',
          action: 'immediate-follow-up',
          data: { clients: hotStale },
          targetRole: 'assignee'
        });
      }

      if (coldStale.length > 0) {
        suggestions.push({
          id: 'cold-leads-stale',
          type: 'follow_up',
          title: `${coldStale.length} Cold Leads Need Follow-up`,
          description: `Cold leads haven't been contacted in over a week. Regular follow-up helps maintain engagement.`,
          priority: 'medium',
          action: 'schedule-follow-up',
          data: { clients: coldStale },
          targetRole: 'assignee'
        });
      }
    }

    // Find leads with multiple unsuccessful attempts
    const strugglingLeads = this.clients.filter(client => 
      (client.unsuccessfulReachOuts || 0) >= 3 && 
      (client.successfulReachOuts || 0) === 0 &&
      client.status !== 'not_qualified'
    );

    if (strugglingLeads.length > 0) {
      suggestions.push({
        id: 'struggling-leads',
        type: 'channel',
        title: `${strugglingLeads.length} Leads Need Channel Strategy Change`,
        description: `These leads have multiple unsuccessful contact attempts. Consider trying different communication channels or times.`,
        priority: 'medium',
        action: 'change-strategy',
        data: { clients: strugglingLeads },
        targetRole: 'assignee'
      });
    }

    return suggestions;
  }

  private generateTemperatureSuggestions(): CRMSuggestion[] {
    const suggestions: CRMSuggestion[] = [];

    // Find cold leads with recent successful contact - potential to heat up
    const heatingCandidates = this.clients.filter(client => {
      if (client.leadTemperature !== 'cold') return false;
      
      const recentSuccess = client.lastReachedOut && 
        Math.floor((new Date().getTime() - new Date(client.lastReachedOut).getTime()) / (1000 * 60 * 60 * 24)) <= 2 &&
        (client.successfulReachOuts || 0) > 0;
      
      return recentSuccess;
    });

    if (heatingCandidates.length > 0) {
      suggestions.push({
        id: 'heat-up-candidates',
        type: 'temperature',
        title: `${heatingCandidates.length} Leads Ready to Heat Up`,
        description: `These cold leads showed recent engagement. Consider marking as hot and increasing follow-up frequency.`,
        priority: 'medium',
        action: 'increase-temperature',
        data: { clients: heatingCandidates },
        targetRole: 'assignee'
      });
    }

    // Find hot leads with no recent activity - potential cooling
    const coolingCandidates = this.clients.filter(client => {
      if (client.leadTemperature !== 'hot') return false;
      
      const daysSinceContact = client.lastReachedOut 
        ? Math.floor((new Date().getTime() - new Date(client.lastReachedOut).getTime()) / (1000 * 60 * 60 * 24))
        : 999;
      
      return daysSinceContact > 5 || (client.unsuccessfulReachOuts || 0) > (client.successfulReachOuts || 0);
    });

    if (coolingCandidates.length > 0) {
      suggestions.push({
        id: 'cooling-hot-leads',
        type: 'temperature',
        title: `${coolingCandidates.length} Hot Leads May Be Cooling`,
        description: `Hot leads show signs of disengagement. Act quickly to re-engage or consider adjusting temperature.`,
        priority: 'high',
        action: 're-engage-hot',
        data: { clients: coolingCandidates },
        targetRole: 'assignee'
      });
    }

    return suggestions;
  }

  private generateConversionSuggestions(): CRMSuggestion[] {
    const suggestions: CRMSuggestion[] = [];

    // Find prospects ready for conversion to active
    const conversionCandidates = this.clients.filter(client => {
      const hasGoodEngagement = (client.successfulReachOuts || 0) >= 2;
      const isRecentlyActive = client.lastReachedOut && 
        Math.floor((new Date().getTime() - new Date(client.lastReachedOut).getTime()) / (1000 * 60 * 60 * 24)) <= 3;
      
      return client.status === 'prospect' && 
             client.leadTemperature === 'hot' && 
             hasGoodEngagement && 
             isRecentlyActive;
    });

    if (conversionCandidates.length > 0) {
      suggestions.push({
        id: 'conversion-ready',
        type: 'conversion',
        title: `${conversionCandidates.length} Prospects Ready for Conversion`,
        description: `Hot prospects with good engagement patterns are ready to become active clients. Consider proposing next steps.`,
        priority: 'high',
        action: 'propose-conversion',
        data: { clients: conversionCandidates },
        targetRole: 'assignee'
      });
    }

    // Find high-value leads that need more attention
    const highValueLeads = this.clients.filter(client => 
      (client.value || 0) > 10000 && 
      client.status === 'lead' && 
      !client.assignedUserId
    );

    if (highValueLeads.length > 0) {
      suggestions.push({
        id: 'high-value-unassigned',
        type: 'assignment',
        title: `${highValueLeads.length} High-Value Leads Need Assignment`,
        description: `Leads worth over $10k are unassigned. These should be prioritized and assigned to experienced team members.`,
        priority: 'high',
        action: 'assign-high-value',
        data: { clients: highValueLeads },
        targetRole: 'assigner'
      });
    }

    return suggestions;
  }

  private generateAssignmentSuggestions(): CRMSuggestion[] {
    const suggestions: CRMSuggestion[] = [];

    // Analyze workload distribution
    const userWorkload = new Map();
    this.users.forEach(user => {
      const assignedCount = this.clients.filter(c => c.assignedUserId === user.id).length;
      userWorkload.set(user.id, { user, count: assignedCount });
    });

    const workloadArray = Array.from(userWorkload.values());
    const averageWorkload = workloadArray.reduce((sum, w) => sum + w.count, 0) / workloadArray.length;

    // Find overloaded users
    const overloadedUsers = workloadArray.filter(w => w.count > averageWorkload * 1.5);
    const underloadedUsers = workloadArray.filter(w => w.count < averageWorkload * 0.5);

    if (overloadedUsers.length > 0 && underloadedUsers.length > 0) {
      suggestions.push({
        id: 'workload-imbalance',
        type: 'workload',
        title: 'Workload Imbalance Detected',
        description: `Some team members are handling significantly more leads than others. Consider redistributing for better efficiency.`,
        priority: 'medium',
        action: 'redistribute-leads',
        data: { overloaded: overloadedUsers, underloaded: underloadedUsers },
        targetRole: 'assigner'
      });
    }

    // Find unassigned leads
    const unassignedLeads = this.clients.filter(c => !c.assignedUserId && c.status !== 'inactive');
    if (unassignedLeads.length > 0) {
      suggestions.push({
        id: 'unassigned-leads',
        type: 'assignment',
        title: `${unassignedLeads.length} Leads Need Assignment`,
        description: `Unassigned leads are not receiving attention. Assign them to team members for proper follow-up.`,
        priority: 'medium',
        action: 'assign-leads',
        data: { clients: unassignedLeads },
        targetRole: 'assigner'
      });
    }

    return suggestions;
  }

  private generateChannelSuggestions(): CRMSuggestion[] {
    const suggestions: CRMSuggestion[] = [];

    // Analyze channel effectiveness
    const channelStats = new Map();
    this.clients.forEach(client => {
      if (client.reachOutChannels) {
        client.reachOutChannels.forEach(channel => {
          if (!channelStats.has(channel)) {
            channelStats.set(channel, { total: 0, successful: 0 });
          }
          const stats = channelStats.get(channel);
          stats.total += (client.totalReachOutAttempts || 0);
          stats.successful += (client.successfulReachOuts || 0);
        });
      }
    });

    // Find most effective channels
    const channelEffectiveness = Array.from(channelStats.entries())
      .map(([channel, stats]) => ({
        channel,
        effectiveness: stats.total > 0 ? (stats.successful / stats.total) * 100 : 0,
        total: stats.total
      }))
      .filter(c => c.total >= 5) // Only consider channels with at least 5 attempts
      .sort((a, b) => b.effectiveness - a.effectiveness);

    if (channelEffectiveness.length > 1) {
      const bestChannel = channelEffectiveness[0];
      const worstChannel = channelEffectiveness[channelEffectiveness.length - 1];
      
      if (bestChannel.effectiveness > worstChannel.effectiveness + 20) {
        suggestions.push({
          id: 'channel-optimization',
          type: 'channel',
          title: `${bestChannel.channel} is ${Math.round(bestChannel.effectiveness)}% More Effective`,
          description: `${bestChannel.channel} has ${Math.round(bestChannel.effectiveness)}% success rate vs ${Math.round(worstChannel.effectiveness)}% for ${worstChannel.channel}. Consider focusing on more effective channels.`,
          priority: 'low',
          action: 'optimize-channels',
          data: { bestChannel, worstChannel, allChannels: channelEffectiveness },
          targetRole: 'both'
        });
      }
    }

    return suggestions;
  }

  private generateTimingSuggestions(): CRMSuggestion[] {
    const suggestions: CRMSuggestion[] = [];
    const now = new Date();
    const currentHour = now.getHours();
    const currentDay = now.getDay(); // 0 = Sunday, 6 = Saturday

    // Weekend work reminder
    if (currentDay === 0 || currentDay === 6) {
      const weekendLeads = this.clients.filter(c => 
        c.assignedUserId === this.currentUser.id && 
        c.leadTemperature === 'hot' &&
        c.lastReachedOut &&
        Math.floor((now.getTime() - new Date(c.lastReachedOut).getTime()) / (1000 * 60 * 60 * 24)) >= 2
      );

      if (weekendLeads.length > 0) {
        suggestions.push({
          id: 'weekend-hot-leads',
          type: 'timing',
          title: `${weekendLeads.length} Hot Leads Need Weekend Attention`,
          description: `Hot leads haven't been contacted recently. Consider quick check-ins even on weekends to maintain momentum.`,
          priority: 'medium',
          action: 'weekend-outreach',
          data: { clients: weekendLeads },
          targetRole: 'assignee'
        });
      }
    }

    // End of day summary
    if (currentHour >= 17 && currentHour <= 19) {
      const todayActivity = this.clients.filter(c => {
        if (!c.lastReachedOut || c.assignedUserId !== this.currentUser.id) return false;
        const contactDate = new Date(c.lastReachedOut);
        return contactDate.toDateString() === now.toDateString();
      });

      if (todayActivity.length > 0) {
        suggestions.push({
          id: 'daily-summary',
          type: 'timing',
          title: `Today's Activity: ${todayActivity.length} Contacts Made`,
          description: `You've been active today! Consider scheduling follow-ups for tomorrow and reviewing any next steps needed.`,
          priority: 'low',
          action: 'plan-tomorrow',
          data: { todayContacts: todayActivity },
          targetRole: 'assignee'
        });
      }
    }

    return suggestions;
  }

  // Smart lead insights based on data patterns
  generateLeadInsights(): CRMSuggestion[] {
    const suggestions: CRMSuggestion[] = [];
    
    // Identify high-scoring leads that need attention
    const scoredLeads = this.clients.map(client => ({
      ...client,
      score: this.calculateLeadScore(client)
    })).sort((a, b) => b.score - a.score);

    const highScoreLeads = scoredLeads.filter(client => 
      client.score >= 70 && 
      client.assignedUserId === this.currentUser.id
    ).slice(0, 3);

    if (highScoreLeads.length > 0) {
      suggestions.push({
        id: 'high-score-leads',
        type: 'priority',
        title: `${highScoreLeads.length} High-Priority Leads Need Attention`,
        description: `These leads scored ${highScoreLeads.map(l => l.score).join(', ')}% based on value, engagement, and timing. Focus your efforts here for maximum impact.`,
        priority: 'high',
        action: 'prioritize-outreach',
        data: { clients: highScoreLeads },
        targetRole: 'assignee'
      });
    }

    // Identify conversion-ready prospects
    const conversionReady = this.clients.filter(client => {
      const score = this.calculateLeadScore(client);
      return client.status === 'prospect' && 
             score >= 60 && 
             client.leadTemperature === 'hot' &&
             (client.successfulReachOuts || 0) >= 2;
    });

    if (conversionReady.length > 0) {
      suggestions.push({
        id: 'conversion-ready-insights',
        type: 'conversion',
        title: `${conversionReady.length} Prospects Ready for Final Push`,
        description: `These prospects show strong engagement patterns and are likely ready to convert. Consider proposing concrete next steps or closing actions.`,
        priority: 'high',
        action: 'prepare-closing',
        data: { clients: conversionReady },
        targetRole: 'assignee'
      });
    }

    return suggestions;
  }

  // Enhanced lead scoring algorithm
  calculateLeadScore(client: ClientData): number {
    let score = 0;
    
    // Value-based scoring (30% weight)
    const value = client.value || 0;
    if (value > 50000) score += 30;
    else if (value > 20000) score += 20;
    else if (value > 5000) score += 10;
    
    // Engagement scoring (25% weight)
    const successRate = client.totalReachOutAttempts ? 
      (client.successfulReachOuts || 0) / client.totalReachOutAttempts : 0;
    score += Math.round(successRate * 25);
    
    // Temperature scoring (20% weight)
    if (client.leadTemperature === 'hot') score += 20;
    else score += 5;
    
    // Recency scoring (15% weight)
    if (client.lastReachedOut) {
      const daysSinceContact = Math.floor(
        (new Date().getTime() - new Date(client.lastReachedOut).getTime()) / (1000 * 60 * 60 * 24)
      );
      if (daysSinceContact <= 1) score += 15;
      else if (daysSinceContact <= 3) score += 10;
      else if (daysSinceContact <= 7) score += 5;
    }
    
    // Status scoring (10% weight)
    const statusScores = { 
      'active': 10, 
      'prospect': 8, 
      'lead': 5, 
      'inactive': 2, 
      'not_qualified': 0 
    };
    score += statusScores[client.status] || 0;
    
    return Math.min(score, 100);
  }

  // Generate personalized outreach templates
  generateOutreachTemplate(client: ClientData, channel: string): string {
    const templates = {
      email: {
        hot: `Hi ${client.name},\n\nFollowing up on our recent conversation about ${client.company}'s needs. Based on our discussion about the $${client.value} opportunity, I wanted to share some immediate next steps that could help you achieve your goals.\n\nWould you be available for a brief call this week to discuss implementation?\n\nBest regards,`,
        cold: `Hi ${client.name},\n\nI hope this email finds you well. I've been researching ${client.company} and noticed some interesting opportunities where we might be able to help with your current challenges.\n\nWould you be open to a 15-minute conversation to explore how we could add value to your operations?\n\nBest regards,`
      },
      call: {
        hot: `Call agenda: Follow up on $${client.value} opportunity. Discuss implementation timeline, address any concerns, and confirm next steps.`,
        cold: `Call agenda: Introduction to our services, understand ${client.company}'s current challenges, and explore potential fit for our solutions.`
      }
    };

    return templates[channel as keyof typeof templates]?.[client.leadTemperature] || 
           `Personalized outreach for ${client.name} at ${client.company}`;
  }
}