// Smart CRM Assignment Recommendation Engine
export interface AssignmentSuggestion {
  userId: string;
  userName: string;
  userRole: string;
  department: string;
  score: number;
  reasons: string[];
  workloadLevel: 'light' | 'moderate' | 'heavy';
  specialization: string[];
  currentClients: number;
  avgDealValue: number;
  successRate: number;
  isRecommended: boolean;
}

export interface CRMAssignmentEngine {
  generateAssignmentSuggestions(
    client: any,
    users: any[],
    existingClients: any[],
    departments: any[]
  ): AssignmentSuggestion[];
}

export class SmartCRMAssignmentEngine implements CRMAssignmentEngine {
  
  generateAssignmentSuggestions(
    client: any,
    users: any[],
    existingClients: any[],
    departments: any[] = []
  ): AssignmentSuggestion[] {
    const suggestions: AssignmentSuggestion[] = [];
    
    // Get department info for context
    const departmentMap = departments.reduce((acc, dept) => {
      acc[dept.id] = dept;
      return acc;
    }, {} as any);

    for (const user of users) {
      const userClients = existingClients.filter(c => c.assignedUserId === user.id);
      const userDepartment = departmentMap[user.departmentId];
      
      const suggestion = this.calculateUserSuitability(
        client,
        user,
        userClients,
        userDepartment
      );
      
      suggestions.push(suggestion);
    }
    
    // Sort by score (highest first) and mark top recommendations
    suggestions.sort((a, b) => b.score - a.score);
    suggestions.forEach((suggestion, index) => {
      suggestion.isRecommended = index < 3 && suggestion.score >= 70;
    });
    
    return suggestions;
  }

  private calculateUserSuitability(
    client: any,
    user: any,
    userClients: any[],
    userDepartment: any
  ): AssignmentSuggestion {
    let score = 0;
    const reasons: string[] = [];
    const specialization: string[] = [];
    
    // Department-based scoring (40% weight)
    const departmentScore = this.calculateDepartmentScore(client, user, userDepartment);
    score += departmentScore.score;
    reasons.push(...departmentScore.reasons);
    specialization.push(...departmentScore.specializations);
    
    // Workload analysis (25% weight)
    const workloadScore = this.calculateWorkloadScore(userClients);
    score += workloadScore.score;
    reasons.push(...workloadScore.reasons);
    
    // Experience and performance (20% weight)
    const experienceScore = this.calculateExperienceScore(user, userClients);
    score += experienceScore.score;
    reasons.push(...experienceScore.reasons);
    
    // Deal value compatibility (15% weight)
    const dealValueScore = this.calculateDealValueScore(client, userClients);
    score += dealValueScore.score;
    reasons.push(...dealValueScore.reasons);
    
    // Calculate additional metrics
    const currentClients = userClients.length;
    const avgDealValue = userClients.length > 0 
      ? userClients.reduce((sum, c) => sum + (parseFloat(c.value) || 0), 0) / userClients.length
      : 0;
    
    const successfulClients = userClients.filter(c => 
      c.status === 'active' && (c.successfulReachOuts || 0) > 0
    ).length;
    const successRate = userClients.length > 0 ? (successfulClients / userClients.length) * 100 : 0;
    
    const workloadLevel = this.determineWorkloadLevel(currentClients);
    
    return {
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      department: userDepartment?.name || 'Unassigned',
      score: Math.min(Math.max(score, 0), 100), // Clamp between 0-100
      reasons: reasons.slice(0, 4), // Limit to top 4 reasons
      workloadLevel,
      specialization,
      currentClients,
      avgDealValue,
      successRate,
      isRecommended: false // Will be set later
    };
  }

  private calculateDepartmentScore(client: any, user: any, userDepartment: any) {
    let score = 0;
    const reasons: string[] = [];
    const specializations: string[] = [];
    
    if (!userDepartment) {
      return { score: 20, reasons: ['No department assigned'], specializations: [] };
    }
    
    const deptName = userDepartment.name?.toLowerCase() || '';
    const deptFocus = userDepartment.sales_focus;
    
    // Sales department gets highest priority for CRM (35 points)
    if (deptName.includes('sales') || deptFocus === true) {
      score += 35;
      reasons.push('🎯 Sales department specialist');
      specializations.push('Sales & Lead Conversion');
      
      // Additional scoring for sales role
      if (user.role.toLowerCase().includes('sales')) {
        score += 5;
        reasons.push('💼 Sales role expertise');
      }
    }
    // Operations department secondary priority (25 points)
    else if (deptName.includes('operations') || deptName.includes('ops')) {
      score += 25;
      reasons.push('⚙️ Operations background');
      specializations.push('Process & Operations');
    }
    // Marketing department (20 points) - good for lead nurturing
    else if (deptName.includes('marketing')) {
      score += 20;
      reasons.push('📢 Marketing expertise');
      specializations.push('Lead Nurturing & Marketing');
    }
    // Other departments (15 points)
    else {
      score += 15;
      reasons.push(`📋 ${userDepartment.name} department`);
      specializations.push('General Business');
    }
    
    return { score, reasons, specializations };
  }

  private calculateWorkloadScore(userClients: any[]) {
    const clientCount = userClients.length;
    let score = 0;
    const reasons: string[] = [];
    
    // Optimal workload scoring (25 points max)
    if (clientCount === 0) {
      score += 25;
      reasons.push('🆕 Available for new assignments');
    } else if (clientCount <= 3) {
      score += 20;
      reasons.push('💡 Light workload - can take more leads');
    } else if (clientCount <= 6) {
      score += 15;
      reasons.push('⚖️ Moderate workload');
    } else if (clientCount <= 10) {
      score += 10;
      reasons.push('📊 Managing multiple clients');
    } else {
      score += 5;
      reasons.push('⚠️ High workload - consider redistribution');
    }
    
    return { score, reasons };
  }

  private calculateExperienceScore(user: any, userClients: any[]) {
    let score = 0;
    const reasons: string[] = [];
    
    const clientCount = userClients.length;
    const role = user.role.toLowerCase();
    
    // Role-based experience (10 points)
    if (role.includes('manager') || role.includes('coordinator')) {
      score += 10;
      reasons.push('👔 Leadership experience');
    } else if (role.includes('senior')) {
      score += 8;
      reasons.push('🏆 Senior level expertise');
    } else if (role.includes('employee')) {
      score += 6;
      reasons.push('👤 Team member');
    }
    
    // Client management experience (10 points)
    if (clientCount >= 5) {
      score += 10;
      reasons.push('📈 Experienced client manager');
    } else if (clientCount >= 2) {
      score += 7;
      reasons.push('📊 Some client experience');
    } else if (clientCount === 1) {
      score += 5;
      reasons.push('🎯 Building client portfolio');
    } else {
      score += 3;
      reasons.push('🌟 Ready for first assignment');
    }
    
    return { score, reasons };
  }

  private calculateDealValueScore(client: any, userClients: any[]) {
    let score = 0;
    const reasons: string[] = [];
    
    const clientValue = parseFloat(client.value) || 0;
    
    if (userClients.length === 0) {
      score += 10; // Neutral score for new assignees
      return { score, reasons };
    }
    
    const userAvgValue = userClients.reduce((sum, c) => 
      sum + (parseFloat(c.value) || 0), 0) / userClients.length;
    
    // Value compatibility scoring (15 points max)
    if (clientValue >= userAvgValue * 0.8 && clientValue <= userAvgValue * 1.5) {
      score += 15;
      reasons.push('💰 Deal value matches experience');
    } else if (clientValue > userAvgValue * 1.5) {
      score += 10;
      reasons.push('🚀 Opportunity for higher value deals');
    } else {
      score += 12;
      reasons.push('📋 Suitable deal size');
    }
    
    return { score, reasons };
  }

  private determineWorkloadLevel(clientCount: number): 'light' | 'moderate' | 'heavy' {
    if (clientCount <= 3) return 'light';
    if (clientCount <= 7) return 'moderate';
    return 'heavy';
  }
}