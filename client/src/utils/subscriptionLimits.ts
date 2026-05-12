// Feature restrictions based on subscription plans
export interface SubscriptionLimits {
  maxTeamMembers: number;
  canAccessAdvancedAnalytics: boolean;
  canAccessGamification: boolean;
  canAccessSmartSuggestions: boolean;
  canAccessPerformanceTracking: boolean;
  canAccessManagerEvaluation: boolean;
  canAccessBehaviorAnalytics: boolean;
  canAccessTimeIntelligence: boolean;
  canAccessTeamManagement: boolean;
  canAccessBranchManagement: boolean;
  canAccessFullReporting: boolean;
  canExportData: boolean;
  canAccessMeetingQuality: boolean;
  canAccessPulseSurveys: boolean;
  canAccessRoleBasedPermissions: boolean;
}

export const FREE_LIMITS: SubscriptionLimits = {
  maxTeamMembers: 5,
  canAccessAdvancedAnalytics: false,
  canAccessGamification: false, // Limited games only
  canAccessSmartSuggestions: false,
  canAccessPerformanceTracking: false,
  canAccessManagerEvaluation: false,
  canAccessBehaviorAnalytics: false,
  canAccessTimeIntelligence: false,
  canAccessTeamManagement: false,
  canAccessBranchManagement: false,
  canAccessFullReporting: false,
  canExportData: false,
  canAccessMeetingQuality: false,
  canAccessPulseSurveys: false,
  canAccessRoleBasedPermissions: false,
};

export const STARTER_PRO_LIMITS: SubscriptionLimits = {
  maxTeamMembers: 5,
  canAccessAdvancedAnalytics: true,
  canAccessGamification: true,
  canAccessSmartSuggestions: true,
  canAccessPerformanceTracking: true,
  canAccessManagerEvaluation: false,
  canAccessBehaviorAnalytics: false,
  canAccessTimeIntelligence: false,
  canAccessTeamManagement: false,
  canAccessBranchManagement: false,
  canAccessFullReporting: true,
  canExportData: true,
  canAccessMeetingQuality: false,
  canAccessPulseSurveys: false,
  canAccessRoleBasedPermissions: false,
};

export const PRO_50_LIMITS: SubscriptionLimits = {
  maxTeamMembers: 50,
  canAccessAdvancedAnalytics: true,
  canAccessGamification: true,
  canAccessSmartSuggestions: true,
  canAccessPerformanceTracking: true,
  canAccessManagerEvaluation: true,
  canAccessBehaviorAnalytics: true,
  canAccessTimeIntelligence: true,
  canAccessTeamManagement: true,
  canAccessBranchManagement: true,
  canAccessFullReporting: true,
  canExportData: true,
  canAccessMeetingQuality: true,
  canAccessPulseSurveys: true,
  canAccessRoleBasedPermissions: true,
};

export const PRO_200_LIMITS: SubscriptionLimits = {
  maxTeamMembers: 200,
  canAccessAdvancedAnalytics: true,
  canAccessGamification: true,
  canAccessSmartSuggestions: true,
  canAccessPerformanceTracking: true,
  canAccessManagerEvaluation: true,
  canAccessBehaviorAnalytics: true,
  canAccessTimeIntelligence: true,
  canAccessTeamManagement: true,
  canAccessBranchManagement: true,
  canAccessFullReporting: true,
  canExportData: true,
  canAccessMeetingQuality: true,
  canAccessPulseSurveys: true,
  canAccessRoleBasedPermissions: true,
};

export const ENTERPRISE_LIMITS: SubscriptionLimits = {
  maxTeamMembers: Infinity,
  canAccessAdvancedAnalytics: true,
  canAccessGamification: true,
  canAccessSmartSuggestions: true,
  canAccessPerformanceTracking: true,
  canAccessManagerEvaluation: true,
  canAccessBehaviorAnalytics: true,
  canAccessTimeIntelligence: true,
  canAccessTeamManagement: true,
  canAccessBranchManagement: true,
  canAccessFullReporting: true,
  canExportData: true,
  canAccessMeetingQuality: true,
  canAccessPulseSurveys: true,
  canAccessRoleBasedPermissions: true,
};

export function getSubscriptionLimits(planId: string): SubscriptionLimits {
  switch (planId) {
    case 'free':
      return FREE_LIMITS;
    case 'starter_pro':
      return STARTER_PRO_LIMITS;
    case 'pro_50':
      return PRO_50_LIMITS;
    case 'pro_200':
      return PRO_200_LIMITS;
    case 'enterprise':
      return ENTERPRISE_LIMITS;
    default:
      return FREE_LIMITS; // Default to free plan limits
  }
}

export function canAddTeamMember(currentMemberCount: number, planId: string): boolean {
  const limits = getSubscriptionLimits(planId);
  return currentMemberCount < limits.maxTeamMembers;
}

export function getUpgradeMessage(feature: string, currentPlan: string): string {
  if (currentPlan === 'free') {
    return `${feature} is a Pro feature. Upgrade to Starter Pro ($5/month) to unlock all features for your team.`;
  }
  
  switch (feature) {
    case 'Team Management':
    case 'Manager Evaluation':
    case 'Behavior Analytics':
      return `${feature} requires Pro 50 plan ($20/month) for teams up to 50 members.`;
    case 'Advanced Team Analytics':
    case 'Multi-branch Management':
      return `${feature} requires Pro 200 plan ($70/month) for teams up to 200 members.`;
    case 'Custom Integrations':
    case 'Advanced Security':
      return `${feature} requires Enterprise plan ($100/month) for unlimited growth.`;
    default:
      return `This feature requires a Pro subscription. Please upgrade your plan.`;
  }
}