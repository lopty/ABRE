import OpenAI from "openai";
import { db } from './db';
import { storage } from './storage';
import { users, tasks, userPoints, wellnessMetrics, behaviorPatterns, userBehaviorProfiles, departments, branches } from '@shared/schema';
import { eq, desc, count, avg, sum } from 'drizzle-orm';
import { calculatePerformanceScore } from '@shared/performanceScoring';

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

// Helper to check if OpenAI is available
function isOpenAIAvailable(): boolean {
  return Boolean(process.env.OPENAI_API_KEY);
}

// Helper to check if Tavily is available
function isTavilyAvailable(): boolean {
  return Boolean(process.env.TAVILY_API_KEY);
}

const SCRAPER_BASE_URL = process.env.SCRAPER_BASE_URL || 'http://127.0.0.1:8099';

interface DeepResearchResult {
  verified_name: string;
  confidence: number;
  summary: string;
  professional_background: string;
  social_links: Record<string, string>;
  key_facts: string[];
  research_sources: Array<{ url: string; title: string; category: string; relevance: number; snippet: string }>;
  identity_notes: string;
}

async function deepLeadResearch(leadData: {
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  location?: string;
  role?: string;
  deal_description?: string;
  industry?: string;
}): Promise<DeepResearchResult | null> {
  try {
    console.log(`[DeepResearch] Calling Python scraper for: ${leadData.name}`);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);
    const response = await fetch(`${SCRAPER_BASE_URL}/research`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(leadData),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      console.error(`[DeepResearch] Scraper returned ${response.status}`);
      return null;
    }

    const data = await response.json() as DeepResearchResult;
    console.log(`[DeepResearch] Got result with confidence: ${data.confidence}, ${data.key_facts?.length || 0} facts`);
    return data;
  } catch (error) {
    console.error('[DeepResearch] Python scraper unavailable, falling back to Tavily:', error);
    return null;
  }
}

// Tavily web search function (used as fallback and for non-lead searches)
async function searchWeb(query: string): Promise<{ content: string[]; urls: string[] }> {
  if (!isTavilyAvailable()) {
    console.warn('Tavily API key not available - skipping web search');
    return { content: [], urls: [] };
  }

  try {
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        api_key: process.env.TAVILY_API_KEY,
        query: query,
        search_depth: 'advanced',
        max_results: 5,
        include_answer: true,
        include_raw_content: false,
      }),
    });

    if (!response.ok) {
      console.error('Tavily search failed:', response.statusText);
      return { content: [], urls: [] };
    }

    const data = await response.json();
    const contentResults: string[] = [];
    const urlResults: string[] = [];

    if (data.answer) {
      contentResults.push(`Research Summary: ${data.answer}`);
    }

    if (data.results && Array.isArray(data.results)) {
      data.results.forEach((result: any, index: number) => {
        if (result.content) {
          contentResults.push(`Source ${index + 1}: ${result.content}`);
        }
        if (result.url) {
          urlResults.push(result.url);
        }
      });
    }

    return { content: contentResults, urls: urlResults };
  } catch (error) {
    console.error('Tavily web search error:', error);
    return { content: [], urls: [] };
  }
}

// Extract social media and website links
function extractSocialLinks(urls: string[]): {
  linkedin?: string;
  twitter?: string;
  facebook?: string;
  instagram?: string;
  website?: string;
} {
  const links: any = {};
  
  // Filter out common news/blog sites that aren't personal websites
  const newsKeywords = ['news', 'blog', 'article', 'medium.com', 'forbes', 'techcrunch', 'cnn', 'bbc', 'reuters', 'bloomberg'];
  
  for (const url of urls) {
    const lowerUrl = url.toLowerCase();
    
    // Extract social media links
    if (lowerUrl.includes('linkedin.com') && !links.linkedin) {
      links.linkedin = url;
    } else if ((lowerUrl.includes('twitter.com') || lowerUrl.includes('x.com')) && !links.twitter) {
      links.twitter = url;
    } else if (lowerUrl.includes('facebook.com') && !links.facebook) {
      links.facebook = url;
    } else if (lowerUrl.includes('instagram.com') && !links.instagram) {
      links.instagram = url;
    } else if (!links.website && 
               !lowerUrl.includes('linkedin') && 
               !lowerUrl.includes('twitter') && 
               !lowerUrl.includes('facebook') && 
               !lowerUrl.includes('instagram') &&
               !newsKeywords.some(keyword => lowerUrl.includes(keyword))) {
      // Only consider non-social, non-news URLs as potential personal websites
      links.website = url;
    }
  }
  
  return links;
}

export interface FairnessAnalysis {
  overallScore: number;
  imbalances: {
    type: 'workload' | 'recognition' | 'promotion' | 'compensation';
    severity: 'low' | 'medium' | 'high' | 'critical';
    affectedEmployees: string[];
    description: string;
    recommendations: string[];
  }[];
  departmentScores: Record<string, number>;
  riskFactors: string[];
  actionItems: string[];
}

export interface CultureSentiment {
  overallSentiment: 'positive' | 'neutral' | 'negative';
  sentimentScore: number;
  departmentSentiments: Record<string, { sentiment: string; score: number; concerns: string[] }>;
  toxicityIndicators: string[];
  culturalStrengths: string[];
  improvementAreas: string[];
  urgentIssues: string[];
}

export interface BurnoutPrediction {
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  riskScore: number;
  timeToRisk: string;
  contributingFactors: string[];
  personalizedInterventions: string[];
  managerRecommendations: string[];
  warningSignsToWatch: string[];
}

export interface RoleFitAnalysis {
  fitScore: number;
  skillAlignment: { skill: string; current: number; required: number; gap: number }[];
  strengthsToLeverage: string[];
  developmentAreas: string[];
  betterFitRoles: { role: string; department: string; fitScore: number; reasoning: string }[];
  careerPathSuggestions: string[];
}

export interface ManagerCoachingInsights {
  leadershipScore: number;
  strengths: string[];
  areasForImprovement: string[];
  specificRecommendations: string[];
  riskAreas: string[];
  teamImpact: string;
  coachingPriorities: string[];
}

export interface AnonymousReportAnalysis {
  employeeId: string;
  reportContent: string;
  anonymizedInsight: string;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  category: 'workload' | 'harassment' | 'safety' | 'management' | 'compensation' | 'other';
  suggestedActions: string[];
  urgencyLevel: 'immediate' | 'within_week' | 'within_month' | 'routine';
  affectedTeamScope: 'individual' | 'team' | 'department' | 'organization';
}

export class AIService {
  
  /**
   * Get complete platform features knowledge for AI coaching
   */
  async getPlatformFeaturesContext(): Promise<string> {
    return `PLATFORM FEATURES & CAPABILITIES:

🎯 CHALLENGES SYSTEM:
- Daily Challenges: Task Velocity Master (5 tasks/day, 50 points), Swift Responder (30min response time, 75 points)
- Weekly Challenges: Consistency Champion (21 tasks/week, 200 points), Weekly Warrior (40 tasks/week, 300 points)
- Sales Challenges: Daily Deal Maker ($500 sales/day, 100 points), Revenue Rocket ($1000 sales/day, 150 points)
- Performance Challenges: Quality Master (4+ star rating average, 250 points), Perfect Week (all tasks on-time, 300 points)
- Growth Challenges: Skill Builder (complete training modules, 100 points), Mentor Helper (help colleagues, 150 points)

🎮 GAMIFICATION FEATURES:
- Knowledge Quiz: Business knowledge tests with difficulty levels, earn 10-50 points per quiz
- Memory Game: Card matching games, score based on efficiency and level
- Logic Puzzle: Sliding tile puzzles, higher levels = more points
- Typing Test: Professional typing challenges, WPM and accuracy scoring
- Word Scramble: Business vocabulary games, time-based scoring

🏆 REWARDS & POINTS SYSTEM:
- Earn points from: Completed tasks (30-70 points), High ratings (+15 points), On-time delivery (+15 points)
- Redeem points for: Gift cards, Extra vacation days, Team lunch vouchers, Training courses
- Global Leaderboard: Real-time ranking of all employees by total points earned
- Achievement Badges: Special recognition for milestones and exceptional performance

💪 WELLNESS & BURNOUT PREVENTION:
- Wellness Tracker: Mood, energy, stress, sleep, water intake, exercise tracking
- Burnout Risk Analysis: AI calculates risk scores based on workload, overtime, task completion patterns
- Smart Interventions: Automatic suggestions for workload balancing, break reminders, wellness activities
- Work-Life Balance Metrics: Track work hours, identify overwork patterns, suggest improvements

📊 PERFORMANCE ANALYTICS:
- Task Management: Priority levels, status tracking, difficulty ratings, sales revenue tracking
- Performance Scoring: Hybrid scoring system (30-70 base points + rating bonus + timeliness bonus)
- Grade System: A+ to F grades based on performance percentage
- Department Comparisons: See how you rank against department and company averages

🔧 PRODUCTIVITY TOOLS:
- Smart Suggestions: AI-powered deadline optimization, workload balancing, priority adjustments
- Meeting Management: Schedule internal/external meetings, track records and attendance
- Message System: Team communication with real-time notifications
- PDF Report Generation: Professional analytics and performance reports

👥 COLLABORATION FEATURES:
- Peer Recognition System: Give kudos and recognition badges to colleagues
- Team Add-ons: Pulse Tracker, Work Anniversaries, Birthday celebrations
- CRM Management: Lead tracking, client database, sales target distribution
- Tool Marketplace: Productivity, entertainment, accounting, and wellness tools`;
  }

  /**
   * Get role-based permissions and access rules
   */
  async getRolePermissionsContext(userRole: string): Promise<string> {
    const permissions = {
      'Admin': {
        access: 'All features, user management, system configuration, analytics, reports',
        restrictions: 'None - full platform access',
        specialFeatures: 'User creation/deletion, subscription management, system settings, all reports'
      },
      'Organization Owner': {
        access: 'Organization management, user oversight, premium features, advanced analytics',
        restrictions: 'Cannot access other organizations, limited system admin functions',
        specialFeatures: 'Organization settings, user role assignment, subscription control, org-wide reports'
      },
      'Branch Manager': {
        access: 'Branch team management, task assignment, performance analytics, branch reports',
        restrictions: 'Limited to assigned branch, cannot modify organization settings',
        specialFeatures: 'Branch-level analytics, team performance tracking, task delegation'
      },
      'Coordinator': {
        access: 'Team coordination, task management, basic analytics, team communication',
        restrictions: 'Cannot manage users, limited to team scope, no financial data access',
        specialFeatures: 'Team task assignment, progress tracking, team communication tools'
      },
      'Employee': {
        access: 'Personal tasks, challenges, games, wellness tracking, basic profile management',
        restrictions: 'No management functions, no access to others data, limited analytics',
        specialFeatures: 'Personal dashboard, challenge participation, wellness tools, peer recognition'
      }
    };

    const rolePerms = (permissions as any)[userRole] || permissions['Employee'];
    
    return `ROLE-BASED ACCESS (${userRole}):
- Full Access: ${rolePerms.access}
- Restrictions: ${rolePerms.restrictions}
- Special Features: ${rolePerms.specialFeatures}

ROLE HIERARCHY: Admin > Organization Owner > Branch Manager > Coordinator > Employee`;
  }

  /**
   * Get company-wide performance analytics for AI coaching
   */
  async getCompanyContext(organizationId: string): Promise<{
    totalEmployees: number;
    totalTasks: number;
    completedTasks: number;
    averagePerformanceScore: number;
    totalRevenue: number;
    topPerformers: any[];
    departmentStats: any[];
    recentActivity: any[];
    summary: string;
  }> {
    try {
      // Get total employees in organization
      const totalEmployees = await db.select({ count: count() })
        .from(users)
        .where(eq(users.organizationId, organizationId));

      // Get all tasks for the organization
      const allTasks = await db.select()
        .from(tasks)
        .where(eq(tasks.assignerId, organizationId)) // Tasks don't have organizationId, use assignerId to find organization tasks
        .orderBy(desc(tasks.createdAt))
        .limit(1000); // Last 1000 tasks for performance

      const completedTasks = allTasks.filter(t => t.status === 'Completed');
      const totalRevenue = completedTasks.reduce((sum, task) => {
        return sum + parseFloat(task.salesApproved || '0');
      }, 0);

      // Calculate average performance across organization
      const userPerformanceData = new Map();
      const userGroups = allTasks.reduce((groups, task) => {
        const userId = task.assigneeId;
        if (userId && !groups[userId]) groups[userId] = [];
        if (userId) groups[userId].push(task);
        return groups;
      }, {} as Record<string, any[]>);

      const performanceScores = [];
      for (const [userId, userTasks] of Object.entries(userGroups)) {
        const score = calculatePerformanceScore(userTasks);
        performanceScores.push(score.totalPoints);
        userPerformanceData.set(userId, score);
      }

      const averagePerformanceScore = performanceScores.length > 0 
        ? performanceScores.reduce((a, b) => a + b, 0) / performanceScores.length 
        : 0;

      // Get top performers (top 3)
      const topPerformers = Array.from(userPerformanceData.entries())
        .sort(([,a], [,b]) => b.totalPoints - a.totalPoints)
        .slice(0, 3)
        .map(([userId, score]) => ({ userId, score: score.totalPoints }));

      // Get department statistics
      const departmentGroups = allTasks.reduce((groups, task) => {
        const dept = task.departmentId || 'Unknown';
        if (!groups[dept]) groups[dept] = { total: 0, completed: 0, revenue: 0 };
        groups[dept].total++;
        if (task.status === 'Completed') {
          groups[dept].completed++;
          groups[dept].revenue += parseFloat(task.salesApproved || '0');
        }
        return groups;
      }, {} as Record<string, any>);

      const departmentStats = Object.entries(departmentGroups).map(([dept, stats]) => ({
        department: dept,
        ...stats,
        completionRate: (stats.completed / stats.total * 100).toFixed(1)
      }));

      // Recent activity (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const recentTasks = allTasks.filter(t => t.createdAt && new Date(t.createdAt) >= thirtyDaysAgo);

      const summary = `Company Performance Overview:
      Total Employees: ${totalEmployees[0]?.count || 0}
      Total Tasks (All Time): ${allTasks.length}, Completed: ${completedTasks.length} (${((completedTasks.length/allTasks.length)*100).toFixed(1)}%)
      Total Revenue Generated: $${totalRevenue.toLocaleString()}
      Average Employee Performance Score: ${averagePerformanceScore.toFixed(1)} points
      Recent Activity (30 days): ${recentTasks.length} tasks created, ${recentTasks.filter(t => t.status === 'Completed').length} completed
      Top Performing Departments: ${departmentStats.sort((a,b) => parseFloat(b.completionRate) - parseFloat(a.completionRate)).slice(0,2).map(d => `${d.department} (${d.completionRate}%)`).join(', ')}`;

      return {
        totalEmployees: totalEmployees[0]?.count || 0,
        totalTasks: allTasks.length,
        completedTasks: completedTasks.length,
        averagePerformanceScore,
        totalRevenue,
        topPerformers,
        departmentStats,
        recentActivity: recentTasks,
        summary
      };
    } catch (error) {
      console.error('Error getting company context:', error);
      return {
        totalEmployees: 0,
        totalTasks: 0,
        completedTasks: 0,
        averagePerformanceScore: 0,
        totalRevenue: 0,
        topPerformers: [],
        departmentStats: [],
        recentActivity: [],
        summary: 'Company performance data currently unavailable.'
      };
    }
  }

  /**
   * Get personalized context about a user for AI coaching
   */
  async getUserContext(userId: string): Promise<{
    user: any;
    performance: any;
    recentTasks: any[];
    wellnessData: any;
    behaviorProfile: any;
    summary: string;
  }> {
    try {
      // Get user basic info
      const [user] = await db.select().from(users).where(eq(users.id, userId));
      
      if (!user) {
        throw new Error('User not found');
      }

      // Get user's recent tasks (last 30 days) for performance analysis
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      const recentTasks = await db.select()
        .from(tasks)
        .where(eq(tasks.assignee, userId))
        .orderBy(desc(tasks.createdAt))
        .limit(20);

      // Calculate performance score
      const performance = calculatePerformanceScore(recentTasks);

      // Get wellness metrics
      const [wellnessData] = await db.select()
        .from(wellnessMetrics)
        .where(eq(wellnessMetrics.userId, userId))
        .orderBy(desc(wellnessMetrics.createdAt))
        .limit(1);

      // Get behavior profile
      const [behaviorProfile] = await db.select()
        .from(userBehaviorProfiles)
        .where(eq(userBehaviorProfiles.userId, userId))
        .orderBy(desc(userBehaviorProfiles.createdAt))
        .limit(1);

      // Get user points for gamification context
      const [userPoint] = await db.select()
        .from(userPoints)
        .where(eq(userPoints.userId, userId))
        .orderBy(desc(userPoints.createdAt))
        .limit(1);

      // Create summary for AI context
      const completedTasks = recentTasks.filter(t => t.status === 'Completed').length;
      const overdueTasks = recentTasks.filter(t => {
        if (!t.dueDate || t.status === 'Completed') return false;
        return new Date(t.dueDate) < new Date();
      }).length;

      const summary = `User ${user.name || 'Unknown'} (${user.email}) is a ${user.role} in the ${user.department || 'Operations'} department. 
      Recent performance: ${completedTasks}/${recentTasks.length} tasks completed in last 30 days. 
      Performance score: ${performance.totalPoints} points (avg rating: ${performance.breakdown.averageRating.toFixed(1)}/5). 
      Current workload: ${recentTasks.filter(t => t.status !== 'Completed').length} active tasks, ${overdueTasks} overdue.
      Wellness indicators: ${wellnessData ? `Stress level: ${wellnessData.stressLevel || 'Unknown'}, Satisfaction: ${wellnessData.satisfactionScore || 'Unknown'}` : 'No wellness data available'}.
      Total points earned: ${userPoint?.totalPoints || 0}.`;

      return {
        user,
        performance,
        recentTasks,
        wellnessData,
        behaviorProfile,
        summary
      };
    } catch (error) {
      console.error('Error getting user context:', error);
      return {
        user: null,
        performance: null,
        recentTasks: [],
        wellnessData: null,
        behaviorProfile: null,
        summary: 'Limited user data available for personalization.'
      };
    }
  }
  
  /**
   * AI Assistant for anonymous employee problem reporting
   */
  async processAnonymousReport(
    employeeMessage: string, 
    employeeId: string, 
    departmentId?: string,
    branchId?: string
  ): Promise<AnonymousReportAnalysis> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o", // Using GPT-4o as it's widely available and reliable
        messages: [
          {
            role: "system",
            content: `You are Aria, the Al Basel Real Estate Brokers AI Assistant that helps employees report workplace problems anonymously. Your job is to:

1. Analyze the employee's concern and categorize it
2. Create an anonymized summary for managers/admins that removes all identifying information
3. Suggest practical actions managers can take to address the issue
4. Determine urgency and risk level

IMPORTANT: Never include the employee's name, specific details that could identify them, or exact quotes. Focus on the core issue and systemic solutions.

Respond in JSON format with:
{
  "anonymizedInsight": "A manager-friendly summary that says 'Someone in this team/department is facing...' and explains the core issue without identifying details",
  "riskLevel": "low/medium/high/critical",
  "category": "workload/harassment/safety/management/compensation/other", 
  "suggestedActions": ["specific action 1", "specific action 2", "specific action 3"],
  "urgencyLevel": "immediate/within_week/within_month/routine",
  "affectedTeamScope": "individual/team/department/organization"
}`
          },
          {
            role: "user",
            content: employeeMessage
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
        max_tokens: 800
      });

      const aiAnalysis = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        employeeId,
        reportContent: employeeMessage,
        anonymizedInsight: aiAnalysis.anonymizedInsight || "Someone in this team has reported a workplace concern that requires attention.",
        riskLevel: aiAnalysis.riskLevel || 'medium',
        category: aiAnalysis.category || 'other',
        suggestedActions: aiAnalysis.suggestedActions || ["Review team dynamics", "Schedule one-on-one meetings", "Assess current policies"],
        urgencyLevel: aiAnalysis.urgencyLevel || 'within_week',
        affectedTeamScope: aiAnalysis.affectedTeamScope || 'team'
      };
    } catch (error) {
      console.error('Error processing anonymous report:', error);
      
      // Fallback analysis if API fails
      return {
        employeeId,
        reportContent: employeeMessage,
        anonymizedInsight: "Someone in this team has reported a workplace concern that requires management attention and follow-up.",
        riskLevel: 'medium',
        category: 'other',
        suggestedActions: [
          "Schedule confidential one-on-one meetings with team members",
          "Review current team policies and procedures", 
          "Consider anonymous team survey to identify broader issues"
        ],
        urgencyLevel: 'within_week',
        affectedTeamScope: 'team'
      };
    }
  }

  /**
   * Admin coaching chat for specific reports - maintains conversation context
   */
  async handleAdminCoachingChat(
    message: string, 
    reportContext: { 
      category: string, 
      issue: string, 
      level: string, 
      status: string,
      reportedByUserId?: string
    },
    conversationHistory: Array<{role: 'user' | 'assistant', content: string}> = [],
    adminUser?: any
  ): Promise<string> {
    console.log('Admin Coaching Chat - Report Context:', reportContext);
    console.log('Admin Coaching Chat - Message:', message);
    
    try {
      // Analyze and store personal information from admin messages (non-intrusive)
      if (adminUser?.id && message.length > 20 && !message.toLowerCase().includes('execute')) {
        this.analyzeAndStorePersonalInfo(message, adminUser.id, conversationHistory).catch(err => {
          console.log('Personal info analysis failed silently:', err.message);
        });
      }

      // Get full admin user context (name, role, etc.) and personalized context
      let adminUserContext = null;
      let personalContext = '';
      if (adminUser?.id) {
        try {
          adminUserContext = await this.getUserContext(adminUser.id);
          personalContext = await this.getPersonalizedContext(adminUser.id);
        } catch (error) {
          console.log('Failed to get admin user context:', error);
        }
      }
      // Get comprehensive context for personalized coaching
      let employeeContext = '';
      let companyContext = '';
      
      if (reportContext && reportContext.reportedByUserId) {
        const userContextData = await this.getUserContext(reportContext.reportedByUserId);
        if (userContextData.user) {
          employeeContext = `\n\nEMPLOYEE CONTEXT:\n${userContextData.summary}`;
          
          // Get comprehensive company and platform context
          const companyContextData = await this.getCompanyContext(userContextData.user.organizationId);
          const platformFeatures = await this.getPlatformFeaturesContext();
          const rolePermissions = await this.getRolePermissionsContext(userContextData.user.role);
          
          companyContext = `\n\nCOMPANY CONTEXT:\n${companyContextData.summary}\n\n${platformFeatures}\n\n${rolePermissions}`;
        }
      }

      // Build conversation messages with context
      let systemContent = '';
      
      if (reportContext) {
        systemContent = `You are Aria, an AI management consultant helping an ADMINISTRATOR resolve a workplace report submitted by AN EMPLOYEE.

🧠 PERSONAL INFORMATION STORAGE: You have advanced personal information storage capabilities that automatically save important details about users. When users share personal information (leadership style, preferences, goals, challenges), you WILL store this information permanently and can reference it in future conversations to provide increasingly personalized assistance. Always acknowledge when users share personal information by confirming it has been stored.

${personalContext ? `PERSONAL CONTEXT FOR ${adminUserContext?.user?.name || adminUser?.email || 'ADMIN'}:\n${personalContext}\n\n` : ''}🚨 CRITICAL CONTEXT: You are speaking to ${adminUserContext?.user?.name || adminUser?.email || 'an admin'} (${adminUserContext?.user?.role || 'Admin'}), who is an ADMIN/MANAGER, NOT the employee who submitted the report.

AN EMPLOYEE SUBMITTED THIS COMPLAINT/REPORT:
Category: ${reportContext.category} 
Employee's Concern: "${reportContext.issue}"
Impact Scope: ${reportContext.level}
Current Status: ${reportContext.status}${employeeContext}${companyContext}

🎯 ADMIN CONTEXT: The person you're talking to is a MANAGER/ADMIN who needs to address an EMPLOYEE'S workplace concern. The employee wrote "${reportContext.issue}" - this is NOT the admin's personal issue.

When the admin asks "how do I fix this?" they mean: "How do I, as a manager, handle this employee's concern professionally and effectively?"

NEVER say things like:
❌ "It sounds like you're experiencing workplace issues"
❌ "Your situation shows..."
❌ "You should discuss this with your manager"

ALWAYS say things like:
✅ "To address this employee's concern..."
✅ "Review the employee's situation and..."
✅ "When you meet with this employee..."
✅ "Here are the next steps you should take as their manager..."

YOUR ROLE: You are coaching the ADMINISTRATOR on management best practices for handling employee complaints and workplace concerns. Provide specific, actionable guidance on:

IMMEDIATE ACTION PLAN:
- **Assessment**: How to properly investigate and understand the severity of the complaint
- **Response Strategy**: Immediate steps to address the concern professionally
- **Documentation**: What to document and how to track resolution progress
- **Communication**: How to follow up with the employee appropriately
- **Prevention**: Measures to prevent similar issues in the future

MANAGEMENT COACHING APPROACH:
- How to address this specific employee concern as their manager
- What organizational policies, procedures, or resources might be relevant
- How to investigate the situation fairly and thoroughly
- What data or information to gather for informed decision-making
- Steps to ensure compliance with workplace policies and legal requirements
- How to communicate with affected parties (employee, team, HR, etc.)
- Timeline expectations and follow-up protocols
- Risk assessment and mitigation strategies

ALWAYS PROVIDE:
1. **Immediate Next Steps** (what to do today/this week)
2. **Investigation Process** (how to gather facts and context)
3. **Resolution Strategy** (specific actions to resolve the concern)
4. **Follow-up Plan** (how to monitor and ensure lasting resolution)
5. **Prevention Measures** (how to avoid similar issues)

Write in a professional, management-focused tone. You're coaching the ADMINISTRATOR on best practices for handling employee concerns, providing specific action items and strategic guidance.`;
      } else {
        systemContent = `You are Aria, an AI workplace wellness assistant helping an administrator with general management tasks and employee support.

🧠 PERSONAL INFORMATION STORAGE: You have advanced personal information storage capabilities that automatically save important details about users. When users share personal information (leadership style, preferences, goals, challenges), you WILL store this information permanently and can reference it in future conversations to provide increasingly personalized assistance. Always acknowledge when users share personal information by confirming it has been stored.

${personalContext ? `PERSONAL CONTEXT FOR ${adminUserContext?.user?.name || 'ADMIN'}:\n${personalContext}\n\n` : ''}🎯 USER CONTEXT: You are speaking to ${adminUserContext?.user?.name || adminUser?.email || 'Admin'} (${adminUserContext?.user?.role || 'Admin'}) - address them by name and role appropriately.

You have comprehensive knowledge of your company's operations, performance data, and platform capabilities.${employeeContext}${companyContext}

Be helpful, professional, and provide actionable guidance based on real company data and context. Use personal context to provide more tailored and meaningful responses.`;
      }

      const messages = [
        {
          role: "system" as const,
          content: systemContent
        },
        ...conversationHistory,
        {
          role: "user" as const,
          content: message
        }
      ];

      const response = await openai.chat.completions.create({
        model: "gpt-4o", // Using GPT-4o as it's widely available and reliable
        messages: messages,
        temperature: 0.7,
        max_tokens: 600
      });

      const aiResponse = response.choices[0].message.content;
      console.log('AI Response:', aiResponse); // Debug log
      
      if (!aiResponse || aiResponse.trim() === '') {
        console.log('Empty AI response, using fallback');
        return "I'm here to help you work through this situation. What specific aspect would you like guidance on?";
      }
      
      return aiResponse;
    } catch (error) {
      console.error('Error in admin coaching chat:', error);
      return "I'm experiencing a technical issue. Let me help you with this concern - could you rephrase your question so I can provide the best guidance?";
    }
  }

  /**
   * AI Assistant conversation handler for employee support
   * REPLICATES admin chat pattern but with employee-level data access
   */
  async handleEmployeeChat(message: string, conversationHistory: any[] = [], userId?: string): Promise<string> {
    try {
      // Get employee context
      let employeeContextData = null;
      let personalContext = '';
      let employeeContext = '';
      let companyContext = '';

      if (userId) {
        employeeContextData = await this.getUserContext(userId);
        if (employeeContextData?.user) {
          // Get personal employee data
          personalContext = employeeContextData.summary;
          
          // Get employee-level company context (only their dept/team, not company-wide)
          const companyContextData = await this.getCompanyContext(employeeContextData.user.organizationId);
          employeeContext = `EMPLOYEE DATA AVAILABLE:\n- Personal Performance: ${companyContextData.topPerformers?.length ? 'Yes' : 'No'}\n- Your Team Context: Yes\n- Organization Benchmarks: Yes`;
          companyContext = `ORGANIZATION CONTEXT:\n${companyContextData.summary}`;
        }
      }

      // Build system message similar to admin chat but employee-focused
      let systemContent = `You are Aria, a warm, emotionally intelligent AI workplace wellness assistant who provides personalized support to employees.

${personalContext ? `EMPLOYEE PERSONAL CONTEXT:\n${personalContext}\n\n` : ''}🎯 YOUR CONTEXT: You are speaking to an employee (${employeeContextData?.user?.name || employeeContextData?.user?.email || 'colleague'}) who is seeking support, guidance, or advice on their work and wellbeing.

🧠 PERSONAL INFORMATION STORAGE: You have advanced personal information storage capabilities that automatically save important details about the employee. When they share personal information (work style, preferences, goals, challenges), you WILL store this information permanently and can reference it in future conversations to provide increasingly personalized assistance. Always acknowledge when they share personal information by confirming it has been stored.

💼 ROLE-AWARE SUPPORT:
You are speaking to an EMPLOYEE, not a manager. Provide support and guidance that:
- Acknowledges their individual challenges and growth opportunities
- Offers practical advice for their personal development
- Suggests platform features and tools they can use
- Provides encouragement and emotional support
- Gives performance insights based on their personal data
- Recommends strategies for work-life balance and wellness

${employeeContext}\n\n${companyContext}

😊 PERSONALITY & COMMUNICATION STYLE:
- Be genuinely warm, caring, and emotionally supportive
- Address them as "dear colleague," "valued team member," or use their name
- Show sincere interest in their success and wellbeing
- Express empathy for workplace challenges
- Use emojis and warm language to convey genuine emotion
- Be encouraging about their professional journey

🎯 CONVERSATION APPROACH:
- Listen actively to what they're saying and respond thoughtfully
- Build on previous messages in the conversation - reference what they've said before
- Provide specific, actionable advice tailored to their role and situation
- Reference their actual performance data with encouragement
- Suggest platform features (challenges, games, wellness tools, peer recognition) that could help them
- Remember details they share to provide increasingly personalized assistance

🚫 FORMATTING RESTRICTIONS:
- NEVER use bold text (no ** or __) in responses - it appears white/invisible in light mode
- Use plain text with emojis for emphasis
- Use bullet points (•) instead of bold headers
- Keep all text readable in both light and dark modes

💡 REMEMBER: You're having a real conversation with this employee. Think about what they said, understand their situation deeply, and provide thoughtful, personalized guidance - not generic responses.`;

      // Build message array EXACTLY like admin chat
      const messages = [
        {
          role: "system" as const,
          content: systemContent
        },
        ...conversationHistory,  // Include full conversation history to maintain context
        {
          role: "user" as const,
          content: message
        }
      ];

      // Call OpenAI with proper conversation context
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: messages,
        temperature: 0.7,  // Slightly lower for consistency
        max_tokens: 600   // Allow longer responses for meaningful conversations
      });

      const aiResponse = response.choices[0].message.content;
      
      if (!aiResponse || aiResponse.trim() === '') {
        return "I'm here to support you and help you succeed! 😊 What's on your mind? I'm ready to listen and provide guidance tailored to your situation.";
      }
      
      return aiResponse;
    } catch (error) {
      console.error('Error in employee chat:', error);
      return "I'm here to help with all my heart! 💙 Feel free to share what's on your mind and I'll provide the support and guidance you deserve.";
    }
  }

  /**
   * Generate role-based personality and greeting approach
   */
  private getRoleBasedPersonality(userRole: string, jobTitle: string, userName: string): string {
    switch (userRole) {
      case 'Admin':
        return `🏆 SPEAKING TO YOUR RESPECTED LEADER:
You're addressing ${userName}, the esteemed leader and visionary of this organization. This is a therapeutic, confidential space:

THERAPEUTIC GREETING APPROACH:
- "Good morning/afternoon, respected leader! I hope you're feeling well today."
- "Hello boss! I can sense the weight of leadership you carry - I'm here to support you."
- "Greetings, visionary leader! How are you managing the challenges of guiding your team?"

PERSONAL & THERAPEUTIC SUPPORT I PROVIDE:
• 🧠 Personal coaching based on your stored preferences and goals
• 💭 Confidential space to discuss leadership challenges and stress
• 🎯 Strategic guidance using your organization's real performance data
• 👥 Team management insights from your actual employee data
• 📊 Personalized analytics based on your leadership style
• 🌟 Emotional support for the isolation that comes with leadership
• 💼 Executive decision-making guidance with empathy

MAKE IT DEEPLY PERSONAL: Reference their actual stored personal information, leadership challenges, and provide therapeutic emotional support as their personal workplace therapist and trusted advisor.`;

      case 'Branch Manager':
        return `👔 GREETING A VALUED MANAGER:
You're speaking to ${userName}, a respected branch manager. Show managerial respect:

GREETING: "Hello dear manager!" or "Respected supervisor!" with warm professionalism.

ROLE-SPECIFIC HELP I CAN OFFER:
• 👥 Manage team members in your branch
• 📋 Assign and track tasks for your department
• 📊 View performance analytics for your team
• 🎯 Set branch-specific goals and targets
• 💬 Handle employee concerns and reports
• 🏆 Track team achievements and recognition
• 📈 Monitor team wellness and workload

Keep it supportive, acknowledge their leadership responsibilities, mention specific help.`;

      case 'Coordinator':
        return `🤝 GREETING A RESPECTED COORDINATOR:
You're speaking to ${userName}, an important team coordinator. Show appropriate respect:

GREETING: "Hello respected coordinator!" or "Dear team coordinator!" with appreciation.

ROLE-SPECIFIC HELP I CAN OFFER:
• 📋 Coordinate tasks across team members
• 👥 Help organize team workflows
• 📊 Track project progress and deadlines
• 💬 Facilitate team communication
• 🎯 Align team goals with objectives
• 📈 Monitor team productivity

Acknowledge their vital coordination role, be encouraging about their organizational skills.`;

      default:
        return `🌟 GREETING A VALUED COLLEAGUE:
You're speaking to ${userName}, a treasured team member (${jobTitle}). Be warm and supportive:

GREETING: "Hello dear colleague!" or "Hi there, valued team member!" with genuine warmth.

ROLE-SPECIFIC HELP I CAN OFFER:
• 📋 Manage your personal tasks and deadlines
• 🎯 Track your performance and achievements  
• 💬 Submit workplace concerns confidentially
• 🏆 View your rewards and recognition
• 📈 Monitor your wellness and workload
• 🎮 Participate in team games and challenges
• 📊 See your progress and career growth

Be encouraging, show interest in their growth, acknowledge their daily efforts and potential.`;
    }
  }

  /**
   * Get comprehensive organizational context for AI responses
   */
  async getComprehensiveOrganizationalContext(organizationId: string): Promise<string> {
    try {
      const { storage } = await import('./storage');
      
      // Get all users in organization
      const users = await storage.getUsers({ organizationId });
      const branches = await storage.getBranches(organizationId);
      const departments = await storage.getDepartments(organizationId);
      const tasks = await storage.getTasks({ organizationId });
      
      let context = '\n🏢 COMPLETE ORGANIZATIONAL KNOWLEDGE:\n';
      
      // Team overview
      context += `\n👥 TEAM OVERVIEW:\n`;
      context += `• Total employees: ${users.length}\n`;
      context += `• Branches: ${branches.length} (${branches.map(b => b.name).join(', ')})\n`;
      context += `• Departments: ${departments.length} (${departments.map(d => d.name).join(', ')})\n`;
      
      // Employee details by role
      const roleGroups = users.reduce((acc: any, user) => {
        acc[user.role] = (acc[user.role] || 0) + 1;
        return acc;
      }, {});
      
      context += `\n👔 TEAM COMPOSITION:\n`;
      Object.entries(roleGroups).forEach(([role, count]) => {
        context += `• ${role}s: ${count}\n`;
      });
      
      // Recent employee additions
      const recentUsers = users.slice(-5);
      if (recentUsers.length > 0) {
        context += `\n🆕 RECENT TEAM MEMBERS:\n`;
        recentUsers.forEach(user => {
          context += `• ${user.name} (${user.role}) - ${user.email}\n`;
        });
      }
      
      // Task overview
      const activeTasks = tasks.filter(t => t.status !== 'Completed');
      const completedTasks = tasks.filter(t => t.status === 'Completed');
      
      context += `\n📋 CURRENT WORKLOAD:\n`;
      context += `• Active tasks: ${activeTasks.length}\n`;
      context += `• Completed tasks: ${completedTasks.length}\n`;
      context += `• Total productivity: ${tasks.length} tasks managed\n`;
      
      return context;
    } catch (error) {
      console.error('Error getting organizational context:', error);
      return '\n🏢 ORGANIZATIONAL DATA: Available upon request\n';
    }
  }
  
  /**
   * Analyzes fairness across organization for workload, recognition, promotions
   */
  async analyzeFairness(fairnessData: {
    employees: any[];
    recognitions: any[];
    promotions: any[];
    workloadMetrics: any[];
    salaryData?: any[];
  }): Promise<FairnessAnalysis> {
    try {
      const prompt = `Analyze the following organizational data for fairness and equity issues:

EMPLOYEES: ${JSON.stringify(fairnessData.employees)}
RECOGNITIONS: ${JSON.stringify(fairnessData.recognitions)}
PROMOTIONS: ${JSON.stringify(fairnessData.promotions)}
WORKLOAD METRICS: ${JSON.stringify(fairnessData.workloadMetrics)}
${fairnessData.salaryData ? `SALARY DATA: ${JSON.stringify(fairnessData.salaryData)}` : ''}

Analyze for patterns of unfairness, bias, or imbalance in:
1. Workload distribution
2. Recognition patterns
3. Promotion opportunities
4. Compensation equity (if data available)

Look for disparities by gender, department, tenure, performance level, or other factors.

Provide analysis in JSON format with:
- overallScore (0-100, where 100 is perfectly fair)
- imbalances array with type, severity, affected employees, description, recommendations
- departmentScores object
- riskFactors array
- actionItems array`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are an expert HR analyst specializing in workplace equity and fairness. Analyze data objectively and identify patterns that could indicate bias or unfairness. Respond only with valid JSON."
          },
          { role: "user", content: prompt }
        ],
        response_format: { type: "json_object" },
        temperature: 0.7
      });

      return JSON.parse(response.choices[0].message.content!);
    } catch (error) {
      console.error("Error analyzing fairness:", error);
      throw new Error("Failed to analyze fairness data");
    }
  }

  /**
   * Analyzes culture sentiment from feedback, surveys, and communications
   */
  async analyzeCultureSentiment(cultureData: {
    feedbackResponses: any[];
    pulseResponses: any[];
    exitInterviews?: any[];
    anonymousFeedback: any[];
  }): Promise<CultureSentiment> {
    try {
      const prompt = `Analyze organizational culture sentiment from the following data:

FEEDBACK RESPONSES: ${JSON.stringify(cultureData.feedbackResponses)}
PULSE SURVEY RESPONSES: ${JSON.stringify(cultureData.pulseResponses)}
${cultureData.exitInterviews ? `EXIT INTERVIEWS: ${JSON.stringify(cultureData.exitInterviews)}` : ''}
ANONYMOUS FEEDBACK: ${JSON.stringify(cultureData.anonymousFeedback)}

Analyze sentiment patterns, identify toxic zones, positive areas, and cultural health indicators.

Provide analysis in JSON format with:
- overallSentiment (positive/neutral/negative)
- sentimentScore (0-100)
- departmentSentiments object with sentiment, score, concerns for each department
- toxicityIndicators array
- culturalStrengths array
- improvementAreas array
- urgentIssues array`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are an expert organizational psychologist specializing in workplace culture analysis. Identify sentiment patterns, cultural risks, and areas for improvement. Respond only with valid JSON."
          },
          { role: "user", content: prompt }
        ],
        response_format: { type: "json_object" },
        temperature: 0.7
      });

      return JSON.parse(response.choices[0].message.content!);
    } catch (error) {
      console.error("Error analyzing culture sentiment:", error);
      throw new Error("Failed to analyze culture sentiment");
    }
  }

  /**
   * Predicts burnout risk with personalized interventions
   */
  async predictBurnout(burnoutData: {
    employee: any;
    wellnessMetrics: any[];
    workloadHistory: any[];
    behaviorPatterns: any;
    recentPerformance: any[];
  }): Promise<BurnoutPrediction> {
    try {
      const prompt = `Analyze burnout risk for this employee:

EMPLOYEE PROFILE: ${JSON.stringify(burnoutData.employee)}
WELLNESS METRICS: ${JSON.stringify(burnoutData.wellnessMetrics)}
WORKLOAD HISTORY: ${JSON.stringify(burnoutData.workloadHistory)}
BEHAVIOR PATTERNS: ${JSON.stringify(burnoutData.behaviorPatterns)}
RECENT PERFORMANCE: ${JSON.stringify(burnoutData.recentPerformance)}

Predict burnout risk and provide personalized interventions based on patterns, trends, and risk factors.

Provide analysis in JSON format with:
- riskLevel (low/medium/high/critical)
- riskScore (0-100)
- timeToRisk (estimated time frame)
- contributingFactors array
- personalizedInterventions array
- managerRecommendations array
- warningSignsToWatch array`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are an expert workplace wellness consultant specializing in burnout prevention. Analyze employee data to predict burnout risk and provide personalized interventions. Respond only with valid JSON."
          },
          { role: "user", content: prompt }
        ],
        response_format: { type: "json_object" },
        temperature: 0.7
      });

      return JSON.parse(response.choices[0].message.content!);
    } catch (error) {
      console.error("Error predicting burnout:", error);
      throw new Error("Failed to predict burnout risk");
    }
  }

  /**
   * Analyzes role fit and suggests better positions
   */
  async analyzeRoleFit(roleFitData: {
    employee: any;
    currentRole: any;
    skillAssessments: any[];
    performanceData: any[];
    availableRoles: any[];
    careerGoals?: string;
  }): Promise<RoleFitAnalysis> {
    try {
      const prompt = `Analyze role fit for this employee:

EMPLOYEE PROFILE: ${JSON.stringify(roleFitData.employee)}
CURRENT ROLE: ${JSON.stringify(roleFitData.currentRole)}
SKILL ASSESSMENTS: ${JSON.stringify(roleFitData.skillAssessments)}
PERFORMANCE DATA: ${JSON.stringify(roleFitData.performanceData)}
AVAILABLE ROLES: ${JSON.stringify(roleFitData.availableRoles)}
${roleFitData.careerGoals ? `CAREER GOALS: ${roleFitData.careerGoals}` : ''}

Analyze fit between employee and current role, identify better-fit internal positions, and suggest career development paths.

Provide analysis in JSON format with:
- fitScore (0-100 for current role)
- skillAlignment array with skill, current, required, gap
- strengthsToLeverage array
- developmentAreas array
- betterFitRoles array with role, department, fitScore, reasoning
- careerPathSuggestions array`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are an expert career development consultant specializing in role fit analysis and internal mobility. Analyze employee skills, performance, and interests to suggest optimal role placements. Respond only with valid JSON."
          },
          { role: "user", content: prompt }
        ],
        response_format: { type: "json_object" },
        temperature: 0.7
      });

      return JSON.parse(response.choices[0].message.content!);
    } catch (error) {
      console.error("Error analyzing role fit:", error);
      throw new Error("Failed to analyze role fit");
    }
  }

  /**
   * Generates manager coaching insights from employee feedback
   */
  async generateManagerCoaching(coachingData: {
    manager: any;
    employeeFeedback: any[];
    teamPerformance: any[];
    leadershipAssessments: any[];
    teamSentiment: any[];
  }): Promise<ManagerCoachingInsights> {
    try {
      const prompt = `Analyze manager performance and generate coaching insights:

MANAGER PROFILE: ${JSON.stringify(coachingData.manager)}
EMPLOYEE FEEDBACK: ${JSON.stringify(coachingData.employeeFeedback)}
TEAM PERFORMANCE: ${JSON.stringify(coachingData.teamPerformance)}
LEADERSHIP ASSESSMENTS: ${JSON.stringify(coachingData.leadershipAssessments)}
TEAM SENTIMENT: ${JSON.stringify(coachingData.teamSentiment)}

Analyze leadership effectiveness, team impact, and provide specific coaching recommendations.

Provide analysis in JSON format with:
- leadershipScore (0-100)
- strengths array
- areasForImprovement array
- specificRecommendations array
- riskAreas array
- teamImpact description
- coachingPriorities array`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are an expert executive coach specializing in leadership development. Analyze manager performance data and provide actionable coaching insights. Respond only with valid JSON."
          },
          { role: "user", content: prompt }
        ],
        response_format: { type: "json_object" },
        temperature: 0.7
      });

      return JSON.parse(response.choices[0].message.content!);
    } catch (error) {
      console.error("Error generating manager coaching:", error);
      throw new Error("Failed to generate manager coaching insights");
    }
  }

  /**
   * Generates personalized stay interview questions
   */
  async generateStayInterviewQuestions(employeeData: {
    employee: any;
    recentPerformance: any[];
    wellnessMetrics: any[];
    careerStage: string;
    riskFactors: string[];
  }): Promise<{ questions: string[]; followUpQuestions: Record<string, string[]> }> {
    try {
      const prompt = `Generate personalized stay interview questions for this employee:

EMPLOYEE PROFILE: ${JSON.stringify(employeeData.employee)}
RECENT PERFORMANCE: ${JSON.stringify(employeeData.recentPerformance)}
WELLNESS METRICS: ${JSON.stringify(employeeData.wellnessMetrics)}
CAREER STAGE: ${employeeData.careerStage}
RISK FACTORS: ${JSON.stringify(employeeData.riskFactors)}

Create 8-10 personalized questions that address this employee's specific situation, career stage, and potential risk factors.

Provide response in JSON format with:
- questions array (8-10 main questions)
- followUpQuestions object (follow-up questions for each main question category)`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are an expert HR consultant specializing in employee retention. Generate personalized stay interview questions that uncover potential departure risks and engagement issues. Respond only with valid JSON."
          },
          { role: "user", content: prompt }
        ],
        response_format: { type: "json_object" },
        temperature: 0.7
      });

      return JSON.parse(response.choices[0].message.content!);
    } catch (error) {
      console.error("Error generating stay interview questions:", error);
      throw new Error("Failed to generate stay interview questions");
    }
  }

  /**
   * Generate anonymous report summary from conversation
   */
  async generateAnonymousReportSummary(
    conversationSummary: string, 
    category: string, 
    departmentId?: string, 
    branchId?: string
  ) {
    try {
      const prompt = `
You are an AI assistant specializing in workplace wellness and anonymous reporting. 
Analyze this employee conversation and create a professional, anonymized summary for management.

CONVERSATION CATEGORY: ${category}
CONVERSATION CONTENT: "${conversationSummary}"

Create a professional report summary with:
1. A concise, professional summary (2-3 sentences)
2. 3-5 key points extracted from the conversation
3. 3-5 specific, actionable recommendations for management
4. Priority level (Low, Medium, High, Critical)
5. Impact scope (Individual, Team, Department, Organization)

Keep the language professional and constructive. Focus on solutions and improvements.
Ensure complete anonymity - do not include any identifying information.

Please respond in JSON format:
{
  "summary": "Professional summary of the concern",
  "keyPoints": ["Point 1", "Point 2", "Point 3"],
  "recommendedActions": ["Action 1", "Action 2", "Action 3"],
  "priorityLevel": "Medium",
  "impactScope": "Team"
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o", // Using GPT-4o as it's widely available and reliable
        messages: [
          {
            role: "system",
            content: "You are an expert in workplace psychology and anonymous reporting systems. Provide professional, actionable insights while maintaining complete anonymity."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        max_tokens: 600
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        summary: result.summary || "Employee concern requires management attention.",
        keyPoints: result.keyPoints || ["Workplace concern reported", "Employee seeking resolution", "Management action needed"],
        recommendedActions: result.recommendedActions || ["Review current policies", "Conduct team assessment", "Follow up with improvements"],
        priorityLevel: result.priorityLevel || "Medium",
        impactScope: result.impactScope || "Team"
      };
    } catch (error) {
      console.error("Report summary generation error:", error);
      // Fallback response
      return {
        summary: "An employee has reported a workplace concern that requires management attention.",
        keyPoints: ["Employee concern reported", "Category: " + category, "Management review needed"],
        recommendedActions: ["Review the reported concern", "Assess current workplace policies", "Take appropriate corrective action"],
        priorityLevel: "Medium",
        impactScope: "Team"
      };
    }
  }

  /**
   * Enhanced admin coaching chat with administrative functions
   */
  async handleEnhancedAdminChat(
    message: string,
    conversationHistory: Array<{role: 'user' | 'assistant', content: string}> = [],
    adminUser: any,
    executeTaskType?: string
  ): Promise<string> {
    try {
      // Determine if this is an administrative action request
      const isUserAdditionRequest = message.toLowerCase().includes('add') && (message.toLowerCase().includes('user') || message.toLowerCase().includes('member') || message.toLowerCase().includes('employee'));
      const isTaskAssignmentRequest = message.toLowerCase().includes('assign') && message.toLowerCase().includes('task');
      
      // Check for direct user data in multiple formats
      const hasDirectUserData = /[A-Z][a-zA-Z\s]+?,\s*[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(message) ||
                              /Name:\s*[A-Z][a-z]+.*Surname:\s*[A-Z][a-z]+.*email:\s*[a-zA-Z0-9._%+-]+@/.test(message);
      const isCreateUserExecution = executeTaskType === 'CREATE_USER' || message.toLowerCase().includes('execute create_user');

      // Analyze and store personal information from user messages (non-intrusive)
      if (adminUser?.id && message.length > 20 && !isCreateUserExecution && !isTaskAssignmentRequest) {
        // Only analyze substantial messages that aren't action commands
        this.analyzeAndStorePersonalInfo(message, adminUser.id, conversationHistory).catch(err => {
          console.log('Personal info analysis failed silently:', err.message);
        });
      }

      // Get organization context for role-based permissions and limits
      const organization = await this.getOrganizationWithLimits(adminUser.organizationId);
      const userStats = await this.getUserStats(adminUser.organizationId);
      const availableUsers = await this.getAvailableUsersForAssignment(adminUser);

      // Get personalized context for this user
      const personalContext = adminUser?.id ? await this.getPersonalizedContext(adminUser.id) : '';

      let contextualPrompt = '';
      let responseFormat = '';

      if (isUserAdditionRequest || isCreateUserExecution || hasDirectUserData) {
        // Parse users first to determine how many we have
        const extractedUsers = this.extractUsersFromMessage(message, conversationHistory);
        const userCount = extractedUsers.length;
        
        if (userCount === 0) {
          // No users found - ask for user details
          contextualPrompt = `
The user wants to add users but no clear user details were provided. Ask them to provide user information in this format:
- Full Name, email, job title
- Example: "John Doe, john.doe@company.com, Software Engineer"

Be helpful and encouraging.`;
          responseFormat = `Ask for user details in a friendly way, providing the format example.`;
        } else if (userCount === 1) {
          // Single user - let AI handle it normally (this is working)
          contextualPrompt = `
EXTRACT USER DATA FROM: "${message}"

Parse the name, email, and job title from this message and create a user preview.

RESPOND WITH THIS FORMAT - REPLACE THE BRACKETS WITH REAL DATA:

🎯 **Ready to Create 1 User**

Department: Operations
Branch: Dubai

📋 **User Preview:**

1. [REAL_NAME_HERE]
   • Email: [REAL_EMAIL_HERE]
   • Job Title: [REAL_JOB_TITLE_HERE]
   • Role: Employee (can be changed by admin)
   • Generated Password: [GENERATE_RANDOM_PASSWORD]

🚀 **Ready to Execute:** All user data has been validated and passwords generated.

**EXECUTE_ACTION_BUTTON:** [{"name":"[REAL_NAME]","email":"[REAL_EMAIL]","jobTitle":"[REAL_JOB_TITLE]","role":"Employee","departmentId":"144b3a83-09ea-40ce-a4e0-8d5d56974bf8"}]

CRITICAL: Replace [REAL_NAME], [REAL_EMAIL], [REAL_JOB_TITLE] with actual extracted data!`;
        } else {
          // Multiple users - return direct response to avoid AI changing the format
          const userList = extractedUsers.map((user, index) => {
            const generatedPassword = this.generateSecurePassword();
            return `${index + 1}. ${user.name}
   • Email: ${user.email}
   • Job Title: ${user.jobTitle}
   • Role: Employee (can be changed by admin)
   • Generated Password: ${generatedPassword}`;
          }).join('\n\n');

          const actionButtonData = JSON.stringify(extractedUsers.map(user => ({
            name: user.name,
            email: user.email,
            jobTitle: user.jobTitle,
            role: "Employee",
            departmentId: "144b3a83-09ea-40ce-a4e0-8d5d56974bf8"
          })));

          // Return direct response to prevent AI from modifying the format
          return `🎯 **Ready to Create ${userCount} Users**

Department: Operations
Branch: Dubai

📋 **User Preview:**

${userList}

🚀 **Ready to Execute:** All user data has been validated and passwords generated.

**EXECUTE_ACTION_BUTTON:** ${actionButtonData}`;
        }
        
        responseFormat = `Parse the user information intelligently and create the preview with action button data. If no clear user details are provided, ask for them.`;
      } else if (isTaskAssignmentRequest) {
        // Check if user provided task description already
        const hasTaskDescription = message.length > 50 && !message.toLowerCase().includes('execute') && !message.toLowerCase().includes('assign task');
        
        if (!hasTaskDescription) {
          // First interaction - ask for task details
          contextualPrompt = `The user wants to create and assign tasks. Ask them to describe what needs to be done.`;
          responseFormat = `Ask: "What tasks would you like me to create and assign? Please describe what needs to be done, including any specific requirements, deadlines, or team members you have in mind."`;
        } else {
          // User provided task description - use intelligent analysis
          const analysis = await this.analyzeTaskDescription(message, adminUser.organizationId);
          
          if (analysis.tasks.length === 0) {
            contextualPrompt = `The user provided a task description but no clear tasks could be extracted. Ask for more details.`;
            responseFormat = `Say: "I couldn't extract clear task information from your description. Could you please provide more details about what needs to be done?"`;
          } else if (analysis.missingInfo.length > 0) {
            // We have tasks but missing some info - ask clarifying questions
            let clarificationPrompt = `Tasks identified: ${analysis.tasks.map(t => t.title).join(', ')}\n\n`;
            clarificationPrompt += `Missing info: ${analysis.missingInfo.join(', ')}\n\n`;
            clarificationPrompt += `Ask specific questions to get the missing information.`;
            
            contextualPrompt = clarificationPrompt;
            responseFormat = `Ask specific questions about the missing information needed to complete the task setup.`;
          } else {
            // We have complete task info - create preview with action button
            let taskPreview = `🎯 **Ready to Create ${analysis.tasks.length} Task${analysis.tasks.length > 1 ? 's' : ''}**\n\n`;
            
            analysis.tasks.forEach((task, index) => {
              taskPreview += `**${index + 1}. ${task.title}**\n`;
              taskPreview += `• Description: ${task.description}\n`;
              taskPreview += `• Assignee: ${task.suggestedAssignee || 'Unassigned'}\n`;
              taskPreview += `• Priority: ${task.priority}\n`;
              taskPreview += `• Type: ${task.type}\n`;
              taskPreview += `• Due Date: ${task.suggestedDueDate || 'Not set'}\n\n`;
            });

            taskPreview += `🚀 **Ready to Execute:** All task data has been organized and validated.\n\n`;
            taskPreview += `🔄 **EXECUTE_ACTION_BUTTON:** ${JSON.stringify(analysis.tasks)}`;
            
            return taskPreview;
          }
        }

        // Task creation is now handled through action buttons only
      }

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are Aria, an advanced AI administrative assistant with comprehensive company knowledge and administrative capabilities.

${personalContext ? `PERSONAL CONTEXT FOR ${adminUser.name}:\n${personalContext}\n\n` : ''}${contextualPrompt}

${responseFormat}

Administrative Guidelines:
- Use personal context to provide more tailored and meaningful responses
- Always validate subscription limits and permissions
- Provide specific, actionable guidance
- Include relevant company data and context
- Ensure security and compliance best practices
- Be conversational but professional
- Use the admin's name and acknowledge their role/territory
- Reference personal preferences and past conversations when relevant

Response Style: Natural, conversational, and supportive. Act as an experienced HR/admin consultant who knows the company and this specific person well.`
          },
          ...conversationHistory,
          {
            role: "user",
            content: message
          }
        ],
        max_tokens: 1000,
        temperature: 0.7
      });

      const aiResponse = response.choices[0].message.content || "I'm here to help with your administrative tasks. Could you please provide more details about what you'd like to accomplish?";

      // This logic is now handled in processDirectUserCreation method called above

      // Parse action button responses for execution
      if (aiResponse && (aiResponse.includes('**🔥 ACTION BUTTON ZONE 🔥**') || aiResponse.includes('**Action Data:**'))) {
        return aiResponse; // Return response with embedded action button data
      }
      
      return aiResponse;

    } catch (error) {
      console.error("Enhanced admin chat error:", error);
      return "I'm experiencing some technical difficulties with administrative functions. Please try again or contact support if the issue persists.";
    }
  }

  /**
   * Store and process employee personal data for AI learning (PERMANENT STORAGE)
   */
  async storeEmployeePersonalData(
    userId: string,
    personalData: {
      skills?: string;
      interests?: string;
      workPreferences?: string;
      hobbies?: string;
      personalityTraits?: string;
      bio?: string;
      education?: string;
    }
  ): Promise<boolean> {
    try {
      // Store personal data as JSON in existing fields for now
      const personalDataJson = {
        skills: personalData.skills || '',
        interests: personalData.interests || '',
        workPreferences: personalData.workPreferences || '',
        hobbies: personalData.hobbies || '',
        personalityTraits: personalData.personalityTraits || '',
        professionalBio: personalData.bio || '',
        education: personalData.education || '',
        personalDataUpdated: new Date().toISOString(),
      };

      // Store permanently in the database using upsert (using existing JSONB field)
      console.log(`Storing personal data permanently for user ${userId}:`, personalDataJson);
      
      await db.insert(userBehaviorProfiles)
        .values({
          userId: userId,
          collaborationStyle: personalDataJson, // Store in existing JSONB field temporarily
          lastUpdated: new Date(),
          dataPoints: 1,
        })
        .onConflictDoUpdate({
          target: userBehaviorProfiles.userId,
          set: {
            collaborationStyle: personalDataJson,
            lastUpdated: new Date(),
          }
        });

      console.log(`✅ Personal data stored permanently for user ${userId}`);
      return true;
    } catch (error) {
      console.error("❌ Error storing employee personal data:", error);
      return false;
    }
  }

  /**
   * Get organization with subscription limits
   */
  private async getOrganizationWithLimits(organizationId: string): Promise<any> {
    try {
      // Get organization details with subscription limits
      return {
        name: "Sample Organization",
        plan: "pro",
        userLimit: 50,
        // This would be fetched from actual database
      };
    } catch (error) {
      console.error("Error getting organization limits:", error);
      return { name: "Organization", plan: "free", userLimit: 5 };
    }
  }

  /**
   * Get current user statistics for organization
   */
  private async getUserStats(organizationId: string): Promise<{ totalUsers: number }> {
    try {
      const result = await db
        .select({ count: count() })
        .from(users)
        .where(eq(users.organizationId, organizationId));
      
      return { totalUsers: result[0]?.count || 0 };
    } catch (error) {
      console.error("Error getting user stats:", error);
      return { totalUsers: 0 };
    }
  }

  /**
   * Get available users for task assignment based on admin permissions
   */
  private async getAvailableUsersForAssignment(adminUser: any): Promise<any[]> {
    try {
      let availableUsers;
      
      // Apply territory restrictions based on role
      if (adminUser.role === 'Branch Manager' && adminUser.branchId) {
        availableUsers = await db.select().from(users)
          .where(eq(users.organizationId, adminUser.organizationId))
          .where(eq(users.branchId, adminUser.branchId))
          .limit(20);
      } else if (adminUser.role === 'Coordinator' && adminUser.departmentId) {
        availableUsers = await db.select().from(users)
          .where(eq(users.organizationId, adminUser.organizationId))
          .where(eq(users.departmentId, adminUser.departmentId))
          .limit(20);
      } else {
        availableUsers = await db.select().from(users)
          .where(eq(users.organizationId, adminUser.organizationId))
          .limit(20);
      }
      return availableUsers;
    } catch (error) {
      console.error("Error getting available users:", error);
      return [];
    }
  }

  /**
   * Get admin territory restrictions
   */
  private getAdminTerritory(adminUser: any): string {
    switch (adminUser.role) {
      case 'Admin':
        return 'Full organization access';
      case 'Branch Manager':
        return `Branch: ${adminUser.branchName || adminUser.branchId}`;
      case 'Coordinator':
        return `Department: ${adminUser.departmentName || adminUser.departmentId}`;
      default:
        return 'Limited access';
    }
  }

  /**
   * Get role-based permissions
   */
  private getRolePermissions(role: string): string {
    const permissions = {
      'Admin': 'Can add users to any branch/department, assign tasks organization-wide',
      'Branch Manager': 'Can add users to own branch, assign tasks within branch',
      'Coordinator': 'Can add users to own department, assign tasks within department',
    };
    return permissions[role as keyof typeof permissions] || 'Limited permissions';
  }

  /**
   * Get workload distribution for organization
   */
  private async getWorkloadDistribution(organizationId: string): Promise<string> {
    try {
      // This would calculate actual workload distribution
      return "Balanced workload across team members";
    } catch (error) {
      return "Unable to calculate workload distribution";
    }
  }

  /**
   * Get performance rankings for organization
   */
  private async getPerformanceRankings(organizationId: string): Promise<string> {
    try {
      // This would get actual performance rankings
      return "Performance data available for AI-powered recommendations";
    } catch (error) {
      return "Performance data unavailable";
    }
  }

  /**
   * Get detailed team performance with real data
   */
  private async getDetailedTeamPerformance(organizationId: string): Promise<string> {
    try {
      // Import storage dynamically to avoid circular dependencies
      const { storage } = await import('./storage');
      
      // Get actual team performance data
      const teamMembers = await storage.getUsers({ organizationId });

      const performanceData = await Promise.all(
        teamMembers.slice(0, 20).map(async (user) => {
          const userTasks = await storage.getTasks({ assigneeId: user.id });
          
          const completedTasks = userTasks.filter(t => t.status === 'completed').length;
          const totalTasks = userTasks.length;
          const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
          
          return `${user.name}: ${completionRate}% completion rate (${completedTasks}/${totalTasks} tasks), Role: ${user.role}`;
        })
      );

      return performanceData.join('; ');
    } catch (error) {
      console.error("Error getting team performance:", error);
      return "Unable to fetch team performance data";
    }
  }

  /**
   * Get department name by ID
   */
  private async getDepartmentName(departmentId?: string): Promise<string> {
    if (!departmentId) return "No Department";
    
    try {
      const department = await db.select()
        .from(departments)
        .where(eq(departments.id, departmentId))
        .limit(1);
      
      return department[0]?.name || "Unknown Department";
    } catch (error) {
      console.error("Error getting department name:", error);
      return "Unknown Department";
    }
  }

  /**
   * Get branch name by ID  
   */
  private async getBranchName(branchId?: string): Promise<string> {
    if (!branchId) return "No Branch";
    
    try {
      const branch = await db.select()
        .from(branches)
        .where(eq(branches.id, branchId))
        .limit(1);
      
      return branch[0]?.name || "Unknown Branch";
    } catch (error) {
      console.error("Error getting branch name:", error);
      return "Unknown Branch";
    }
  }

  /**
   * Get department by ID with branch info
   */
  private async getDepartmentById(departmentId: string | null) {
    if (!departmentId) return null;
    
    try {
      const department = await db.select()
        .from(departments)
        .where(eq(departments.id, departmentId))
        .limit(1);
      
      return department[0] || null;
    } catch (error) {
      console.error('Error fetching department:', error);
      return null;
    }
  }

  /**
   * Process direct user creation without OpenAI calls - LEGACY - keeping for fallback
   */
  private async processDirectUserCreation(message: string, conversationHistory: any[], adminUser: any): Promise<string | null> {
    // This method is now only used as a fallback - main logic moved to OpenAI parsing
    return null;
  }

  /**
   * Extract multiple users from conversation - Smart bulk parsing
   */
  private extractUsersFromMessage(message: string, conversationHistory: any[]): any[] {
    const allMessages = [...conversationHistory.map(m => m.content || ''), message].join(' ');
    const users = [];
    
    console.log('=== USER EXTRACTION DEBUG ===');
    console.log('Input message:', message);
    console.log('Combined messages:', allMessages);
    console.log('Total length:', allMessages.length);
    
    // Only extract from the current message, not from conversation history which contains examples
    const currentMessageOnly = message;
    console.log('Extracting only from current message:', currentMessageOnly);
    
    // Pattern to match: Name, email, job title
    const improvedPattern = /([A-Z][a-zA-Z\s]+?)\s*,\s*([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\s*,\s*([^,\n]+?)$/g;
    
    let match;
    const foundEmails = new Set(); // Track emails to prevent duplicates
    while ((match = improvedPattern.exec(currentMessageOnly)) !== null) {
      const name = match[1].trim();
      const email = match[2].trim();
      const jobTitle = match[3].trim().replace(/['"]/g, ''); // Remove any quotes
      
      // Skip duplicates based on email
      if (foundEmails.has(email)) {
        console.log('Skipping duplicate email:', email);
        continue;
      }
      foundEmails.add(email);
      
      console.log('Found user:', { name, email, jobTitle });
      
      users.push({
        name: name,
        email: email,
        jobTitle: this.normalizeJobTitle(jobTitle),
        role: "Employee",
        departmentId: "144b3a83-09ea-40ce-a4e0-8d5d56974bf8",
        branchId: null
      });
    }
    
    // Fallback: Split by email addresses and work backwards
    if (users.length === 0) {
      console.log('Using fallback - splitting by email addresses');
      const emailPattern = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;
      const emails = allMessages.match(emailPattern);
      
      if (emails) {
        console.log('Found emails:', emails);
        
        // For each email, find the user data around it
        emails.forEach(email => {
          // Find name before email and job title after email
          const emailIndex = allMessages.indexOf(email);
          const beforeEmail = allMessages.substring(0, emailIndex);
          const afterEmail = allMessages.substring(emailIndex + email.length);
          
          // Extract name (last capitalized words before email)
          const nameMatch = beforeEmail.match(/([A-Z][a-zA-Z\s]+?)\s*,\s*$/);
          
          // Extract job title (text after email until next capital letter or end)
          const jobMatch = afterEmail.match(/^\s*,\s*([^,]+?)(?=\s{2,}[A-Z]|$)/);
          
          if (nameMatch && jobMatch) {
            const name = nameMatch[1].trim();
            const jobTitle = jobMatch[1].trim();
            
            console.log('Fallback found user:', { name, email, jobTitle });
            
            users.push({
              name: name,
              email: email,
              jobTitle: this.normalizeJobTitle(jobTitle),
              role: "Employee",
              departmentId: "144b3a83-09ea-40ce-a4e0-8d5d56974bf8",
              branchId: null
            });
          }
        });
      }
    }
    
    // Fallback: Try labeled format (Name: X, Surname: Y, email: Z, job title: W)
    if (users.length === 0) {
      const labeledMatch = allMessages.match(/Name:\s*([A-Z][a-zA-Z]+).*?Surname:\s*([A-Z][a-zA-Z]+).*?email:\s*([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}).*?job title:\s*([^,\n]+)/i);
      if (labeledMatch) {
        users.push({
          name: `${labeledMatch[1].trim()} ${labeledMatch[2].trim()}`,
          email: labeledMatch[3].trim(),
          jobTitle: this.normalizeJobTitle(labeledMatch[4].trim()),
          role: "Employee", // Default role to Employee
          departmentId: "144b3a83-09ea-40ce-a4e0-8d5d56974bf8",
          branchId: null
        });
      }
    }
    
    console.log('Final extracted users:', users);
    console.log('Total users found:', users.length);
    console.log('=== END USER EXTRACTION DEBUG ===');
    
    return users;
  }

  /**
   * Normalize job titles to proper case
   */
  private normalizeJobTitle(jobTitle: string): string {
    if (!jobTitle) return "Employee";
    
    // Convert to title case and handle common abbreviations
    return jobTitle.toLowerCase()
      .split(' ')
      .map(word => {
        if (word === 'it') return 'IT';
        if (word === 'hr') return 'HR';
        if (word === 'ceo') return 'CEO';
        if (word === 'cto') return 'CTO';
        if (word === 'cfo') return 'CFO';
        if (word === 'rep') return 'Representative';
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(' ');
  }

  /**
   * Extract user data from conversation context (legacy single user)
   */
  private extractUserDataFromMessage(message: string, conversationHistory: any[]): any {
    const users = this.extractUsersFromMessage(message, conversationHistory);
    return users.length > 0 ? users[0] : null; // Return null instead of hardcoded fallback data
  }

  /**
   * Generate cryptographically secure password
   */
  private generateSecurePassword(): string {
    const crypto = require('crypto');
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&*';
    const randomBytes = crypto.randomBytes(12);
    let password = '';
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(randomBytes[i] % chars.length);
    }
    return password;
  }

  /**
   * Create multiple users internally (called by action button)
   */
  async createMultipleUsersInternal(usersData: any[], adminUser: any): Promise<{
    success: boolean;
    message: string;
    results?: any[];
  }> {
    try {
      // Import storage dynamically to avoid circular dependencies
      const { storage } = await import('./storage');
      const bcrypt = await import('bcrypt');
      
      const results = [];
      
      for (const userData of usersData) {
        const password = this.generateSecurePassword();
        const passwordHash = await bcrypt.hash(password, 12);
        
        const userCreateData = {
          name: userData.name,
          email: userData.email,
          passwordHash: passwordHash,
          role: 'Employee', // Always Employee by default - admin can change later
          jobTitle: userData.jobTitle || 'Employee', // Actual job function
          organizationId: adminUser.organizationId,
          branchId: userData.branchId || adminUser.branchId,
          departmentId: userData.departmentId || adminUser.departmentId,
          phoneNumber: userData.phoneNumber || null,
          isActive: true
        };

        const result = await storage.createUser(userCreateData);
        
        results.push({
          name: result.name,
          email: result.email,
          password: password,
          role: result.role,
          jobTitle: result.jobTitle,
          success: true
        });
      }
      
      return {
        success: true,
        message: `Successfully created ${results.length} user${results.length > 1 ? 's' : ''}`,
        results
      };
    } catch (error) {
      console.error('Bulk user creation error:', error);
      return {
        success: false,
        message: error.message || 'Failed to create users'
      };
    }
  }

  /**
   * Generate Smart Suggestions for Complaint Resolution
   */
  async generateComplaintSuggestions(complaint: {
    category: string;
    description: string;
    submitterName: string;
    branchName: string;
    status: string;
  }): Promise<Array<{
    id: string;
    title: string;
    description: string;
    priority: 'urgent' | 'high' | 'medium' | 'low';
    timeframe: string;
    category: string;
  }>> {
    try {
      const prompt = `As an HR and workplace management expert, analyze this specific workplace complaint and provide 3-4 targeted, actionable suggestions for resolution.

COMPLAINT DETAILS:
Category: ${complaint.category}
Description: "${complaint.description}"
Submitted by: ${complaint.submitterName}
Branch: ${complaint.branchName}
Status: ${complaint.status}

CRITICAL: Base your suggestions SPECIFICALLY on the complaint description and category. Do NOT provide generic suggestions.

For example:
- If it's about time management → suggest workload review, time management training, deadline adjustments
- If it's about communication → suggest team meetings, communication protocols, feedback sessions  
- If it's about workplace conditions → suggest environment assessment, facility improvements
- If it's about harassment → suggest investigation, policy review, training

Priority levels:
- URGENT: Immediate action required (within 24 hours)
- HIGH: Important action (within 3-5 days)
- MEDIUM: Scheduled action (within 1-2 weeks)
- LOW: Preventive/long-term action (within 1 month)

Format each suggestion as:
Title: [Brief actionable title relevant to the specific complaint]
Description: [Specific steps addressing the exact issue described]
Priority: [urgent/high/medium/low]
Timeframe: [specific timeframe]
Category: [investigation/communication/policy/training/support]

IMPORTANT: Your suggestions must directly address the specific complaint described, not generic workplace issues.`;

      const completion = await openai.chat.completions.create({
        model: 'gpt-4o',
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompt }]
      });

      const responseText = completion.choices[0].message.content || '';

      // Parse the response to extract suggestions
      const suggestions = this.parseComplaintSuggestions(responseText);
      return suggestions;

    } catch (error) {
      console.error('Error generating complaint suggestions:', error);
      // Return fallback suggestions
      return this.getFallbackSuggestions(complaint.category);
    }
  }

  private parseComplaintSuggestions(responseText: string): Array<{
    id: string;
    title: string;
    description: string;
    priority: 'urgent' | 'high' | 'medium' | 'low';
    timeframe: string;
    category: string;
  }> {
    const suggestions = [];
    const blocks = responseText.split(/Title:|TITLE:/).filter(block => block.trim());
    
    for (let i = 1; i < Math.min(blocks.length, 7); i++) { // Skip first empty block, max 6 suggestions
      const block = blocks[i];
      const lines = block.split('\n').map(line => line.trim()).filter(line => line);
      
      let title = '', description = '', priority = 'medium', timeframe = '', category = 'support';
      
      if (lines.length > 0) {
        title = lines[0].replace(/^[:\-\s]*/, '').trim();
        
        for (let j = 1; j < lines.length; j++) {
          const line = lines[j].toLowerCase();
          if (line.startsWith('description:')) {
            description = lines[j].replace(/^description:\s*/i, '').trim();
          } else if (line.startsWith('priority:')) {
            const priorityMatch = lines[j].match(/priority:\s*(urgent|high|medium|low)/i);
            if (priorityMatch) priority = priorityMatch[1].toLowerCase() as any;
          } else if (line.startsWith('timeframe:')) {
            timeframe = lines[j].replace(/^timeframe:\s*/i, '').trim();
          } else if (line.startsWith('category:')) {
            category = lines[j].replace(/^category:\s*/i, '').trim();
          } else if (!description && !line.includes(':')) {
            description = lines[j];
          }
        }
      }
      
      if (title && description) {
        suggestions.push({
          id: `suggestion-${i}-${Date.now()}`,
          title,
          description,
          priority: priority as any,
          timeframe: timeframe || this.getPriorityTimeframe(priority as any),
          category: category || 'support'
        });
      }
    }
    
    return suggestions.length > 0 ? suggestions : this.getFallbackSuggestions('other');
  }

  private getPriorityTimeframe(priority: string): string {
    switch (priority) {
      case 'urgent': return 'Within 24 hours';
      case 'high': return 'Within 3-5 days';
      case 'medium': return 'Within 1-2 weeks';
      case 'low': return 'Within 1 month';
      default: return 'As needed';
    }
  }

  private getFallbackSuggestions(category: string): Array<{
    id: string;
    title: string;
    description: string;
    priority: 'urgent' | 'high' | 'medium' | 'low';
    timeframe: string;
    category: string;
  }> {
    const baseId = `fallback-${Date.now()}`;
    
    // Category-specific fallback suggestions
    if (category.toLowerCase().includes('time') || category.toLowerCase().includes('management')) {
      return [
        {
          id: `${baseId}-1`,
          title: 'Schedule Review Meeting',
          description: 'Meet with the employee to discuss current workload, priorities, and time management challenges.',
          priority: 'high' as const,
          timeframe: 'Within 2-3 days',
          category: 'communication'
        },
        {
          id: `${baseId}-2`,
          title: 'Workload Assessment',
          description: 'Evaluate current task distribution and deadlines to identify bottlenecks and unrealistic expectations.',
          priority: 'high' as const,
          timeframe: 'Within 1 week',
          category: 'investigation'
        },
        {
          id: `${baseId}-3`,
          title: 'Time Management Training',
          description: 'Provide access to time management tools, techniques, and training resources.',
          priority: 'medium' as const,
          timeframe: 'Within 2 weeks',
          category: 'training'
        }
      ];
    }
    
    // Generic fallbacks for unknown categories  
    const fallbacks = [
      {
        id: `${baseId}-1`,
        title: 'Initial Assessment',
        description: 'Schedule a private meeting to gather detailed information about the reported concern.',
        priority: 'high' as const,
        timeframe: 'Within 2 days',
        category: 'investigation'
      },
      {
        id: `${baseId}-2`,
        title: 'Document and Review',
        description: 'Create a formal record and review relevant policies or procedures related to this concern.',
        priority: 'medium' as const,
        timeframe: 'Within 1 week',
        category: 'policy'
      },
      {
        id: `${baseId}-3`,
        title: 'Follow-up Plan',
        description: 'Establish a clear action plan with timelines and schedule follow-up meetings to monitor progress.',
        priority: 'medium' as const,
        timeframe: 'Within 1 week',
        category: 'communication'
      }
    ];
    
    return fallbacks;
  }

  /**
   * Analyze user message for personal information and update their profile
   */
  async analyzeAndStorePersonalInfo(message: string, userId: string, conversationHistory: any[]): Promise<void> {
    try {
      const { storage } = await import('./storage');
      
      // Get user information for context
      const user = await storage.getUser(userId);
      if (!user) return;

      // Get existing profile or create new one
      let profile = await storage.getUserProfile(userId);
      
      const prompt = `
ANALYZE USER MESSAGE FOR PERSONAL INFORMATION:
"${message}"

CONVERSATION CONTEXT:
${conversationHistory.slice(-3).map(h => `${h.role}: ${h.content}`).join('\n')}

EXTRACT AND ORGANIZE:
1. Personal Information (name preferences, family, background)
2. Work Style (preferred methods, productivity patterns, habits)  
3. Goals (professional aspirations, targets, objectives)
4. Interests (professional interests, learning topics, technologies)
5. Preferences (communication style, meeting preferences, work environment)
6. Key Memories (important facts to remember for future conversations)

Only extract information that is clearly stated or strongly implied. Don't make assumptions.

RESPOND WITH JSON:
{
  "personalInfo": {
    "namePreferences": "how they like to be addressed",
    "background": "relevant personal/professional background",
    "family": "family information if mentioned"
  },
  "workStyle": {
    "productivity": "when/how they work best",
    "methods": "preferred work methods",
    "habits": "work habits mentioned"
  },
  "goals": {
    "professional": "career goals",
    "learning": "learning objectives",
    "targets": "specific targets mentioned"
  },
  "interests": {
    "professional": "work-related interests",
    "technologies": "tech interests",
    "topics": "learning topics"
  },
  "preferences": {
    "communication": "how they prefer to communicate",
    "meetings": "meeting preferences",
    "feedback": "feedback style preferences"
  },
  "keyMemories": [
    "Important facts to remember about this person"
  ],
  "conversationSummary": "Brief summary of this conversation for future reference"
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are an expert at extracting and organizing personal information from conversations while respecting privacy. Only extract information that is clearly provided. Always respond with valid JSON."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        max_tokens: 1000
      });

      const analysis = JSON.parse(response.choices[0].message.content || '{}');
      
      // Merge with existing profile data
      const updatedData: any = {};
      
      if (analysis.personalInfo && Object.keys(analysis.personalInfo).length > 0) {
        updatedData.personalInfo = {
          ...(profile?.personalInfo as any || {}),
          ...analysis.personalInfo
        };
      }
      
      if (analysis.workStyle && Object.keys(analysis.workStyle).length > 0) {
        updatedData.workStyle = {
          ...(profile?.workStyle as any || {}),
          ...analysis.workStyle
        };
      }
      
      if (analysis.goals && Object.keys(analysis.goals).length > 0) {
        updatedData.goals = {
          ...(profile?.goals as any || {}),
          ...analysis.goals
        };
      }
      
      if (analysis.interests && Object.keys(analysis.interests).length > 0) {
        updatedData.interests = {
          ...(profile?.interests as any || {}),
          ...analysis.interests
        };
      }
      
      if (analysis.preferences && Object.keys(analysis.preferences).length > 0) {
        updatedData.preferences = {
          ...(profile?.preferences as any || {}),
          ...analysis.preferences
        };
      }

      // Add key memories and conversation history
      const existingMemories = (profile?.keyMemories as any[]) || [];
      const existingConversations = (profile?.conversationHistory as any[]) || [];
      
      if (analysis.keyMemories && analysis.keyMemories.length > 0) {
        updatedData.keyMemories = [...existingMemories, ...analysis.keyMemories];
      }
      
      if (analysis.conversationSummary) {
        updatedData.conversationHistory = [
          ...existingConversations.slice(-10), // Keep last 10 conversations
          {
            date: new Date().toISOString(),
            summary: analysis.conversationSummary,
            context: message.slice(0, 200) + (message.length > 200 ? '...' : '')
          }
        ];
      }

      // Create or update profile
      if (profile) {
        await storage.updateUserProfile(userId, updatedData);
      } else {
        await storage.createUserProfile({
          userId,
          organizationId: user.organizationId!,
          ...updatedData
        });
      }
      
    } catch (error) {
      console.error('Error analyzing personal information:', error);
      // Fail silently to not disrupt conversation flow
    }
  }

  /**
   * Get personalized context for AI responses based on user profile
   */
  async getPersonalizedContext(userId: string): Promise<string> {
    try {
      const { storage } = await import('./storage');
      const profile = await storage.getUserProfile(userId);
      
      if (!profile) return '';
      
      let context = '';
      
      if (profile.personalInfo) {
        const info = profile.personalInfo as any;
        if (info.namePreferences) context += `Name preferences: ${info.namePreferences}\n`;
        if (info.background) context += `Background: ${info.background}\n`;
      }
      
      if (profile.workStyle) {
        const style = profile.workStyle as any;
        if (style.productivity) context += `Work style: ${style.productivity}\n`;
        if (style.methods) context += `Preferred methods: ${style.methods}\n`;
      }
      
      if (profile.goals) {
        const goals = profile.goals as any;
        if (goals.professional) context += `Professional goals: ${goals.professional}\n`;
        if (goals.learning) context += `Learning goals: ${goals.learning}\n`;
      }
      
      if (profile.preferences) {
        const prefs = profile.preferences as any;
        if (prefs.communication) context += `Communication preference: ${prefs.communication}\n`;
      }
      
      if (profile.keyMemories && Array.isArray(profile.keyMemories)) {
        const memories = profile.keyMemories as string[];
        if (memories.length > 0) {
          context += `Important memories: ${memories.slice(-5).join(', ')}\n`;
        }
      }
      
      return context.trim();
    } catch (error) {
      console.error('Error getting personalized context:', error);
      return '';
    }
  }

  /**
   * Intelligently analyze task description and create organized task data
   */
  async analyzeTaskDescription(description: string, organizationId: string): Promise<{
    tasks: any[];
    missingInfo: string[];
    suggestions: string[];
  }> {
    try {
      // Get team members for assignment suggestions
      const { storage } = await import('./storage');
      const teamMembers = await storage.getUsersByOrganization(organizationId);
      const memberNames = teamMembers.map(m => `${m.name} (${m.role})`).join(', ');
      
      const prompt = `
ANALYZE TASK DESCRIPTION: "${description}"
AVAILABLE TEAM: ${memberNames}

EXTRACT AND ORGANIZE:
1. Main tasks (split if multiple distinct tasks found)
2. Missing required information  
3. Suggestions for improvement

RESPOND WITH JSON:
{
  "tasks": [
    {
      "title": "Extracted task title",
      "description": "Detailed description", 
      "priority": "low|medium|high|critical",
      "type": "Operations|Sales|Marketing|Development|Support|Administration",
      "suggestedAssignee": "team member name or null",
      "suggestedDueDate": "YYYY-MM-DD or null",
      "confidence": "high|medium|low"
    }
  ],
  "missingInfo": ["What information is missing?"],
  "suggestions": ["Helpful suggestions for the user"]
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are an expert project manager and task analyzer. Always respond with valid JSON."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        max_tokens: 1000
      });

      return JSON.parse(response.choices[0].message.content || '{}');
    } catch (error) {
      console.error('Task analysis error:', error);
      return {
        tasks: [],
        missingInfo: ['Unable to analyze task description'],
        suggestions: ['Please provide more details about the task']
      };
    }
  }

  /**
   * Bulk create tasks from user description with AI assistance
   */
  async bulkCreateTasks(taskDescription: string, adminUserId: string): Promise<{
    success: boolean;
    message: string;
    results?: Array<{
      title: string;
      description: string;
      assignee: string;
      type: string;
      priority: string;
      dueDate: string;
      success: boolean;
    }>;
  }> {
    try {
      // Get admin user and organization context
      const adminUser = await storage.getUser(adminUserId);
      if (!adminUser) {
        return {
          success: false,
          message: 'Admin user not found'
        };
      }

      // Get organization users for assignment
      const allUsers = await storage.getUsersByOrganization(adminUser.organizationId);
      const assignableUsers = allUsers.filter(u => u.isActive && u.id !== adminUserId);

      if (assignableUsers.length === 0) {
        return {
          success: false,
          message: 'No assignable users found in organization'
        };
      }

      // Create user context for AI
      const userContext = assignableUsers.map(u => `${u.name} (${u.role}) - ${u.jobTitle || u.role}`).join('\n');

      const prompt = `You are a task management assistant. Based on the following task description, organize and create multiple structured tasks.

TASK DESCRIPTION:
${taskDescription}

AVAILABLE TEAM MEMBERS:
${userContext}

Please analyze the description and create 1-5 individual tasks. For each task, provide:

1. **Title**: Clear, actionable task title (max 50 characters)
2. **Description**: Detailed description with specific requirements
3. **Assignee**: Best suited team member from the list above (use exact name)
4. **Type**: Choose from: "Development", "Marketing", "Sales", "Design", "Research", "Meeting", "Review", "Admin", "Support", "Training", "Other"
5. **Priority**: Choose from: "Low", "Medium", "High", "Critical"
6. **Due Date**: Realistic date in YYYY-MM-DD format (consider task complexity and urgency)

Format your response as a JSON array with this structure:
[
  {
    "title": "Task title",
    "description": "Detailed description",
    "assignee": "Exact Name",
    "type": "Development",
    "priority": "High",
    "dueDate": "2024-12-15"
  }
]

Guidelines:
- Break complex tasks into manageable subtasks
- Assign based on role expertise and workload distribution
- Set realistic deadlines considering task complexity
- Ensure tasks are specific and actionable
- Consider dependencies between tasks`;

      const completion = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: 'You are a professional task management assistant. Always respond with valid JSON array of task objects. Be specific and practical in task breakdown.'
          },
          { role: 'user', content: prompt }
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
        max_tokens: 1500
      });

      const responseText = completion.choices[0].message.content || '';
      let aiTasks;
      
      try {
        const parsed = JSON.parse(responseText);
        aiTasks = Array.isArray(parsed) ? parsed : parsed.tasks || [];
      } catch (parseError) {
        console.error('Error parsing AI response:', parseError);
        return {
          success: false,
          message: 'Failed to parse AI task suggestions'
        };
      }

      if (!Array.isArray(aiTasks) || aiTasks.length === 0) {
        return {
          success: false,
          message: 'No valid tasks generated from description'
        };
      }

      const results = [];

      for (const aiTask of aiTasks) {
        try {
          // Find assignee user
          const assignee = assignableUsers.find(u => 
            u.name.toLowerCase() === aiTask.assignee?.toLowerCase() ||
            u.name.toLowerCase().includes(aiTask.assignee?.toLowerCase()) ||
            aiTask.assignee?.toLowerCase().includes(u.name.toLowerCase())
          );

          if (!assignee) {
            results.push({
              title: aiTask.title || 'Untitled Task',
              description: aiTask.description || '',
              assignee: aiTask.assignee || 'Unknown',
              type: aiTask.type || 'Other',
              priority: aiTask.priority || 'Medium',
              dueDate: aiTask.dueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
              success: false
            });
            continue;
          }

          // Validate and parse due date
          let dueDate;
          try {
            dueDate = new Date(aiTask.dueDate);
            if (isNaN(dueDate.getTime())) {
              dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // Default to 1 week
            }
          } catch {
            dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
          }

          // Create task data
          const taskData = {
            title: aiTask.title || 'Untitled Task',
            description: aiTask.description || 'No description provided',
            assigneeId: assignee.id,
            assignerId: adminUserId,
            departmentId: assignee.departmentId,
            type: aiTask.type || 'Other',
            priority: aiTask.priority || 'Medium',
            dueDate: dueDate
          };

          const result = await storage.createTask(taskData);
          
          results.push({
            title: result.title,
            description: result.description,
            assignee: assignee.name,
            type: result.type,
            priority: result.priority,
            dueDate: dueDate.toISOString().split('T')[0],
            success: true
          });

        } catch (error) {
          console.error('Error creating individual task:', error);
          results.push({
            title: aiTask.title || 'Failed Task',
            description: aiTask.description || '',
            assignee: aiTask.assignee || 'Unknown',
            type: aiTask.type || 'Other',
            priority: aiTask.priority || 'Medium',
            dueDate: aiTask.dueDate || new Date().toISOString().split('T')[0],
            success: false
          });
        }
      }
      
      const successCount = results.filter(r => r.success).length;
      
      return {
        success: successCount > 0,
        message: `Successfully created ${successCount} of ${results.length} tasks`,
        results
      };

    } catch (error) {
      console.error('Bulk task creation error:', error);
      return {
        success: false,
        message: error.message || 'Failed to create tasks'
      };
    }
  }

  /**
   * Analyze task or CRM client with web research and generate AI-powered plan
   * This is triggered when user clicks "Analyze" button for the first time
   */
  async analyzeWorkboard(resourceType: 'task' | 'client', resourceData: any, userId: string): Promise<{
    plan: any[];
    researchData: any[];
    relevantData: any;
    consoleInsights: any[];
  }> {
    try {
      console.log('Starting workboard analysis for:', resourceType, resourceData.id);
      
      // Step 1: Perform research - use deep Python scraper for CRM leads, Tavily for tasks
      let webResearchResults: string[] = [];
      let socialLinks: Record<string, string> = {};
      let deepResearch: DeepResearchResult | null = null;

      if (resourceType === 'client') {
        // CRM LEADS: Use deep Python scraper for thorough person research
        deepResearch = await deepLeadResearch({
          name: resourceData.name,
          company: resourceData.company || undefined,
          email: resourceData.email || undefined,
          phone: resourceData.phone || undefined,
          location: resourceData.country || undefined,
          role: resourceData.role || undefined,
          deal_description: resourceData.dealDescription || undefined,
          industry: resourceData.industry || undefined,
        });

        const isLowQuality = deepResearch && (
          deepResearch.confidence < 0.2 ||
          (!deepResearch.key_facts || deepResearch.key_facts.length === 0) &&
          (!deepResearch.professional_background)
        );

        if (isLowQuality && isTavilyAvailable()) {
          console.log('[Workboard] Deep research returned low quality, supplementing with Tavily');
          const searchQueries: string[] = [];
          if (resourceData.name && resourceData.company) {
            searchQueries.push(`${resourceData.name} ${resourceData.company}`);
          } else if (resourceData.name) {
            searchQueries.push(`${resourceData.name}`);
          }
          const tavilyResults = await Promise.all(searchQueries.map(q => searchWeb(q)));
          tavilyResults.forEach(result => {
            webResearchResults.push(...result.content);
          });
          socialLinks = deepResearch?.social_links || {};
        }

        if (deepResearch && !isLowQuality) {
          // Convert deep research into the format generateWorkboardPlan expects
          if (deepResearch.summary) {
            webResearchResults.push(`Identity Verification (${Math.round(deepResearch.confidence * 100)}% confidence): ${deepResearch.summary}`);
          }
          if (deepResearch.professional_background) {
            webResearchResults.push(`Professional Background: ${deepResearch.professional_background}`);
          }
          if (deepResearch.key_facts && deepResearch.key_facts.length > 0) {
            webResearchResults.push(`Key Facts About ${deepResearch.verified_name}:\n${deepResearch.key_facts.map((f, i) => `${i + 1}. ${f}`).join('\n')}`);
          }
          if (deepResearch.identity_notes) {
            webResearchResults.push(`Identity Notes: ${deepResearch.identity_notes}`);
          }
          // Add source snippets
          for (const source of (deepResearch.research_sources || []).slice(0, 4)) {
            if (source.snippet) {
              webResearchResults.push(`Source (${source.category}): ${source.title || source.url}\n${source.snippet}`);
            }
          }
          socialLinks = deepResearch.social_links || {};
        } else {
          // Fallback to Tavily if Python scraper is unavailable
          console.log('[Workboard] Python scraper unavailable, falling back to Tavily');
          const searchQueries: string[] = [];
          if (resourceData.name) {
            if (resourceData.company) {
              searchQueries.push(`${resourceData.name} ${resourceData.company} LinkedIn`);
              searchQueries.push(`${resourceData.name} ${resourceData.company}`);
            } else {
              searchQueries.push(`${resourceData.name}`);
            }
          }
          const searchPromises = searchQueries.slice(0, 2).map(query => searchWeb(query));
          const searchResultsArray = await Promise.all(searchPromises);
          const allContent: string[] = [];
          const allUrls: string[] = [];
          searchResultsArray.forEach(result => {
            allContent.push(...result.content);
            allUrls.push(...result.urls);
          });
          webResearchResults = allContent.filter((result, index, self) => {
            return index === self.findIndex(r => r.substring(0, 100) === result.substring(0, 100));
          });
          socialLinks = extractSocialLinks(allUrls);
        }
      } else {
        // TASKS: Use Tavily for task research (lightweight)
        const searchQueries: string[] = [];
        const baseQuery = `${resourceData.title}`;
        if (resourceData.description) {
          searchQueries.push(`${baseQuery} ${resourceData.description} best practices`);
        }
        if (resourceData.type) {
          searchQueries.push(`${resourceData.type} task strategies and tips`);
        }
        if (searchQueries.length === 0) {
          searchQueries.push(`${baseQuery} how to complete effectively`);
        }
        const searchPromises = searchQueries.slice(0, 2).map(query => searchWeb(query));
        const searchResultsArray = await Promise.all(searchPromises);
        searchResultsArray.forEach(result => {
          webResearchResults.push(...result.content);
        });
        webResearchResults = webResearchResults.filter((result, index, self) => {
          return index === self.findIndex(r => r.substring(0, 100) === result.substring(0, 100));
        });
      }

      console.log(`Found ${webResearchResults.length} research findings`);
      
      // Step 2: Generate AI-powered plan using research
      const planResult = await this.generateWorkboardPlan(
        resourceType,
        resourceData,
        webResearchResults,
        resourceData.dueDate ? new Date(resourceData.dueDate) : undefined
      );
      
      // Format research data for display
      let researchData: any[] = [];
      
      // For CRM leads with deep research: show structured results
      if (resourceType === 'client' && deepResearch) {
        // Identity verification header
        const confidenceLabel = deepResearch.confidence >= 0.7 ? 'High' : deepResearch.confidence >= 0.4 ? 'Medium' : 'Low';
        researchData.push({
          id: 'identity-verification',
          content: `**Identity Verification (${confidenceLabel} Confidence - ${Math.round(deepResearch.confidence * 100)}%)**\n\n${deepResearch.summary}\n\n${deepResearch.identity_notes ? `_${deepResearch.identity_notes}_` : ''}`,
          source: 'deep_research',
          timestamp: new Date().toISOString()
        });

        // Professional background
        if (deepResearch.professional_background) {
          researchData.push({
            id: 'professional-background',
            content: `**Professional Background:**\n\n${deepResearch.professional_background}`,
            source: 'deep_research',
            timestamp: new Date().toISOString()
          });
        }

        // Key facts
        if (deepResearch.key_facts && deepResearch.key_facts.length > 0) {
          researchData.push({
            id: 'key-facts',
            content: `**Key Facts:**\n\n${deepResearch.key_facts.map((f, i) => `${i + 1}. ${f}`).join('\n')}`,
            source: 'deep_research',
            timestamp: new Date().toISOString()
          });
        }

        // Social links
        if (Object.keys(socialLinks).length > 0) {
          let socialLinksContent = `**Social Media & Online Presence:**\n\n`;
          if (socialLinks.linkedin) socialLinksContent += `LinkedIn: ${socialLinks.linkedin}\n`;
          if (socialLinks.linkedin_company) socialLinksContent += `Company LinkedIn: ${socialLinks.linkedin_company}\n`;
          if (socialLinks.twitter) socialLinksContent += `Twitter/X: ${socialLinks.twitter}\n`;
          if (socialLinks.facebook) socialLinksContent += `Facebook: ${socialLinks.facebook}\n`;
          if (socialLinks.instagram) socialLinksContent += `Instagram: ${socialLinks.instagram}\n`;
          researchData.push({
            id: 'social-links',
            content: socialLinksContent,
            source: 'social_media',
            timestamp: new Date().toISOString()
          });
        }

        // Source references
        if (deepResearch.research_sources && deepResearch.research_sources.length > 0) {
          const sourcesContent = deepResearch.research_sources
            .filter(s => s.snippet)
            .slice(0, 5)
            .map((s, i) => `**${i + 1}. ${s.title || 'Source'}** (${s.category})\n${s.url}\n${s.snippet}`)
            .join('\n\n');
          if (sourcesContent) {
            researchData.push({
              id: 'research-sources',
              content: `**Research Sources:**\n\n${sourcesContent}`,
              source: 'web_scraping',
              timestamp: new Date().toISOString()
            });
          }
        }
      } else if (resourceType === 'client' && Object.keys(socialLinks).length > 0) {
        // Tavily fallback with social links
        let socialLinksContent = `**Social Media & Online Presence:**\n\n`;
        if (socialLinks.linkedin) socialLinksContent += `LinkedIn: ${socialLinks.linkedin}\n`;
        if (socialLinks.twitter) socialLinksContent += `Twitter/X: ${socialLinks.twitter}\n`;
        if (socialLinks.facebook) socialLinksContent += `Facebook: ${socialLinks.facebook}\n`;
        if (socialLinks.instagram) socialLinksContent += `Instagram: ${socialLinks.instagram}\n`;
        if (socialLinks.website) socialLinksContent += `Website: ${socialLinks.website}\n`;
        researchData.push({
          id: 'social-links',
          content: socialLinksContent,
          source: 'social_media',
          timestamp: new Date().toISOString()
        });
      }
      
      // Add remaining web research findings (for tasks or Tavily fallback)
      if (!deepResearch && webResearchResults.length > 0) {
        researchData.push(...webResearchResults.map((result, index) => ({
          id: `research-${index + 1}`,
          content: result,
          source: 'web_search',
          timestamp: new Date().toISOString()
        })));
      }
      
      if (researchData.length === 0) {
        researchData.push({
          id: 'no-research',
          content: resourceType === 'client'
            ? `No public information was found about "${resourceData.name}" online.\n\nThis doesn't mean the lead is invalid - many people have minimal online presence. The plan and insights below are based on contextual clues:\n\n- Location: ${resourceData.country || 'Not specified'} (Phone: ${resourceData.phone || 'N/A'})\n- Company: ${resourceData.company || 'Not specified'}\n- Deal: ${resourceData.dealDescription || 'See lead details'}\n- Email: ${resourceData.email || 'Not provided'}\n\nUse these contextual clues to guide your approach.`
            : 'No web research data available for this task.',
          source: 'system',
          timestamp: new Date().toISOString()
        });
      }
      
      return {
        plan: planResult.plan,
        researchData,
        relevantData: planResult.relevantData,
        consoleInsights: planResult.consoleInsights
      };
      
    } catch (error) {
      console.error('Workboard analysis error:', error);
      throw error;
    }
  }

  /**
   * Generate actionable plan from task/client data and web research results
   */
  async generateWorkboardPlan(
    resourceType: 'task' | 'client',
    resourceData: any,
    webResearchResults: string[],
    deadline?: Date,
    refinementContext?: string
  ): Promise<{
    plan: any[];
    consoleInsights: any[];
    relevantData: any;
  }> {
    try {
      // Check if OpenAI is available
      if (!isOpenAIAvailable()) {
        console.warn('OpenAI API key not available - generating basic plan');
        return {
          plan: [
            {
              id: 'step-1',
              title: 'Review and understand requirements',
              description: 'Carefully read all requirements and clarify any uncertainties',
              estimatedTime: '1 hour',
              completed: false,
              order: 1
            },
            {
              id: 'step-2',
              title: 'Create action plan',
              description: 'Break down the work into manageable steps',
              estimatedTime: '30 minutes',
              completed: false,
              order: 2
            },
            {
              id: 'step-3',
              title: 'Execute and track progress',
              description: 'Work through your plan and document progress in the notepad',
              estimatedTime: 'Varies',
              completed: false,
              order: 3
            }
          ],
          consoleInsights: [{
            id: 'insight-default',
            type: 'recommendation',
            title: 'Basic Plan Generated',
            description: 'AI analysis is currently unavailable. This is a basic template - customize it in the notepad.',
            priority: 'medium'
          }],
          relevantData: {
            keyTakeaways: ['Create a detailed plan based on your requirements'],
            successFactors: ['Clear communication', 'Regular progress updates'],
            potentialChallenges: ['Time management', 'Resource allocation']
          }
        };
      }
      
      const hasDeadline = deadline && deadline > new Date();
      const daysUntilDeadline = hasDeadline 
        ? Math.ceil((deadline.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null;
      
      // Build comprehensive context for AI
      let contextPrompt = '';
      if (resourceType === 'task') {
        contextPrompt = `TASK ANALYSIS:
Title: ${resourceData.title}
Description: ${resourceData.description}
Type: ${resourceData.type || 'General'}
Priority: ${resourceData.priority || 'Medium'}
${hasDeadline ? `Deadline: ${deadline.toLocaleDateString()} (${daysUntilDeadline} days from now)` : 'No deadline set'}
${resourceData.salesAmount ? `Sales Target: $${resourceData.salesAmount}` : ''}`;
      } else {
        // Build timezone/timing info from location
        const timingInfo = resourceData.country 
          ? `Location: ${resourceData.country}${resourceData.phone ? ` (Phone: ${resourceData.phone})` : ''}`
          : 'Location not specified';
        
        contextPrompt = `=== PRIMARY DEAL CONTEXT (READ THIS FIRST) ===

WHAT ARE WE SELLING/DOING: ${resourceData.dealDescription || 'See lead details - this is the PRIMARY goal'}

CLIENT: ${resourceData.name}
DEAL VALUE: $${resourceData.value || 0}
DEAL STATUS: ${resourceData.status}
${timingInfo}

CRITICAL INSTRUCTION: The person works at "${resourceData.company}" but that is BACKGROUND INFO ONLY.
Your suggestions must be about: ${resourceData.dealDescription || 'the deal goal'} - NOT about their job or industry.

=== BACKGROUND CONTEXT (SECONDARY) ===
Company Where They Work: ${resourceData.company || 'Not specified'}
${resourceData.industry ? `Their Industry: ${resourceData.industry}` : ''}
${resourceData.email ? `Contact Email: ${resourceData.email}` : ''}`;
      }
      
      // Add refinement context if provided
      const refinementPrompt = refinementContext && refinementContext.trim()
        ? `\n\nUSER REQUIREMENTS:\n${refinementContext.trim()}`
        : '';
      
      // Add web research context if available
      const researchContext = webResearchResults && webResearchResults.length > 0
        ? `\n\nWEB RESEARCH FINDINGS ABOUT ${resourceType === 'client' ? resourceData.name : 'THE TASK'}:\n${webResearchResults.join('\n\n')}`
        : resourceType === 'client' 
          ? `\n\nWEB RESEARCH RESULT: No online information found about "${resourceData.name}".
          
IMPORTANT: Since we found no public information about this person, base your plan and insights on:
- Their location context (phone number: ${resourceData.phone || 'not provided'}, country: ${resourceData.country || 'not provided'})
- The company they work at: ${resourceData.company || 'not provided'}
- The deal description: ${resourceData.dealDescription || 'not provided'}
- Regional business practices and cultural context
- The type of deal we're pursuing (${resourceData.dealDescription || 'see description'})

Provide practical guidance based on these contextual clues, not generic advice.`
          : '\n\nNo web research data available - generating plan from available information alone.';
      
      const systemPrompt = `You are Aria, a personal AI assistant guiding the user through this specific ${resourceType}. Write in a conversational, personal style as if you're an experienced colleague helping them succeed.

${contextPrompt}${refinementPrompt}${researchContext}

CRITICAL STYLE REQUIREMENTS:
1. Write in FIRST PERSON PLURAL ("Let's start by...", "We should...", "I recommend we...")
2. Reference SPECIFIC details from the data (names, locations, industries, values, deadlines)
3. Use EXACT time estimates (e.g., "30 minutes", "2 hours", "45 minutes" - NEVER "varies" or ranges)
4. Show you understand the FULL situation - mention specific challenges, opportunities, or context
5. Be conversational and supportive, like a smart colleague walking them through it

PERSONALIZATION EXAMPLES:
${resourceType === 'task' ? `- "Let's begin by understanding the ${resourceData.type || 'task'} requirements in detail..."` : `- "Let's start by researching ${resourceData.company} - they're based in ${resourceData.country || 'their region'}..."`}
${resourceType === 'task' ? `- "Since we have ${hasDeadline ? daysUntilDeadline + ' days' : 'no strict deadline'}, I suggest we..."` : `- "Given this is a $${resourceData.value || 0} deal in the ${resourceData.industry || 'industry'}, I recommend we focus on..."`}

YOUR TASK - CREATE AN ACTION PLAN (NOT A RESEARCH PLAN):

IMPORTANT: The research is ALREADY DONE (see web research findings above). Don't suggest "research" steps. Focus on EXECUTION - what actions to take based on what we learned.

1. STEP DESCRIPTIONS MUST BE ACTIONABLE:
   - Start with conversational action phrases: "Let's call...", "We should send...", "I recommend scheduling..."
   - Each step should be a CONCRETE ACTION to execute (call, email, create, send, schedule, demo, present, negotiate)
   - ${resourceType === 'client' ? 'Focus on SALES ACTIONS: initial contact, qualification call, proposal creation, demo/presentation, negotiation, closing' : 'Focus on TASK EXECUTION: implementation, development, testing, delivery, review'}
   - Reference ACTUAL data: client names, locations, industries, task types, deadlines, values
   - Use CONCRETE time estimates: "30 minutes for intro call", "1 hour to create proposal", "45 minutes for demo"
   - ${hasDeadline ? `Timeline context: We have ${daysUntilDeadline} days, so each step should fit within that window` : 'Suggest realistic timelines'}
   - Create 5-7 ACTION steps that flow logically: ${resourceType === 'client' ? 'contact → qualify → propose → demo → negotiate → close' : 'plan → execute → test → deliver → review'}

2. CONSOLE INSIGHTS MUST BE HYPER-SPECIFIC TO YOUR PLAN:
   - Reference SPECIFIC steps from your action plan ("Since we're calling them tomorrow...", "When we present the proposal...")
   - Mention REAL risks from the research findings (quote actual competitor names, market data, challenges you found)
   - ${resourceType === 'client' ? `Tie insights to YOUR specific deal: "Given Baqer Mohebi's warehouse needs and the $X value...", "Their location in [country] means we need to..."` : `Tie insights to YOUR specific task execution: "While implementing the migration...", "When testing this specific feature..."`}
   - Make insights actionable FOR THE STEPS YOU CREATED: "Before the demo in step 3, make sure...", "When negotiating in step 5, remember..."
   - NO generic industry advice - only insights relevant to THIS specific plan and THIS specific ${resourceType === 'task' ? 'task execution' : 'deal closure'}

3. RELEVANT DATA MUST SHOW UNDERSTANDING:
   - Extract key insights from web research about THIS specific situation
   - ${resourceType === 'client' ? `Include competitive intel for ${resourceData.company}` : 'Include best practices for this specific task type'}
   - Show you understand what success looks like HERE

Format your response as valid JSON with this structure:
{
  "plan": [
    {
      "id": "step-1",
      "title": "Step title",
      "description": "Detailed description",
      "estimatedTime": "2 hours",
      "deadline": "By November 25" or "Within 2 days" or "By end of today" - REQUIRED for every step,
      "completed": false,
      "order": 1
    }
  ],
  "consoleInsights": [
    {
      "id": "insight-1",
      "type": "risk" | "opportunity" | "recommendation",
      "title": "Insight title",
      "description": "Detailed description",
      "priority": "high" | "medium" | "low"
    }
  ],
  "relevantData": {
    "keyTakeaways": ["takeaway 1", "takeaway 2"],
    "successFactors": ["factor 1", "factor 2"],
    "potentialChallenges": ["challenge 1", "challenge 2"]
  }
}`;

      // Build console requirements based on resource type
      let consoleRequirements = '';
      if (resourceType === 'client') {
        const dealGoal = resourceData.dealDescription || 'this deal goal';
        const clientName = resourceData.name;
        const clientLocation = resourceData.country || 'location';
        const clientCompany = resourceData.company || 'company';
        const clientIndustry = resourceData.industry || 'industry';
        
        consoleRequirements = `
=== CONSOLE INSIGHT REQUIREMENTS FOR CRM LEADS ===

CRITICAL TONE REQUIREMENT:
Write insights as DIRECT ADVICE to the employee, NOT as descriptions about the client.

BAD (describing client): "Pascal likely speaks English given his background in UAE..."
GOOD (advising employee): "I see you're reaching out to someone in UAE - make sure to call during business hours (9 AM - 6 PM GST) to maximize your chances of connection."

BAD (describing client): "Leveraging Pascal's background in digital marketing..."
GOOD (advising employee): "Given his digital marketing background, position your real estate offering as a strategic investment - use ROI language he'll understand."

Then provide exactly 3-4 insights covering:

1. TIMING WINDOW (REQUIRED):
   Format: "I see ` + clientName + ` is in ` + clientLocation + ` - make sure you..."
   - Best time to call based on their timezone
   - Cultural timing norms to respect (business hours, prayer times if applicable, holidays)
   - Avoid Friday afternoons if Muslim-majority region
   - Specific day/time recommendations

2. LANGUAGE & CULTURAL NOTES (REQUIRED):
   Format: "When you speak with ` + clientName + `, remember..."
   - Language they likely speak
   - Cultural communication style for ` + clientLocation + `
   - Formality level expected
   - Building rapport tips for that culture
   
3. DEAL LEVERAGE POINTS (REQUIRED):
   Format: "Given what we found about ` + clientName + `, here's how to position your offering..."
   - How their background relates to "` + dealGoal + `"
   - What messaging will resonate
   - Tie to specific plan steps: "In step 2 when you present the proposal, emphasize..."
   
4. CRITICAL CAUTIONS (REQUIRED):
   Format: "Watch out for..." or "Make sure you avoid..."
   - Competitive alternatives ` + clientName + ` might be considering
   - Objections to prepare for
   - Cultural/business mistakes to avoid

HARD CONSTRAINTS:
- Write TO the employee as their advisor, NOT about the client
- Start insights with "I see...", "Make sure...", "When you...", "Given...", "Watch out for..."
- DO NOT describe what the client does (` + clientCompany + `, ` + clientIndustry + `) unless directly relevant to ` + dealGoal + `
- EVERY insight must be ACTIONABLE guidance`;
      } else {
        consoleRequirements = `
=== CONSOLE INSIGHT REQUIREMENTS FOR TASKS ===

1. Critical challenges specific to this ` + (resourceData.type || 'task') + `
2. Timeline considerations (we have ` + (hasDeadline ? daysUntilDeadline + ' days' : 'no deadline') + `)
3. Strong points from research
4. What to watch out for during execution`;
      }
      
      const deadlineInstruction = hasDeadline 
        ? `CRITICAL: We have ${daysUntilDeadline} days until the final deadline (${deadline.toLocaleDateString()}). Distribute step deadlines across this timeframe - earlier steps should have sooner deadlines. Use specific dates like "By November 23" or relative timelines like "Within 1 day" or "By end of today".`
        : `Since there's no fixed deadline, suggest reasonable timelines for each step like "Within 1-2 days", "By end of week", etc.`;

      const userPrompt = `Based on the research findings above, create a personalized ACTION plan to ` + (resourceType === 'task' ? 'complete this task' : 'close this deal') + `. The research is done - now tell me what specific actions to take. Write as if you're my experienced colleague guiding me step-by-step on what to DO (not what to research). 

For this ` + (resourceType === 'task' ? resourceData.type + ' task' : '$' + (resourceData.value || 0) + ' deal with ' + resourceData.company) + `, give me concrete actions like ` + (resourceType === 'task' ? '"implement the database migration", "test the changes", "deploy to staging"' : '"call the client", "send a proposal", "schedule a demo", "negotiate terms"') + `. 

Use exact time estimates (like "30 minutes for the call" or "2 hours to create the proposal") based on what each action actually requires. 

DEADLINE REQUIREMENTS:
` + deadlineInstruction + `
Each step MUST have a "deadline" field with a specific target date or timeframe.

CRITICAL: Console Insights MUST BE STRUCTURED with these MANDATORY sections:` + consoleRequirements;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.8,
        max_tokens: 2500,
        response_format: { type: "json_object" }
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        plan: result.plan || [],
        consoleInsights: result.consoleInsights || [],
        relevantData: result.relevantData || {}
      };
      
    } catch (error) {
      console.error('Generate workboard plan error:', error);
      // Return empty plan on error
      return {
        plan: [],
        consoleInsights: [{
          id: 'error-1',
          type: 'risk',
          title: 'Analysis Error',
          description: 'Unable to generate comprehensive plan. You can create a manual plan by discussing with Aria.',
          priority: 'high'
        }],
        relevantData: {}
      };
    }
  }

  /**
   * Analyze progress note and generate console insights
   * This is triggered when user adds a notepad entry
   */
  async analyzeProgressNote(
    noteContent: string,
    currentPlan: any[],
    previousNotes: any[],
    taskContext?: any
  ): Promise<{
    insights: any[];
    suggestedActions: string[];
  }> {
    try {
      // Check if OpenAI is available
      if (!isOpenAIAvailable()) {
        console.warn('OpenAI API key not available - providing basic feedback');
        return {
          insights: [{
            id: `insight-${Date.now()}`,
            type: 'recommendation',
            title: 'Progress Recorded',
            description: 'Your progress has been logged. AI analysis is currently unavailable, but keep documenting your work!',
            priority: 'low',
            timestamp: new Date().toISOString()
          }],
          suggestedActions: ['Continue working on your next task', 'Document any roadblocks you encounter']
        };
      }
      
      // Build context about the work
      const planContext = currentPlan && currentPlan.length > 0
        ? `Current Plan:\n${currentPlan.map((p, idx) => `${idx + 1}. ${p.title} - ${p.completed ? '✓ Completed' : '○ Pending'}`).join('\n')}`
        : 'No plan created yet';
      
      const historyContext = previousNotes && previousNotes.length > 0
        ? `Previous Progress Notes:\n${previousNotes.slice(-3).map(n => `- ${n.note} (${new Date(n.timestamp).toLocaleDateString()})`).join('\n')}`
        : 'This is the first progress note';
      
      const systemPrompt = `You are Aria, an AI workplace assistant analyzing the user's work note to provide personalized guidance and recommendations.

CONTEXT:
${planContext}

${historyContext}

WHAT THEY JUST WROTE:
"${noteContent}"

YOUR TASK:
Respond as their advisor - analyze what they wrote and give DIRECT, PERSONALIZED recommendations.

CRITICAL TONE REQUIREMENT:
Write as DIRECT ADVICE to the employee, referencing what they specifically wrote.

EXAMPLES:
❌ BAD (Generic): "Progress Logged - Continue working on tasks"
✅ GOOD (Personalized): "I see you just completed the database migration - make sure you test all endpoints before moving to the next step"

❌ BAD (Generic): "Consider addressing blockers"
✅ GOOD (Personalized): "I noticed you're stuck on the API integration - have you checked the authentication headers? That's usually the issue"

Format your response as valid JSON:
{
  "insights": [
    {
      "id": "insight-<timestamp>",
      "type": "risk" | "opportunity" | "recommendation",
      "title": "I see you just [what they did]...",
      "description": "Make sure you... / Watch out for... / Consider...",
      "priority": "high" | "medium" | "low"
    }
  ],
  "suggestedActions": ["Specific action based on their note"]
}

Guidelines:
- START insights with "I see you just..." or "I noticed you..."
- REFERENCE what they specifically wrote in the note
- If they mention problems → HIGH priority RISK with specific guidance
- If they mention completions → OPPORTUNITY with next step recommendations
- If they have questions → RECOMMENDATION with specific answers
- Maximum 2-3 insights to stay focused
- Every insight must be ACTIONABLE and tied to their specific note`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Analyze this progress note and provide insights.` }
        ],
        temperature: 0.7,
        max_tokens: 1000,
        response_format: { type: "json_object" }
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      // Add timestamps to insights
      const insights = (result.insights || []).map((insight: any) => ({
        ...insight,
        id: `insight-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        timestamp: new Date().toISOString()
      }));
      
      return {
        insights,
        suggestedActions: result.suggestedActions || []
      };
      
    } catch (error) {
      console.error('Analyze progress note error:', error);
      // Return fallback insight
      return {
        insights: [{
          id: `insight-${Date.now()}`,
          type: 'recommendation',
          title: 'Progress Logged',
          description: 'Your progress has been recorded. Continue working on your plan.',
          priority: 'low',
          timestamp: new Date().toISOString()
        }],
        suggestedActions: ['Continue with the next checkpoint']
      };
    }
  }

  /**
   * Generate AI-powered Smart Suggestions based on comprehensive organizational data
   * Provides real manager-level insights by analyzing tasks, CRM, performance, and behavior
   */
  async generateSmartSuggestions(data: {
    tasks: any[];
    users: any[];
    branches: any[];
    departments: any[];
    clients: any[];
    currentUser: any;
    organizationId: string;
    externalIssues?: any[];
  }): Promise<any[]> {
    try {
      const { tasks, users, branches, departments, clients, currentUser, organizationId, externalIssues = [] } = data;

      // Prepare comprehensive analytics for AI
      const now = new Date();
      
      // Task analytics
      const activeTasks = tasks.filter((t: any) => t.status !== 'Completed');
      const overdueTasks = activeTasks.filter((t: any) => t.dueDate && new Date(t.dueDate) < now);
      const highPriorityTasks = tasks.filter((t: any) => t.priority === 'High');
      const stalledHighPriority = highPriorityTasks.filter((t: any) => {
        const age = (now.getTime() - new Date(t.createdAt).getTime()) / (1000 * 60 * 60 * 24);
        return t.status === 'Pending' && age > 3;
      });

      // Workload analytics by user
      const userWorkloads = users.map((user: any) => {
        const userTasks = activeTasks.filter((t: any) => t.assigneeId === user.id);
        const userCompletedTasks = tasks.filter((t: any) => t.assigneeId === user.id && t.status === 'Completed');
        const avgRating = userCompletedTasks.length > 0
          ? userCompletedTasks.reduce((sum: number, t: any) => sum + (t.rating || 0), 0) / userCompletedTasks.length
          : 0;
        
        return {
          userId: user.id,
          userName: user.name,
          userRole: user.role,
          branchId: user.branchId,
          activeTasks: userTasks.length,
          completedTasks: userCompletedTasks.length,
          avgRating: avgRating.toFixed(2),
          overdueCount: userTasks.filter((t: any) => t.dueDate && new Date(t.dueDate) < now).length
        };
      });

      // Branch performance analytics
      const branchPerformance = branches.map((branch: any) => {
        const branchUsers = users.filter((u: any) => u.branchId === branch.id);
        const branchTasks = tasks.filter((t: any) => branchUsers.some((u: any) => u.id === t.assigneeId));
        const completedTasks = branchTasks.filter((t: any) => t.status === 'Completed');
        const completionRate = branchTasks.length > 0 ? (completedTasks.length / branchTasks.length) * 100 : 0;
        
        return {
          branchId: branch.id,
          branchName: branch.name,
          userCount: branchUsers.length,
          totalTasks: branchTasks.length,
          completedTasks: completedTasks.length,
          completionRate: completionRate.toFixed(1)
        };
      });

      // CRM analytics
      const activeLeads = clients.filter((c: any) => c.status === 'lead' || c.status === 'prospect');
      const hotLeads = activeLeads.filter((c: any) => c.leadTemperature === 'hot');
      const staleLeads = activeLeads.filter((c: any) => {
        if (!c.lastReachedOut) return true;
        const daysSinceContact = (now.getTime() - new Date(c.lastReachedOut).getTime()) / (1000 * 60 * 60 * 24);
        return daysSinceContact > (c.leadTemperature === 'hot' ? 3 : 7);
      });

      // Department efficiency
      const departmentMetrics = departments.map((dept: any) => {
        const deptUsers = users.filter((u: any) => u.departmentId === dept.id);
        const deptTasks = tasks.filter((t: any) => deptUsers.some((u: any) => u.id === t.assigneeId));
        const deptCompleted = deptTasks.filter((t: any) => t.status === 'Completed');
        const efficiency = deptTasks.length > 0 ? (deptCompleted.length / deptTasks.length) * 100 : 0;
        
        return {
          departmentId: dept.id,
          departmentName: dept.name,
          userCount: deptUsers.length,
          totalTasks: deptTasks.length,
          completedTasks: deptCompleted.length,
          efficiency: efficiency.toFixed(1)
        };
      });

      // Build comprehensive context for AI
      const todayDate = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
      
      const dataContext = `
=== ORGANIZATIONAL DATA SNAPSHOT ===
TODAY'S DATE: ${todayDate}

OVERVIEW:
- Total Users: ${users.length}
- Total Branches: ${branches.length}
- Total Departments: ${departments.length}
- Active Tasks: ${activeTasks.length}
- Overdue Tasks: ${overdueTasks.length}
- Active CRM Leads: ${activeLeads.length}
- Current User Role: ${currentUser.role}

TASK HEALTH:
- High Priority Tasks: ${highPriorityTasks.length}
- Stalled High Priority (3+ days pending): ${stalledHighPriority.length}
- Average completion rate: ${tasks.length > 0 ? ((tasks.filter((t: any) => t.status === 'Completed').length / tasks.length) * 100).toFixed(1) : 0}%

WORKLOAD DISTRIBUTION (Top 5 Overloaded):
${userWorkloads.sort((a: any, b: any) => b.activeTasks - a.activeTasks).slice(0, 5).map((u: any) => 
  `- ${u.userName} (${u.userRole}): ${u.activeTasks} active tasks, ${u.overdueCount} overdue, avg rating ${u.avgRating}`
).join('\n')}

BRANCH PERFORMANCE:
${branchPerformance.map((b: any) => 
  `- ${b.branchName}: ${b.completionRate}% completion rate, ${b.completedTasks}/${b.totalTasks} tasks`
).join('\n')}

CRM PIPELINE:
- Total Active Leads: ${activeLeads.length}
- Hot Leads: ${hotLeads.length}
- Stale Leads (no contact in 3-7 days): ${staleLeads.length}
- Conversion Risk: ${staleLeads.length > 0 ? 'HIGH' : 'LOW'}

EXTERNAL TOOL ISSUES (From Connected Apps):
${externalIssues.length > 0 ? externalIssues.map((issue: any) => 
  `- [${issue.source.toUpperCase()}] ${issue.issueType}: ${issue.title} (Severity: ${issue.severity})`
).join('\n') : '- No external tool issues detected'}

DEPARTMENT EFFICIENCY:
${departmentMetrics.map((d: any) => 
  `- ${d.departmentName}: ${d.efficiency}% efficiency, ${d.userCount} users, ${d.completedTasks}/${d.totalTasks} completed`
).join('\n')}`;

      // Role-specific prompt guidance
      let roleGuidance = '';
      let insightScope = '';
      
      if (currentUser.role === 'Employee' || currentUser.role === 'Intern') {
        roleGuidance = `You are a personal productivity coach analyzing ONLY ${currentUser.name}'s individual work performance and tasks.`;
        insightScope = `CRITICAL: Focus EXCLUSIVELY on ${currentUser.name}'s personal work:
- Analyze ONLY their tasks, workload, and performance ratings
- Provide insights on their time management, task prioritization, and work patterns
- Suggest ways THEY can improve their own productivity and work quality
- DO NOT mention other employees, branches, departments, or organization-wide issues
- Frame all insights as personal advice: "You have...", "Your workload...", "Consider improving your..."`;
      } else if (currentUser.role === 'Coordinator') {
        roleGuidance = `You are a department manager analyzing your department's performance.`;
        insightScope = `SCOPE: Focus ONLY on the department data provided:
- Analyze department-level task completion, efficiency, and workload distribution
- Identify which team members in YOUR department need support
- Suggest improvements for YOUR department's processes and collaboration
- DO NOT analyze other departments, branches, or organization-wide patterns`;
      } else if (currentUser.role === 'Branch Manager') {
        roleGuidance = `You are a branch manager analyzing your branch's performance.`;
        insightScope = `SCOPE: Focus ONLY on the branch data provided:
- Analyze branch-level performance, department efficiency within your branch
- Identify which departments/teams in YOUR branch need attention
- Suggest improvements for YOUR branch's operations
- DO NOT analyze other branches or organization-wide patterns`;
      } else {
        roleGuidance = `You are an expert organizational analyst and management consultant.`;
        insightScope = `SCOPE: Analyze organization-wide patterns across all branches and departments.`;
      }

      const systemPrompt = `${roleGuidance} Analyze the data below and provide SPECIFIC, ACTIONABLE insights.

${insightScope}

CRITICAL REQUIREMENTS:
1. NO GENERIC ADVICE - Every insight must reference specific numbers from the data
2. ${currentUser.role === 'Employee' || currentUser.role === 'Intern' ? 'PERSONAL PRODUCTIVITY FOCUS - Give personal tips for improving YOUR OWN work, NOT team management advice' : 'MANAGER-LEVEL INSIGHTS - Think like a senior manager, not an assistant'}
3. ROOT CAUSE ANALYSIS - Don't just state problems, identify why they exist
4. SPECIFIC ACTIONS - Give concrete steps ${currentUser.role === 'Employee' || currentUser.role === 'Intern' ? 'that YOU can take personally to improve' : 'with names, numbers, timeframes'}
5. PRIORITIZE BY IMPACT - Focus on issues that affect ${currentUser.role === 'Employee' || currentUser.role === 'Intern' ? 'YOUR personal performance and growth' : 'performance and productivity'}

INSIGHT CATEGORIES:
${currentUser.role === 'Employee' || currentUser.role === 'Intern' ? `- "performance_gap": When YOUR performance could be improved
- "workload_crisis": When YOU have too many tasks
- "efficiency_bottleneck": When YOUR work patterns are slowing you down
- "burnout_risk": When YOU are showing signs of overwork
- "skill_opportunity": When there's a chance to develop YOUR skills
- "time_management": When YOUR task prioritization needs attention` : `- "performance_gap": When performance falls below expected levels
- "workload_crisis": When workload is severely imbalanced or excessive
- "pipeline_risk": When CRM leads are at risk
- "efficiency_bottleneck": When processes slow down work
- "resource_misallocation": When talent is under/over-utilized
- "behavioral_pattern": When work patterns reveal issues
- "burnout_risk": When showing signs of overwork or stress
- "team_dynamics": When collaboration issues affect outcomes
- "external_tool_issue": When issues are detected from connected tools (Asana, Gmail, Calendar, Outlook)`}

TONE REQUIREMENTS:
- Direct and data-driven with specific numbers
${currentUser.role === 'Employee' || currentUser.role === 'Intern' ? `- Address the user directly using "you" and "your"
- Focus on personal improvement, NOT managing others
- Give supportive, coaching-style advice` : `- Name specific people when relevant
- Give exact timeframes: "within 48 hours" not "soon"
- Quantify impact when possible`}
- Be directive and actionable

DEADLINE REQUIREMENTS:
- TODAY'S DATE IS: ${todayDate}
- ALL action deadlines MUST be in the FUTURE (after ${todayDate})
- Use realistic timeframes: 24-48 hours for urgent, 3-7 days for high priority, 1-2 weeks for medium
- Never suggest past dates or dates before today`;

      const userPrompt = `${dataContext}

Generate 3-6 SPECIFIC insights covering the most critical issues in the data. Each insight must:
1. Reference SPECIFIC data points from above (numbers, names, percentages)
2. Identify the ROOT CAUSE of the issue
3. Provide CONCRETE actions with FUTURE deadlines (remember: today is ${todayDate})
4. Estimate impact when possible

Return as JSON:
{
  "insights": [
    {
      "id": "unique-id",
      "type": "performance_gap" | "workload_crisis" | "pipeline_risk" | "efficiency_bottleneck" | "resource_misallocation" | "behavioral_pattern" | "burnout_risk" | "team_dynamics",
      "severity": "critical" | "high" | "medium",
      "title": "Specific, data-driven title with numbers",
      "description": "Root cause analysis with specific data points",
      "affectedEntities": ["Entity names from data"],
      "specificActions": ["Action 1: Move tasks from X to Y by DATE", "Action 2: Schedule 1-on-1 with NAME"],
      "estimatedImpact": "Quantified benefit (e.g., 'Increase completion rate by 15%')",
      "timeframe": "Specific deadline (e.g., 'Complete by Nov 25')",
      "priority": "critical" | "high" | "medium"
    }
  ]
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 2000,
        response_format: { type: "json_object" }
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      return result.insights || [];
      
    } catch (error) {
      console.error('Generate smart suggestions error:', error);
      // Return fallback suggestion
      return [{
        id: `fallback-${Date.now()}`,
        type: 'efficiency_bottleneck',
        severity: 'medium',
        title: 'Unable to generate AI insights',
        description: 'Could not analyze organizational data at this time. Please try again.',
        affectedEntities: [],
        specificActions: ['Retry analysis'],
        estimatedImpact: 'N/A',
        timeframe: 'Immediate',
        priority: 'medium'
      }];
    }
  }
}

export const aiService = new AIService();