import { db } from './db';
import { 
  ariaEmployeeEngagements,
  ariaEngagementMessages,
  ariaStabilityScans,
  ariaUnifiedIssues,
  ariaWorkloadInterventions,
  clients,
  taskCollaborators,
  tasks,
  users,
  userProfiles,
  type InsertAriaEmployeeEngagement,
  type InsertAriaEngagementMessage,
  type InsertTaskCollaborator
} from '@shared/schema';
import { eq, and, not, lt, gt, or, sql, desc, isNull, inArray, ilike } from 'drizzle-orm';
import { notificationEvents } from './notificationEvents';
import OpenAI from 'openai';

// Lazy initialization - only create client when needed and key exists
let openaiClient: OpenAI | null = null;
function getOpenAIClient(): OpenAI | null {
  if (!process.env.OPENAI_API_KEY) {
    return null;
  }
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openaiClient;
}

interface IntentClassification {
  intent: 'ACCEPT_HELP' | 'DECLINE_HELP' | 'REQUEST_REST' | 'ESCALATE_MANAGER' | 'UNCLEAR';
  confidence: number;
  action?: string;
}

interface EmployeeWorkloadProfile {
  userId: string;
  userName: string;
  email: string;
  role: string;
  department: string;
  skills: string[];
  taskCount: number;
  avgTaskPriority: number;
  availabilityScore: number;
  workloadScore: number;
  matchScore?: number;
  matchReasons?: { factor: string; weight: number }[];
}

interface StabilityScanResult {
  category: string;
  issueType: string;
  count: number;
  severity: string;
  autoResolvable: boolean;
  details: any[];
}

export class AriaAutonomyService {
  
  async startConversation(
    organizationId: string,
    employeeId: string,
    engagementType: string,
    subject: string,
    initialMessage: string,
    issueId?: string,
    actionOptions?: { label: string; value: string }[],
    skipNotification?: boolean
  ) {
    const [conversation] = await db
      .insert(ariaEmployeeEngagements)
      .values({
        organizationId,
        employeeId,
        engagementType,
        subject,
        issueId,
        status: 'active'
      })
      .returning();
    
    await db
      .insert(ariaEngagementMessages)
      .values({
        engagementId: conversation.id,
        senderType: 'aria',
        content: initialMessage,
        messageType: actionOptions ? 'action_prompt' : 'text',
        actionOptions: actionOptions || null
      });
    
    // Only send notification if not silenced (for auto-executed suggestions, we skip notifications)
    if (!skipNotification) {
      notificationEvents.emit('genericNotification', {
        userId: employeeId,
        title: 'ARIA wants to chat',
        message: subject,
        type: 'aria_conversation'
      });
    }
    
    return conversation;
  }
  
  // Get the most recent active (non-resolved) conversation for an employee
  // Only returns conversations that are recent (within last 30 minutes) to avoid stale context
  async getActiveConversation(employeeId: string) {
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
    
    const [conversation] = await db
      .select()
      .from(ariaEmployeeEngagements)
      .where(
        and(
          eq(ariaEmployeeEngagements.employeeId, employeeId),
          not(eq(ariaEmployeeEngagements.status, 'resolved')),
          gt(ariaEmployeeEngagements.createdAt, thirtyMinutesAgo)
        )
      )
      .orderBy(desc(ariaEmployeeEngagements.createdAt))
      .limit(1);
    
    return conversation || null;
  }
  
  async addMessage(
    engagementId: string,
    senderType: 'aria' | 'employee',
    content: string,
    senderId?: string,
    messageType: string = 'text',
    actionOptions?: { label: string; value: string }[],
    selectedAction?: string,
    metadata?: any
  ) {
    const [message] = await db
      .insert(ariaEngagementMessages)
      .values({
        engagementId,
        senderType,
        senderId,
        content,
        messageType,
        actionOptions: actionOptions || null,
        selectedAction,
        metadata
      })
      .returning();
    
    await db
      .update(ariaEmployeeEngagements)
      .set({ updatedAt: new Date() })
      .where(eq(ariaEmployeeEngagements.id, engagementId));
    
    return message;
  }
  
  async handleEmployeeResponse(
    engagementId: string,
    employeeId: string,
    response: string,
    selectedAction?: string
  ) {
    await this.addMessage(
      engagementId,
      'employee',
      response,
      employeeId,
      selectedAction ? 'action_response' : 'text',
      undefined,
      selectedAction
    );
    
    const [conversation] = await db
      .select()
      .from(ariaEmployeeEngagements)
      .where(eq(ariaEmployeeEngagements.id, engagementId))
      .limit(1);
    
    if (!conversation) return null;
    
    if (selectedAction) {
      return this.processEmployeeAction(conversation, selectedAction, employeeId);
    }
    
    // Use OpenAI to understand natural language intent
    const classification = await this.classifyEmployeeIntent(response, conversation.engagementType);
    
    if (classification.action) {
      console.log(`[ARIA] OpenAI classified intent as '${classification.intent}' -> action '${classification.action}' (confidence: ${classification.confidence})`);
      return this.processEmployeeAction(conversation, classification.action, employeeId);
    }
    
    // If intent unclear, respond conversationally
    return this.handleConversationalResponse(conversation, response, employeeId);
  }
  
  // Use OpenAI to classify employee intent from natural language
  private async classifyEmployeeIntent(response: string, engagementType: string): Promise<IntentClassification> {
    const contextMap: Record<string, string> = {
      'workload_check': 'ARIA is offering to help redistribute their heavy workload by finding teammates',
      'burnout_check': 'ARIA detected burnout risk and is offering help (rest time OR work redistribution)',
      'performance_check': 'ARIA noticed performance issues and is offering to help prioritize tasks',
      'work_assignment': 'ARIA is asking if they can accept a task assignment from a colleague',
      'task_help': 'ARIA is offering to find help with their tasks',
      'skill_development': 'ARIA is offering to help with skill development and learning resources (NOT workload redistribution)'
    };
    
    const context = contextMap[engagementType] || 'ARIA is offering assistance';
    
    // Get OpenAI client (lazy init, returns null if no API key)
    const openai = getOpenAIClient();
    if (!openai) {
      console.log('[ARIA] No OpenAI API key, using fallback classification');
      return this.fallbackIntentClassification(response, engagementType);
    }
    
    try {
      const result = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `You are an intent classifier for a workplace assistant named ARIA. Classify the employee's response into ONE of these intents:

ACCEPT_HELP - They want ARIA's help (yes, please, sounds good, help me, I'm struggling, I need this, that would be great, etc.)
DECLINE_HELP - They don't want help (no, I'm fine, I can handle it, don't need help, I've got this, etc.)
REQUEST_REST - They specifically want time off or rest (I'm exhausted, need a break, sick leave, time off, etc.)
ESCALATE_MANAGER - They want to talk to their manager (talk to my boss, escalate this, speak to supervisor, etc.)
UNCLEAR - The response doesn't clearly indicate any of the above

Be generous with interpretation - most people don't speak formally. Phrases like "yeah that'd be nice", "please", "sure why not", "I'm dying here", "drowning in work" all mean ACCEPT_HELP.

Context: ${context}

Respond with ONLY a JSON object: {"intent": "INTENT_NAME", "confidence": 0.0-1.0}`
          },
          {
            role: 'user',
            content: `Employee response: "${response}"`
          }
        ],
        temperature: 0.1,
        max_tokens: 50
      });
      
      const content = result.choices[0]?.message?.content?.trim() || '{}';
      const parsed = JSON.parse(content.replace(/```json\n?|\n?```/g, ''));
      
      const intent = parsed.intent as IntentClassification['intent'] || 'UNCLEAR';
      const confidence = parsed.confidence || 0.5;
      
      // Map intent to action based on engagement type
      let action: string | undefined;
      
      if (intent === 'ACCEPT_HELP' && confidence >= 0.6) {
        if (engagementType === 'work_assignment') {
          action = 'accept_work_assignment';
        } else if (engagementType === 'skill_development') {
          // Skill development should route to training, NOT task redistribution
          action = 'request_training';
        } else {
          action = 'accept_help';
        }
      } else if (intent === 'DECLINE_HELP' && confidence >= 0.6) {
        if (engagementType === 'work_assignment') {
          action = 'occupied_work_assignment';
        } else {
          action = 'i_can_handle';
        }
      } else if (intent === 'REQUEST_REST' && confidence >= 0.6) {
        action = 'request_sick_leave';
      } else if (intent === 'ESCALATE_MANAGER' && confidence >= 0.6) {
        action = 'escalate_to_manager';
      }
      
      return { intent, confidence, action };
      
    } catch (error) {
      console.error('[ARIA] OpenAI intent classification failed, using fallback:', error);
      return this.fallbackIntentClassification(response, engagementType);
    }
  }
  
  // Simple fallback if OpenAI fails
  private fallbackIntentClassification(response: string, engagementType: string): IntentClassification {
    const normalized = response.toLowerCase().trim();
    
    // Very simple keyword matching as fallback
    if (/^(yes|yeah|yep|sure|ok|okay|please|help)$/i.test(normalized)) {
      let action = 'accept_help';
      if (engagementType === 'work_assignment') {
        action = 'accept_work_assignment';
      } else if (engagementType === 'skill_development') {
        action = 'request_training';
      }
      return { 
        intent: 'ACCEPT_HELP', 
        confidence: 0.8, 
        action
      };
    }
    
    if (/^(no|nope|nah|i'm fine|i'm good)$/i.test(normalized)) {
      return { 
        intent: 'DECLINE_HELP', 
        confidence: 0.8, 
        action: engagementType === 'work_assignment' ? 'occupied_work_assignment' : 'i_can_handle' 
      };
    }
    
    return { intent: 'UNCLEAR', confidence: 0.3 };
  }
  
  // Handle conversational responses that need ARIA to reply
  private async handleConversationalResponse(
    conversation: any,
    response: string,
    employeeId: string
  ) {
    // Get context from previous messages
    const messages = await this.getConversationMessages(conversation.id);
    const lastAriaMessage = messages.reverse().find((m: any) => m.senderType === 'aria');
    
    // Generate a contextual response based on engagement type
    let ariaResponse = '';
    let actionOptions: { label: string; value: string }[] = [];
    
    switch (conversation.engagementType) {
      case 'workload_check':
      case 'performance_check':
        ariaResponse = `I hear you! So just to be clear - would you like me to find some teammates who can help with your tasks? Just say "yes" and I'll start searching right away! 🔍`;
        actionOptions = [
          { label: 'Yes, find help!', value: 'accept_help' },
          { label: 'Let me pick tasks first', value: 'select_tasks' },
          { label: 'No, I\'ve got this', value: 'i_can_handle' }
        ];
        break;
      
      case 'burnout_check':
        ariaResponse = `I understand. Your wellbeing is important! Would you like me to help redistribute some work, or would you prefer to take some time to rest?`;
        actionOptions = [
          { label: 'Help redistribute work', value: 'accept_help' },
          { label: 'I need some rest', value: 'request_sick_leave' },
          { label: 'Talk to manager', value: 'escalate_to_manager' },
          { label: 'I\'m doing okay', value: 'i_can_handle' }
        ];
        break;
      
      case 'work_assignment':
        ariaResponse = `Just to confirm - are you able to take on this task assignment?`;
        actionOptions = [
          { label: 'Accept', value: 'accept_work_assignment' },
          { label: 'I am occupied', value: 'occupied_work_assignment' }
        ];
        break;
      
      default:
        ariaResponse = `Thanks for your response! How would you like me to proceed?`;
        actionOptions = [
          { label: 'Get me some help', value: 'accept_help' },
          { label: 'I\'ll handle it', value: 'i_can_handle' }
        ];
    }
    
    await this.addMessage(
      conversation.id,
      'aria',
      ariaResponse,
      undefined,
      'action_prompt',
      actionOptions
    );
    
    return { conversation, nextStep: 'awaiting_response', ariaMessage: ariaResponse };
  }
  
  async processEmployeeAction(conversation: any, action: string, employeeId: string) {
    switch (action) {
      case 'accept_help':
        // Context-aware help - check what kind of help is actually needed
        return this.handleContextAwareHelp(conversation, employeeId);
      
      case 'decline_help':
        await this.resolveConversation(conversation.id, 'help_declined');
        await this.addMessage(
          conversation.id,
          'aria',
          "No problem! I'll keep an eye on things. If you change your mind, just let me know. You've got this! 💪"
        );
        return { conversation, nextStep: 'resolved' };
      
      case 'i_can_handle':
        await this.resolveConversation(conversation.id, 'resolved_by_employee');
        await this.addMessage(
          conversation.id,
          'aria',
          "Great to hear you've got it under control! I'll check back later to make sure everything's going smoothly."
        );
        return { conversation, nextStep: 'resolved' };
      
      case 'redistribute_tasks':
        return this.initiateWorkloadRedistribution(conversation, employeeId);
      
      case 'send_invitations':
        // Check if this is a leads redistribution or task redistribution
        const messages = await this.getConversationMessages(conversation.id);
        const lastAriaMsg = messages.reverse().find((m: any) => m.senderType === 'aria' && m.metadata);
        if (lastAriaMsg?.metadata?.isLeadsRedistribution) {
          return this.executeLeadsRedistribution(conversation, employeeId);
        }
        return this.executeTaskRedistribution(conversation, employeeId);
      
      case 'select_tasks':
        return this.promptTaskSelection(conversation, employeeId);
      
      case 'escalate_to_manager':
        return this.escalateToManager(conversation, employeeId);
      
      case 'request_sick_leave':
        return this.confirmSickLeaveRequest(conversation, employeeId);
      
      case 'confirm_sick_leave':
        return this.submitSickLeaveTicket(conversation, employeeId);
      
      case 'request_leads_help':
        return this.initiateLeadsRedistribution(conversation, employeeId);
      
      case 'accept_work_assignment':
        return this.acceptWorkAssignment(conversation, employeeId);
      
      case 'occupied_work_assignment':
        return this.declineWorkAssignment(conversation, employeeId, 'occupied');
      
      case 'request_training':
        return this.handleTrainingRequest(conversation, employeeId);
      
      case 'request_tech_support':
        return this.handleTechSupportRequest(conversation, employeeId);
      
      case 'find_mentor':
        return this.handleFindMentorRequest(conversation, employeeId);
      
      case 'provide_resources':
        return this.handleProvideResourcesRequest(conversation, employeeId);
      
      case 'schedule_meeting':
        return this.handleScheduleMeetingRequest(conversation, employeeId);
      
      default:
        return { conversation, nextStep: 'continue' };
    }
  }
  
  // Handle tech support ticket request
  async handleTechSupportRequest(conversation: any, employeeId: string) {
    await this.addMessage(
      conversation.id,
      'aria',
      "I've noted your technical issue. 🔧 I'll create a support ticket for the technical team to address this as soon as possible. In the meantime, I recommend reaching out to your manager if this is blocking your work.\n\nIs there anything else I can help with?"
    );
    await this.resolveConversation(conversation.id, 'tech_support_requested');
    return { conversation, nextStep: 'resolved' };
  }
  
  // Handle find mentor/expert request
  async handleFindMentorRequest(conversation: any, employeeId: string) {
    await this.addMessage(
      conversation.id,
      'aria',
      "I'll look for team members with relevant expertise who can help guide you! 👥 Let me check who's available and I'll connect you with someone who can assist.\n\nI'll follow up shortly once I've found a suitable mentor or expert."
    );
    await this.resolveConversation(conversation.id, 'mentor_search_initiated');
    return { conversation, nextStep: 'resolved' };
  }
  
  // Handle provide learning resources request
  async handleProvideResourcesRequest(conversation: any, employeeId: string) {
    await this.addMessage(
      conversation.id,
      'aria',
      "I'd be happy to help you find learning resources! 📚 Based on your role, I recommend checking with your manager about available training materials, online courses, or documentation. They can also provide guidance on which skills would be most valuable for your development.\n\nWould you like me to schedule a meeting with your manager to discuss your learning goals?"
    );
    return { conversation, nextStep: 'awaiting_response' };
  }
  
  // Handle schedule meeting request
  async handleScheduleMeetingRequest(conversation: any, employeeId: string) {
    await this.addMessage(
      conversation.id,
      'aria',
      "I'll help you set up a meeting! 📅 Let me coordinate with the relevant team members and find a suitable time. I'll send you a notification once the meeting is scheduled.\n\nIn the meantime, feel free to reach out if you need anything else!"
    );
    await this.resolveConversation(conversation.id, 'meeting_scheduling_initiated');
    return { conversation, nextStep: 'resolved' };
  }
  
  // Context-aware help handler - determines what kind of help is needed based on conversation context
  async handleContextAwareHelp(conversation: any, employeeId: string) {
    const subject = (conversation.subject || '').toLowerCase();
    const engagementType = conversation.engagementType || '';
    
    // Get previous messages to understand context
    const messages = await this.getConversationMessages(conversation.id);
    const conversationText = messages.map((m: any) => m.content).join(' ').toLowerCase();
    
    // FIRST: Check engagement type - this is the most reliable context indicator
    if (engagementType === 'skill_development') {
      return this.handleTrainingRequest(conversation, employeeId);
    }
    
    // Check for training/skill enhancement requests from conversation content
    if (conversationText.includes('training') || 
        conversationText.includes('skill') || 
        conversationText.includes('learn') ||
        conversationText.includes('course') ||
        conversationText.includes('certification') ||
        subject.includes('training') ||
        subject.includes('skill') ||
        subject.includes('develop')) {
      return this.handleTrainingRequest(conversation, employeeId);
    }
    
    // Check for technical/tool issues
    if (conversationText.includes('technical') || 
        conversationText.includes('tool') ||
        conversationText.includes('software') ||
        conversationText.includes('bug') ||
        conversationText.includes('broken') ||
        subject.includes('technical')) {
      return this.handleTechnicalIssueRequest(conversation, employeeId);
    }
    
    // Check for communication/collaboration issues
    if (conversationText.includes('communication') ||
        conversationText.includes('team') ||
        conversationText.includes('meeting') ||
        subject.includes('communication')) {
      return this.handleCommunicationRequest(conversation, employeeId);
    }
    
    // Default: workload redistribution - only for workload-related engagements
    if (engagementType === 'workload_check' || 
        engagementType === 'task_help' ||
        engagementType === 'burnout_check' ||
        subject.includes('workload') ||
        subject.includes('task') ||
        conversationText.includes('overwhelmed') ||
        conversationText.includes('too much work') ||
        conversationText.includes('busy')) {
      return this.executeImmediateRedistribution(conversation, employeeId);
    }
    
    // If unclear, ask for clarification instead of assuming redistribution
    await this.addMessage(
      conversation.id,
      'aria',
      "I'd love to help! Could you tell me more about what you need? Are you looking for:\n\n• Help with your workload (finding teammates to assist)\n• Training or skill development resources\n• Technical support for tools/systems\n• Something else?",
      undefined,
      'action_prompt',
      [
        { label: 'Help with workload', value: 'redistribute_tasks' },
        { label: 'Training/skill resources', value: 'request_training' },
        { label: 'Technical support', value: 'request_tech_support' },
        { label: 'Talk to manager', value: 'escalate_to_manager' }
      ]
    );
    
    return { conversation, nextStep: 'awaiting_clarification' };
  }
  
  // Handle training/skill enhancement requests - provides rich learning recommendations
  async handleTrainingRequest(conversation: any, employeeId: string) {
    const [employee] = await db
      .select()
      .from(users)
      .leftJoin(userProfiles, eq(users.id, userProfiles.userId))
      .where(eq(users.id, employeeId))
      .limit(1);
    
    const firstName = employee?.users?.name?.split(' ')[0] || 'there';
    const userRole = employee?.users?.role || 'Employee';
    const userDepartment = employee?.users?.department || '';
    const userSkills = (employee?.userProfiles?.skills as string[]) || [];
    
    // Extract skill context from conversation
    const messages = await this.getConversationMessages(conversation.id);
    const conversationContext = messages.map((m: any) => m.content).join(' ');
    const subject = conversation.subject || '';
    
    // Use AI to understand what skill the user wants to develop
    const skillContext = await this.analyzeSkillContext(
      conversationContext,
      subject,
      userRole,
      userDepartment,
      userSkills
    );
    
    // Get personalized learning recommendations using Tavily
    const recommendations = await this.getPersonalizedLearningResources(
      skillContext,
      employee?.users?.organizationId || '',
      employeeId
    );
    
    // Format rich message with thumbnails
    const richMessage = this.formatLearningRecommendations(firstName, skillContext, recommendations);
    
    await this.addMessage(
      conversation.id,
      'aria',
      richMessage,
      undefined, // senderId
      'rich_content', // messageType
      undefined, // actionOptions
      undefined, // selectedAction
      { // metadata
        recommendations,
        skillContext,
        hasRichContent: true
      }
    );
    
    await this.resolveConversation(conversation.id, 'learning_resources_provided');
    
    return { conversation, nextStep: 'resolved', recommendations };
  }
  
  // Analyze skill context using AI
  async analyzeSkillContext(
    conversationContent: string,
    subject: string,
    userRole: string,
    department: string,
    currentSkills: string[]
  ): Promise<{ skill: string; topic: string; level: string; searchTerms: string[] }> {
    const openai = getOpenAIClient();
    
    if (!openai) {
      return {
        skill: 'professional development',
        topic: 'career growth',
        level: 'intermediate',
        searchTerms: ['professional development', 'career skills', 'workplace learning']
      };
    }
    
    const prompt = `Analyze this context to understand what skill the employee wants to develop:

Conversation: "${conversationContent}"
Subject: "${subject}"
Employee Role: ${userRole}
Department: ${department}
Current Skills: ${currentSkills.join(', ') || 'Not specified'}

Identify:
1. The specific skill or topic they want to learn
2. Their likely skill level (beginner, intermediate, advanced)
3. Best search terms for finding learning resources

Return JSON:
{
  "skill": "the main skill they want to develop",
  "topic": "specific topic within that skill",
  "level": "beginner|intermediate|advanced",
  "searchTerms": ["term1", "term2", "term3"]
}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.3
      });
      
      const parsed = JSON.parse(response.choices[0].message.content || '{}');
      
      // Validate and ensure required fields exist
      return {
        skill: parsed.skill || 'professional development',
        topic: parsed.topic || 'career growth',
        level: parsed.level || 'intermediate',
        searchTerms: Array.isArray(parsed.searchTerms) && parsed.searchTerms.length > 0 
          ? parsed.searchTerms 
          : [parsed.skill || 'professional development']
      };
    } catch (error) {
      console.error('[ARIA] Skill context analysis failed:', error);
      return {
        skill: 'professional development',
        topic: 'career growth',
        level: 'intermediate',
        searchTerms: ['professional development', 'career skills']
      };
    }
  }
  
  // Get personalized learning resources using Tavily
  async getPersonalizedLearningResources(
    skillContext: { skill: string; topic: string; level: string; searchTerms: string[] },
    organizationId: string,
    excludeUserId: string
  ): Promise<{
    youtube: { title: string; url: string; thumbnail: string; channel: string } | null;
    book: { title: string; url: string; thumbnail: string; author: string } | null;
    article: { title: string; url: string; thumbnail: string; source: string } | null;
    mentor: { name: string; skills: string[]; userId: string } | null;
  }> {
    const searchTerm = skillContext.searchTerms[0] || skillContext.skill;
    
    const [youtube, book, article, mentor] = await Promise.all([
      this.searchYouTubeVideo(searchTerm, skillContext.level),
      this.searchBook(searchTerm),
      this.searchArticle(searchTerm),
      this.findMentorForSkill(organizationId, excludeUserId, skillContext.skill)
    ]);
    
    return { youtube, book, article, mentor };
  }
  
  // Search for YouTube video using Tavily
  async searchYouTubeVideo(topic: string, level: string): Promise<{ title: string; url: string; thumbnail: string; channel: string } | null> {
    if (!process.env.TAVILY_API_KEY) return null;
    
    try {
      const response = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query: `site:youtube.com ${topic} ${level} tutorial`,
          search_depth: 'basic',
          max_results: 3,
          include_images: true
        })
      });
      
      const data = await response.json();
      
      if (data.results && data.results.length > 0) {
        const result = data.results[0];
        const videoId = this.extractYouTubeVideoId(result.url);
        return {
          title: result.title || `${topic} Tutorial`,
          url: result.url,
          thumbnail: videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : (result.image || ''),
          channel: this.extractYouTubeChannel(result.title) || 'YouTube'
        };
      }
    } catch (error) {
      console.error('[ARIA] YouTube search failed:', error);
    }
    return null;
  }
  
  // Search for book using Tavily
  async searchBook(topic: string): Promise<{ title: string; url: string; thumbnail: string; author: string } | null> {
    if (!process.env.TAVILY_API_KEY) return null;
    
    try {
      const response = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query: `best ${topic} book recommendation amazon`,
          search_depth: 'basic',
          max_results: 3,
          include_images: true
        })
      });
      
      const data = await response.json();
      
      if (data.results && data.results.length > 0) {
        const result = data.results.find((r: any) => 
          r.url.includes('amazon') || r.url.includes('goodreads') || r.title.toLowerCase().includes('book')
        ) || data.results[0];
        
        return {
          title: result.title || `${topic} Book`,
          url: result.url,
          thumbnail: result.image || 'https://via.placeholder.com/120x180?text=Book',
          author: this.extractBookAuthor(result.title, result.content) || 'Various Authors'
        };
      }
    } catch (error) {
      console.error('[ARIA] Book search failed:', error);
    }
    return null;
  }
  
  // Search for article using Tavily
  async searchArticle(topic: string): Promise<{ title: string; url: string; thumbnail: string; source: string } | null> {
    if (!process.env.TAVILY_API_KEY) return null;
    
    try {
      const response = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query: `${topic} guide article tutorial 2024`,
          search_depth: 'basic',
          max_results: 5,
          include_images: true
        })
      });
      
      const data = await response.json();
      
      if (data.results && data.results.length > 0) {
        // Skip YouTube results, find actual articles
        const result = data.results.find((r: any) => 
          !r.url.includes('youtube.com') && !r.url.includes('amazon.com')
        ) || data.results[0];
        
        return {
          title: result.title || `${topic} Guide`,
          url: result.url,
          thumbnail: result.image || 'https://via.placeholder.com/300x200?text=Article',
          source: new URL(result.url).hostname.replace('www.', '')
        };
      }
    } catch (error) {
      console.error('[ARIA] Article search failed:', error);
    }
    return null;
  }
  
  // Find team mentor with relevant skills
  async findMentorForSkill(
    organizationId: string,
    excludeUserId: string,
    skill: string
  ): Promise<{ name: string; skills: string[]; userId: string } | null> {
    try {
      const potentialMentors = await db
        .select({
          user: users,
          profile: userProfiles
        })
        .from(users)
        .leftJoin(userProfiles, eq(users.id, userProfiles.userId))
        .where(
          and(
            eq(users.organizationId, organizationId),
            not(eq(users.id, excludeUserId)),
            inArray(users.role, ['Employee', 'Coordinator', 'Branch Manager'])
          )
        );
      
      const skillLower = skill.toLowerCase();
      
      for (const { user, profile } of potentialMentors) {
        const userSkills = (profile?.skills as string[]) || [];
        const hasMatchingSkill = userSkills.some(s => 
          s.toLowerCase().includes(skillLower) || skillLower.includes(s.toLowerCase())
        );
        
        if (hasMatchingSkill) {
          return {
            name: user.name || user.email,
            skills: userSkills.slice(0, 5),
            userId: user.id
          };
        }
      }
      
      // If no skill match, return a senior team member
      const senior = potentialMentors.find(({ user }) => 
        user.role === 'Coordinator' || user.role === 'Branch Manager'
      );
      
      if (senior) {
        const seniorSkills = (senior.profile?.skills as string[]) || [];
        return {
          name: senior.user.name || senior.user.email,
          skills: seniorSkills.slice(0, 5),
          userId: senior.user.id
        };
      }
    } catch (error) {
      console.error('[ARIA] Mentor search failed:', error);
    }
    return null;
  }
  
  // Format learning recommendations as rich message
  formatLearningRecommendations(
    firstName: string,
    skillContext: { skill: string; topic: string },
    recommendations: {
      youtube: { title: string; url: string; thumbnail: string; channel: string } | null;
      book: { title: string; url: string; thumbnail: string; author: string } | null;
      article: { title: string; url: string; thumbnail: string; source: string } | null;
      mentor: { name: string; skills: string[]; userId: string } | null;
    }
  ): string {
    let message = `Great news, ${firstName}! 🎓 I found some excellent resources to help you develop your **${skillContext.skill}** skills:\n\n`;
    
    // YouTube Video
    if (recommendations.youtube) {
      message += `📺 **VIDEO**\n`;
      message += `[![${recommendations.youtube.title}](${recommendations.youtube.thumbnail})](${recommendations.youtube.url})\n`;
      message += `[${recommendations.youtube.title}](${recommendations.youtube.url})\n`;
      message += `_Channel: ${recommendations.youtube.channel}_\n\n`;
    }
    
    // Book
    if (recommendations.book) {
      message += `📚 **BOOK**\n`;
      message += `[![${recommendations.book.title}](${recommendations.book.thumbnail})](${recommendations.book.url})\n`;
      message += `[${recommendations.book.title}](${recommendations.book.url})\n`;
      message += `_By: ${recommendations.book.author}_\n\n`;
    }
    
    // Article
    if (recommendations.article) {
      message += `📰 **ARTICLE**\n`;
      message += `[![${recommendations.article.title}](${recommendations.article.thumbnail})](${recommendations.article.url})\n`;
      message += `[${recommendations.article.title}](${recommendations.article.url})\n`;
      message += `_Source: ${recommendations.article.source}_\n\n`;
    }
    
    // Mentor
    if (recommendations.mentor) {
      message += `👤 **MENTOR**\n`;
      message += `**${recommendations.mentor.name}** from your team has experience in this area.\n`;
      message += `_Skills: ${recommendations.mentor.skills.join(', ') || 'Various'}_\n`;
      message += `Consider reaching out to them for guidance!\n\n`;
    }
    
    if (!recommendations.youtube && !recommendations.book && !recommendations.article && !recommendations.mentor) {
      message = `Hi ${firstName}! 📚 I'd love to help you develop your skills. Could you tell me more specifically what you'd like to learn? For example:\n\n• A specific tool or software\n• A professional skill like communication or leadership\n• A technical skill for your role\n\nOnce I know more, I can find the best resources for you!`;
    } else {
      message += `Happy learning! Let me know if you need anything else. 🚀`;
    }
    
    return message;
  }
  
  // Helper: Extract YouTube video ID from URL
  extractYouTubeVideoId(url: string): string | null {
    const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
  }
  
  // Helper: Extract channel name from YouTube title
  extractYouTubeChannel(title: string): string | null {
    const match = title.match(/- (.+)$/);
    return match ? match[1].trim() : null;
  }
  
  // Helper: Extract book author from search result
  extractBookAuthor(title: string, content: string): string | null {
    const byMatch = title.match(/by ([^|,\-]+)/i) || content?.match(/by ([^|,\-]+)/i);
    return byMatch ? byMatch[1].trim() : null;
  }
  
  // Handle technical issue requests
  async handleTechnicalIssueRequest(conversation: any, employeeId: string) {
    await this.addMessage(
      conversation.id,
      'aria',
      "I understand you're having technical issues. Let me help you get this resolved! 🔧\n\nI'll create a support ticket for the technical team. In the meantime, would you like me to:\n• Notify your manager about the blocker\n• Check if any teammates have solutions\n• Submit a support ticket right away?",
      undefined,
      'action_prompt',
      [
        { label: 'Submit support ticket', value: 'request_tech_support' },
        { label: 'Notify manager', value: 'escalate_to_manager' },
        { label: 'Ask teammates', value: 'find_mentor' }
      ]
    );
    
    return { conversation, nextStep: 'tech_support_options' };
  }
  
  // Handle communication/collaboration requests
  async handleCommunicationRequest(conversation: any, employeeId: string) {
    await this.addMessage(
      conversation.id,
      'aria',
      "I can help improve communication and collaboration! 🤝\n\nWould you like me to:\n• Schedule a team sync meeting\n• Connect you with specific team members\n• Escalate a communication concern to your manager?",
      undefined,
      'action_prompt',
      [
        { label: 'Schedule team sync', value: 'schedule_meeting' },
        { label: 'Connect with teammate', value: 'find_mentor' },
        { label: 'Talk to manager', value: 'escalate_to_manager' }
      ]
    );
    
    return { conversation, nextStep: 'communication_options' };
  }
  
  // Direct execution without conversation tracking - simplest path (ONLY PENDING tasks, broadcast to all)
  async executeImmediateRedistributionDirect(organizationId: string, employeeId: string) {
    console.log('[ARIA Redistribution] Starting for employee:', employeeId);
    
    let employee;
    try {
      const [emp] = await db
        .select()
        .from(users)
        .where(eq(users.id, employeeId))
        .limit(1);
      employee = emp;
      console.log('[ARIA Redistribution] Found employee:', employee?.name);
    } catch (err) {
      console.error('[ARIA Redistribution] Error fetching employee:', err);
      throw err;
    }
    
    if (!employee) {
      return { success: false, tasksRedistributed: 0, assignments: [], escalated: false };
    }
    
    // ONLY get PENDING tasks - not in-progress or other statuses
    // Use case-insensitive comparison (database might have 'Pending', 'pending', 'PENDING')
    let pendingTasks;
    try {
      pendingTasks = await db
        .select()
        .from(tasks)
        .where(
          and(
            eq(tasks.assigneeId, employeeId),
            sql`LOWER(${tasks.status}) = 'pending'`
          )
        );
      console.log('[ARIA Redistribution] Found pending tasks:', pendingTasks.length);
    } catch (err) {
      console.error('[ARIA Redistribution] Error fetching pending tasks:', err);
      throw err;
    }
    
    if (pendingTasks.length === 0) {
      return { success: true, tasksRedistributed: 0, assignments: [], escalated: false, message: 'No pending tasks to redistribute' };
    }
    
    // Find suitable collaborators
    let collaborators;
    try {
      collaborators = await this.findSuitableCollaborators(organizationId, employeeId, pendingTasks);
      console.log('[ARIA Redistribution] Found collaborators:', collaborators.length);
    } catch (err) {
      console.error('[ARIA Redistribution] Error finding collaborators:', err);
      throw err;
    }
    
    if (collaborators.length === 0) {
      // Escalate to manager
      const managers = await db
        .select()
        .from(users)
        .where(
          and(
            eq(users.organizationId, organizationId),
            inArray(users.role, ['Admin', 'Manager', 'Branch Manager', 'Coordinator'])
          )
        )
        .limit(1);
      
      if (managers[0]) {
        notificationEvents.emit('genericNotification', {
          userId: managers[0].id,
          title: 'ARIA: Team Member Needs Help',
          message: `${employee.name || employee.email} needs workload assistance but no teammates are available.`,
          type: 'escalation'
        });
      }
      return { success: true, tasksRedistributed: 0, assignments: [], escalated: true };
    }
    
    // Sort tasks by priority + deadline (no artificial limit - all pending tasks)
    const tasksToAssign = pendingTasks.sort((a, b) => {
      const priorityOrder: Record<string, number> = { 'High': 3, 'Medium': 2, 'Low': 1 };
      const priorityDiff = (priorityOrder[b.priority || 'Low'] || 1) - (priorityOrder[a.priority || 'Low'] || 1);
      if (priorityDiff !== 0) return priorityDiff;
      if (a.dueDate && b.dueDate) return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      return a.dueDate ? -1 : 1;
    });
    
    const requesterName = employee.name?.split(' ')[0] || 'A teammate';
    const tasksBroadcast: any[] = [];
    const assignments: any[] = [];
    
    // BROADCAST each task to ALL collaborators - first to accept wins
    for (const task of tasksToAssign) {
      tasksBroadcast.push({ taskTitle: task.title, taskId: task.id });
      const taskCollaboratorNames: string[] = [];
      
      for (const collaborator of collaborators) {
        taskCollaboratorNames.push(collaborator.userName || 'teammate');
        // Create assignment for each collaborator
        await db
          .insert(taskCollaborators)
          .values({
            taskId: task.id,
            collaboratorId: collaborator.userId,
            invitedBy: 'aria',
            invitedByUserId: employeeId,
            invitationMessage: `Backup request: "${task.title}"`,
            matchScore: collaborator.matchScore || 50,
            matchReasons: collaborator.matchReasons || [],
            status: 'pending'
          });
        
        // Create work assignment engagement so it appears in the collaborator's right sidebar
        const [engagement] = await db
          .insert(ariaEmployeeEngagements)
          .values({
            organizationId,
            employeeId: collaborator.userId,
            engagementType: 'work_assignment',
            subject: `Backup Request`,
            status: 'active'
          })
          .returning();
        
        // Add the initial message with task metadata
        await db
          .insert(ariaEngagementMessages)
          .values({
            engagementId: engagement.id,
            senderType: 'aria',
            content: `Hi! 🆘 ${requesterName} needs backup.\n\nTask: "${task.title}"\n\nFirst to accept gets the task!`,
            messageType: 'action_prompt',
            actionOptions: [
              { label: 'I can help!', value: 'accept_work_assignment' },
              { label: 'I am occupied', value: 'occupied_work_assignment' }
            ],
            metadata: { taskId: task.id, originalAssigneeId: employeeId, isBroadcast: true }
          });
        
        // Notify collaborator with engagement ID for Telegram buttons
        notificationEvents.emit('genericNotification', {
          userId: collaborator.userId,
          title: 'Backup Request',
          message: `${requesterName} needs help with: "${task.title}". First to accept gets it!`,
          type: 'work_assignment',
          metadata: { engagementId: engagement.id, taskId: task.id, originalAssigneeId: employeeId, isBroadcast: true }
        });
      }
      
      // Add assignment summary for this task (broadcasted to all collaborators)
      assignments.push({
        taskTitle: task.title,
        taskId: task.id,
        assigneeName: taskCollaboratorNames.length > 1 
          ? `${taskCollaboratorNames.slice(0, 2).join(', ')} + ${taskCollaboratorNames.length - 2} more`
          : taskCollaboratorNames[0] || 'teammates'
      });
    }
    
    // Log intervention
    await db
      .insert(ariaWorkloadInterventions)
      .values({
        organizationId,
        interventionType: 'workload_redistribution',
        employeeId,
        status: 'pending',
        outcome: `Called for backup on ${tasksBroadcast.length} task(s), notified ${collaborators.length} teammate(s)`,
        triggeredBy: 'employee_request'
      });
    
    return { success: true, tasksRedistributed: tasksBroadcast.length, assignments, tasksBroadcast, collaboratorsNotified: collaborators.length, escalated: false };
  }
  
  // Immediately execute workload redistribution - broadcast to all available employees
  async executeImmediateRedistribution(conversation: any, employeeId: string) {
    const [employee] = await db
      .select()
      .from(users)
      .where(eq(users.id, employeeId))
      .limit(1);
    
    if (!employee) {
      await this.addMessage(conversation.id, 'aria', "I couldn't find your profile. Please try again.");
      return { conversation, nextStep: 'error' };
    }
    
    // ONLY get PENDING tasks - not in-progress or other statuses
    const pendingTasks = await db
      .select()
      .from(tasks)
      .where(
        and(
          eq(tasks.assigneeId, employeeId),
          eq(tasks.status, 'pending')
        )
      )
      .orderBy(desc(tasks.priority));
    
    if (pendingTasks.length === 0) {
      await this.addMessage(
        conversation.id,
        'aria',
        "You don't have any pending tasks that need redistribution. All your tasks are either in progress or completed! 🎉"
      );
      await this.resolveConversation(conversation.id, 'no_pending_tasks');
      return { conversation, nextStep: 'resolved' };
    }
    
    // Find ALL available collaborators based on workload, skills, availability
    const collaborators = await this.findSuitableCollaborators(
      employee.organizationId!,
      employeeId,
      pendingTasks
    );
    
    if (collaborators.length === 0) {
      await this.addMessage(
        conversation.id,
        'aria',
        "Everyone on your team is quite busy right now. Let me escalate this to your manager to find a solution."
      );
      return this.escalateToManager(conversation, employeeId);
    }
    
    // Sort tasks by priority + deadline (no artificial limit - redistribute all pending tasks)
    const tasksToAssign = pendingTasks.sort((a, b) => {
      const priorityOrder: Record<string, number> = { 'High': 3, 'Medium': 2, 'Low': 1 };
      const priorityDiff = (priorityOrder[b.priority || 'Low'] || 1) - (priorityOrder[a.priority || 'Low'] || 1);
      if (priorityDiff !== 0) return priorityDiff;
      if (a.dueDate && b.dueDate) {
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      }
      return a.dueDate ? -1 : 1;
    });
    
    const requesterName = employee.name?.split(' ')[0] || 'A teammate';
    const tasksBroadcast: string[] = [];
    
    // BROADCAST each task to ALL available collaborators - first to accept wins
    for (const task of tasksToAssign) {
      // Send to ALL collaborators for this task
      for (const collaborator of collaborators) {
        // Create the work assignment record with 'broadcast' status
        await db
          .insert(taskCollaborators)
          .values({
            taskId: task.id,
            collaboratorId: collaborator.userId,
            invitedBy: 'aria',
            invitedByUserId: employeeId,
            invitationMessage: `Backup request: "${task.title}"`,
            matchScore: collaborator.matchScore || 50,
            matchReasons: collaborator.matchReasons || [],
            status: 'pending'
          });
        
        // Notify each collaborator with a work assignment conversation
        const newConversation = await this.startConversation(
          conversation.organizationId,
          collaborator.userId,
          'work_assignment',
          `Backup Request`,
          `Hi ${collaborator.userName?.split(' ')[0] || 'there'}! 🆘 ${requesterName} needs backup.\n\nTask: "${task.title}"\n\nFirst to accept gets the task!`,
          undefined,
          [
            { label: 'I can help!', value: 'accept_work_assignment' },
            { label: 'I am occupied', value: 'occupied_work_assignment' }
          ]
        );
        
        // Emit notification with engagement ID
        notificationEvents.emit('genericNotification', {
          userId: collaborator.userId,
          title: 'Backup Request',
          message: `${requesterName} needs help with: "${task.title}". First to accept gets it!`,
          type: 'work_assignment',
          metadata: { engagementId: newConversation?.id, taskId: task.id, originalAssigneeId: employeeId, isBroadcast: true }
        });
      }
      
      tasksBroadcast.push(task.title);
    }
    
    // Log the intervention
    await db
      .insert(ariaWorkloadInterventions)
      .values({
        organizationId: employee.organizationId!,
        interventionType: 'workload_redistribution',
        employeeId,
        status: 'pending',
        outcome: `Called for backup on ${tasksBroadcast.length} task(s), notified ${collaborators.length} teammate(s)`,
        triggeredBy: 'employee_request'
      });
    
    // Updated messaging - "calling for backup" style
    const taskList = tasksBroadcast.map(t => `• "${t}"`).join('\n');
    
    await this.addMessage(
      conversation.id,
      'aria',
      `I've called for backup! 🆘 Help is on its way.\n\nI found ${collaborators.length} teammate(s) who can help. I've notified them about:\n${taskList}\n\nThe first person to accept each task will be assigned. I'll let you know once someone picks up your tasks!`
    );
    
    await this.resolveConversation(conversation.id, 'workload_redistributed');
    
    return { 
      conversation, 
      nextStep: 'resolved',
      tasksRedistributed: tasksBroadcast.length,
      tasksBroadcast,
      collaboratorsNotified: collaborators.length
    };
  }
  
  async executeTaskRedistribution(conversation: any, employeeId: string) {
    const messages = await this.getConversationMessages(conversation.id);
    const lastAriaMessage = messages.reverse().find((m: any) => m.senderType === 'aria' && m.metadata);
    
    if (!lastAriaMessage?.metadata?.suggestedCollaborators || !lastAriaMessage?.metadata?.employeeTasks) {
      await this.addMessage(
        conversation.id,
        'aria',
        "I couldn't find the suggested collaborators. Let me search again..."
      );
      return this.initiateWorkloadRedistribution(conversation, employeeId);
    }
    
    const collaborators = lastAriaMessage.metadata.suggestedCollaborators;
    const employeeTasks = lastAriaMessage.metadata.employeeTasks;
    
    // Get the requesting employee's name
    const [requestingEmployee] = await db
      .select()
      .from(users)
      .where(eq(users.id, employeeId))
      .limit(1);
    const requesterName = requestingEmployee?.name?.split(' ')[0] || 'A teammate';
    
    const tasksToAssign = employeeTasks.slice(0, Math.min(3, employeeTasks.length));
    const assignmentsSent: any[] = [];
    
    for (let i = 0; i < tasksToAssign.length && i < collaborators.length; i++) {
      const task = tasksToAssign[i];
      const collaborator = collaborators[i];
      
      // Create the work assignment record
      const [assignment] = await db
        .insert(taskCollaborators)
        .values({
          taskId: task.id,
          collaboratorId: collaborator.userId,
          invitedBy: 'aria',
          invitedByUserId: employeeId,
          invitationMessage: `New work assignment from ARIA: "${task.title}" needs to be handled.`,
          matchScore: collaborator.matchScore || 50,
          matchReasons: collaborator.matchReasons || [],
          status: 'pending'
        })
        .returning();
      
      assignmentsSent.push({
        taskTitle: task.title,
        taskId: task.id,
        assigneeName: collaborator.userName,
        assignmentId: assignment.id,
        assigneeId: collaborator.userId
      });
      
      // Start a conversation with the assigned employee (work assignment notification)
      await this.startConversation(
        conversation.organizationId,
        collaborator.userId,
        'work_assignment',
        `New Work Update`,
        `Hi ${collaborator.userName?.split(' ')[0] || 'there'}! Are you available to help out? I noticed ${requesterName} could use some support.\n\nTask: "${task.title}"`,
        undefined,
        [
          { label: 'Yes, I can help', value: 'accept_work_assignment' },
          { label: 'I am occupied', value: 'occupied_work_assignment' }
        ]
      );
      
      // Store task info in the conversation metadata for later
      const latestConv = await db
        .select()
        .from(ariaEmployeeEngagements)
        .where(
          and(
            eq(ariaEmployeeEngagements.employeeId, collaborator.userId),
            eq(ariaEmployeeEngagements.engagementType, 'work_assignment')
          )
        )
        .orderBy(desc(ariaEmployeeEngagements.createdAt))
        .limit(1);
      
      if (latestConv[0]) {
        // Add metadata to the last message
        await db
          .update(ariaEngagementMessages)
          .set({ 
            metadata: { 
              taskId: task.id, 
              originalAssigneeId: employeeId,
              assignmentId: assignment.id 
            } 
          })
          .where(eq(ariaEngagementMessages.engagementId, latestConv[0].id));
        
        // Also emit a notification with engagement ID for Telegram buttons
        notificationEvents.emit('genericNotification', {
          userId: collaborator.userId,
          title: 'New Work Update',
          message: `A colleague needs help with: "${task.title}". Are you available?`,
          type: 'work_assignment',
          metadata: { engagementId: latestConv[0].id, taskId: task.id, originalAssigneeId: employeeId }
        });
      }
    }
    
    const summary = assignmentsSent.map(a => `• "${a.taskTitle}" → assigned to ${a.assigneeName}`).join('\n');
    
    await this.addMessage(
      conversation.id,
      'aria',
      `I've sent work assignments for ${assignmentsSent.length} task(s):\n\n${summary}\n\nThey'll be notified to add these to their schedule. If they're occupied, I'll find someone else or escalate to your manager. 📬`
    );
    
    await db
      .update(ariaEmployeeEngagements)
      .set({ 
        status: 'active',
        updatedAt: new Date()
      })
      .where(eq(ariaEmployeeEngagements.id, conversation.id));
    
    return { 
      conversation, 
      nextStep: 'awaiting_collaboration_responses', 
      invitationsSent 
    };
  }
  
  async executeLeadsRedistribution(conversation: any, employeeId: string) {
    const messages = await this.getConversationMessages(conversation.id);
    const lastAriaMessage = messages.reverse().find((m: any) => m.senderType === 'aria' && m.metadata);
    
    if (!lastAriaMessage?.metadata?.suggestedCollaborators || !lastAriaMessage?.metadata?.employeeLeads) {
      await this.addMessage(
        conversation.id,
        'aria',
        "I couldn't find the leads data. Let me search again..."
      );
      return this.initiateLeadsRedistribution(conversation, employeeId);
    }
    
    const collaborators = lastAriaMessage.metadata.suggestedCollaborators;
    const employeeLeads = lastAriaMessage.metadata.employeeLeads;
    
    // Get the requesting employee's name
    const [requestingEmployee] = await db
      .select()
      .from(users)
      .where(eq(users.id, employeeId))
      .limit(1);
    const requesterName = requestingEmployee?.name?.split(' ')[0] || 'A teammate';
    
    const leadsToAssign = employeeLeads.slice(0, Math.min(3, employeeLeads.length));
    const assignmentsSent: any[] = [];
    
    for (let i = 0; i < leadsToAssign.length && i < collaborators.length; i++) {
      const lead = leadsToAssign[i];
      const collaborator = collaborators[i];
      
      assignmentsSent.push({
        leadName: lead.name,
        leadId: lead.id,
        company: lead.company,
        assigneeName: collaborator.userName,
        assigneeId: collaborator.userId
      });
      
      // Start a conversation with the assigned employee (lead work assignment notification)
      await this.startConversation(
        conversation.organizationId,
        collaborator.userId,
        'work_assignment',
        `New Lead Assignment`,
        `Hi ${collaborator.userName?.split(' ')[0] || 'there'}! ${requesterName} needs help and I am assigning you a lead: "${lead.name}"${lead.company ? ` at ${lead.company}` : ''}. Please add this to your pipeline.`,
        undefined,
        [
          { label: 'Accept', value: 'accept_work_assignment' },
          { label: 'I am occupied', value: 'occupied_work_assignment' }
        ]
      );
      
      // Store lead info in the conversation metadata for later
      const latestConv = await db
        .select()
        .from(ariaEmployeeEngagements)
        .where(
          and(
            eq(ariaEmployeeEngagements.employeeId, collaborator.userId),
            eq(ariaEmployeeEngagements.engagementType, 'work_assignment')
          )
        )
        .orderBy(desc(ariaEmployeeEngagements.createdAt))
        .limit(1);
      
      if (latestConv[0]) {
        // Add metadata to the last message
        await db
          .update(ariaEngagementMessages)
          .set({ 
            metadata: { 
              leadId: lead.id, 
              originalAssigneeId: employeeId,
              isLeadAssignment: true
            } 
          })
          .where(eq(ariaEngagementMessages.engagementId, latestConv[0].id));
        
        // Also emit a notification with engagement ID for Telegram buttons
        notificationEvents.emit('genericNotification', {
          userId: collaborator.userId,
          title: 'New Lead Assignment',
          message: `ARIA has assigned you a lead: "${lead.name}"${lead.company ? ` at ${lead.company}` : ''}. Are you available?`,
          type: 'work_assignment',
          metadata: { engagementId: latestConv[0].id, leadId: lead.id, originalAssigneeId: employeeId, isLeadAssignment: true }
        });
      }
    }
    
    const summary = assignmentsSent.map(a => `• "${a.leadName}"${a.company ? ` (${a.company})` : ''} → assigned to ${a.assigneeName}`).join('\n');
    
    await this.addMessage(
      conversation.id,
      'aria',
      `I've sent work assignments for ${assignmentsSent.length} lead(s):\n\n${summary}\n\nThey'll be notified to add these to their pipeline. If they're occupied, I'll find someone else or escalate to your manager.`
    );
    
    await db
      .update(ariaEmployeeEngagements)
      .set({ 
        status: 'active',
        updatedAt: new Date()
      })
      .where(eq(ariaEmployeeEngagements.id, conversation.id));
    
    return { 
      conversation, 
      nextStep: 'awaiting_collaboration_responses', 
      assignmentsSent 
    };
  }
  
  async handleCollaboratorAcceptance(invitationId: string, collaboratorId: string, accepted: boolean) {
    const [invitation] = await db
      .select({
        invitation: taskCollaborators,
        task: tasks
      })
      .from(taskCollaborators)
      .innerJoin(tasks, eq(tasks.id, taskCollaborators.taskId))
      .where(eq(taskCollaborators.id, invitationId))
      .limit(1);
    
    if (!invitation) return null;
    
    await db
      .update(taskCollaborators)
      .set({
        status: accepted ? 'accepted' : 'declined',
        respondedAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(taskCollaborators.id, invitationId));
    
    if (accepted) {
      await db
        .update(tasks)
        .set({ 
          assigneeId: collaboratorId,
          updatedAt: new Date()
        })
        .where(eq(tasks.id, invitation.task.id));
      
      if (invitation.invitation.invitedByUserId) {
        notificationEvents.emit('genericNotification', {
          userId: invitation.invitation.invitedByUserId,
          title: 'Collaboration Accepted!',
          message: `Your teammate accepted to help with "${invitation.task.title}"`,
          type: 'collaboration_accepted'
        });
      }
    }
    
    return { invitation, accepted };
  }
  
  async promptTaskSelection(conversation: any, employeeId: string) {
    const employeeTasks = await db
      .select()
      .from(tasks)
      .where(
        and(
          eq(tasks.assigneeId, employeeId),
          not(eq(tasks.status, 'completed'))
        )
      )
      .orderBy(desc(tasks.priority));
    
    if (employeeTasks.length === 0) {
      await this.addMessage(
        conversation.id,
        'aria',
        "It looks like you don't have any active tasks right now. Let me know if there's anything else I can help with!"
      );
      await this.resolveConversation(conversation.id, 'resolved_by_employee');
      return { conversation, nextStep: 'resolved' };
    }
    
    const taskOptions = employeeTasks.slice(0, 5).map(t => ({
      label: `${t.priority === 'High' ? '🔴' : t.priority === 'Medium' ? '🟡' : '🟢'} ${t.title?.substring(0, 40) || 'Untitled'}`,
      value: `task_${t.id}`
    }));
    
    await this.addMessage(
      conversation.id,
      'aria',
      "Which tasks would you like to share with a teammate? Select one to get started:",
      undefined,
      'action_prompt',
      [...taskOptions, { label: 'Actually, redistribute automatically', value: 'send_invitations' }]
    );
    
    return { conversation, nextStep: 'awaiting_task_selection', tasks: employeeTasks };
  }
  
  async initiateWorkloadRedistribution(conversation: any, employeeId: string) {
    const [employee] = await db
      .select()
      .from(users)
      .where(eq(users.id, employeeId))
      .limit(1);
    
    if (!employee) return { conversation, nextStep: 'error' };
    
    const employeeTasks = await db
      .select()
      .from(tasks)
      .where(
        and(
          eq(tasks.assigneeId, employeeId),
          not(eq(tasks.status, 'completed'))
        )
      );
    
    if (employeeTasks.length === 0) {
      await this.addMessage(
        conversation.id,
        'aria',
        "You don't have any active tasks that need redistribution right now. Let me know if there's anything else I can help with!"
      );
      await this.resolveConversation(conversation.id, 'no_tasks_to_redistribute');
      return { conversation, nextStep: 'resolved' };
    }
    
    const suitableCollaborators = await this.findSuitableCollaborators(
      employee.organizationId,
      employeeId,
      employeeTasks
    );
    
    if (suitableCollaborators.length === 0) {
      await this.addMessage(
        conversation.id,
        'aria',
        "I looked for available team members to help, but everyone seems quite busy right now. Let me escalate this to your manager to find a solution."
      );
      return this.escalateToManager(conversation, employeeId);
    }
    
    // AUTONOMOUS ACTION: Immediately send invitations without asking again
    const requesterName = employee.name?.split(' ')[0] || 'A colleague';
    const tasksToAssign = employeeTasks.slice(0, Math.min(3, suitableCollaborators.length));
    const assignmentsSent: any[] = [];
    
    for (let i = 0; i < tasksToAssign.length; i++) {
      const task = tasksToAssign[i];
      const collaborator = suitableCollaborators[i % suitableCollaborators.length];
      
      // Create collaboration record
      const [assignment] = await db
        .insert(taskCollaborators)
        .values({
          taskId: task.id,
          collaboratorId: collaborator.userId,
          invitedBy: 'aria',
          invitedByUserId: employeeId,
          invitationMessage: `${requesterName} needs help with: "${task.title}"`,
          matchScore: collaborator.matchScore || 50,
          matchReasons: collaborator.matchReasons || [],
          status: 'pending'
        })
        .returning();
      
      assignmentsSent.push({
        taskTitle: task.title,
        taskId: task.id,
        assigneeName: collaborator.userName,
        assignmentId: assignment.id,
        assigneeId: collaborator.userId
      });
      
      // Notify the collaborator directly
      await this.startConversation(
        conversation.organizationId,
        collaborator.userId,
        'work_assignment',
        `Help Request from ${requesterName}`,
        `Hi ${collaborator.userName?.split(' ')[0] || 'there'}! ${requesterName} could use some help with: "${task.title}". Are you available to assist?`,
        undefined,
        [
          { label: 'Yes, I can help', value: 'accept_work_assignment' },
          { label: 'I am occupied', value: 'occupied_work_assignment' }
        ]
      );
      
      // Store metadata for the assignment
      const latestConv = await db
        .select()
        .from(ariaEmployeeEngagements)
        .where(
          and(
            eq(ariaEmployeeEngagements.employeeId, collaborator.userId),
            eq(ariaEmployeeEngagements.engagementType, 'work_assignment')
          )
        )
        .orderBy(desc(ariaEmployeeEngagements.createdAt))
        .limit(1);
      
      if (latestConv[0]) {
        await db
          .update(ariaEngagementMessages)
          .set({ 
            metadata: { 
              taskId: task.id, 
              originalAssigneeId: employeeId,
              assignmentId: assignment.id 
            } 
          })
          .where(eq(ariaEngagementMessages.engagementId, latestConv[0].id));
        
        notificationEvents.emit('genericNotification', {
          userId: collaborator.userId,
          title: 'Help Request',
          message: `${requesterName} needs help with: "${task.title}". Are you available?`,
          type: 'work_assignment',
          metadata: { engagementId: latestConv[0].id, taskId: task.id, originalAssigneeId: employeeId }
        });
      }
    }
    
    const collaboratorNames = [...new Set(assignmentsSent.map(a => a.assigneeName))].join(', ');
    const summary = assignmentsSent.map(a => `• "${a.taskTitle}" → ${a.assigneeName}`).join('\n');
    
    await this.addMessage(
      conversation.id,
      'aria',
      `Done! I've reached out to ${collaboratorNames} for help:\n\n${summary}\n\nI'll let you know when they respond. If they're busy, I'll find someone else. 📬`
    );
    
    await db
      .update(ariaEmployeeEngagements)
      .set({ status: 'active', updatedAt: new Date() })
      .where(eq(ariaEmployeeEngagements.id, conversation.id));
    
    return { conversation, nextStep: 'awaiting_collaboration_responses', assignmentsSent };
  }
  
  async findSuitableCollaborators(
    organizationId: string,
    excludeUserId: string,
    tasksToHelp: any[]
  ): Promise<EmployeeWorkloadProfile[]> {
    console.log('[ARIA findSuitableCollaborators] Starting for org:', organizationId);
    
    let orgUsers;
    try {
      orgUsers = await db
        .select()
        .from(users)
        .where(
          and(
            eq(users.organizationId, organizationId),
            not(eq(users.id, excludeUserId)),
            inArray(users.role, ['Employee', 'Intern', 'Coordinator'])
          )
        );
      console.log('[ARIA findSuitableCollaborators] Found org users:', orgUsers.length);
    } catch (err) {
      console.error('[ARIA findSuitableCollaborators] Error fetching org users:', err);
      throw err;
    }
    
    // Gather comprehensive employee data for AI analysis
    const employeeProfiles: Array<{
      userId: string;
      name: string;
      email: string;
      role: string;
      jobTitle: string;
      bio: string;
      department: string;
      skills: string[];
      currentTasks: Array<{ title: string; category?: string; priority?: string }>;
      pastCompletedTasks: string[];
      taskCount: number;
      availabilityScore: number;
      workloadScore: number;
    }> = [];
    
    for (const user of orgUsers) {
      // Get current active tasks
      const userTasks = await db
        .select()
        .from(tasks)
        .where(
          and(
            eq(tasks.assigneeId, user.id),
            sql`LOWER(${tasks.status}) != 'completed'`
          )
        );
      
      // Get past completed tasks to understand their work history
      const completedTasks = await db
        .select({ title: tasks.title, type: tasks.type })
        .from(tasks)
        .where(
          and(
            eq(tasks.assigneeId, user.id),
            sql`LOWER(${tasks.status}) = 'completed'`
          )
        )
        .orderBy(desc(tasks.updatedAt))
        .limit(10);
      
      const taskCount = userTasks.length;
      const avgPriority = userTasks.length > 0 
        ? userTasks.reduce((sum, t) => sum + (t.priority === 'High' ? 3 : t.priority === 'Medium' ? 2 : 1), 0) / userTasks.length
        : 0;
      
      const maxCapacity = 10;
      const availabilityScore = Math.max(0, 100 - (taskCount / maxCapacity * 100));
      const workloadScore = taskCount * (avgPriority + 1);
      
      // Only consider employees with some availability
      if (availabilityScore >= 30) {
        // Extract skills from user.skills string
        let skillsList: string[] = [];
        if (user.skills) {
          skillsList = typeof user.skills === 'string' ? user.skills.split(',').map(s => s.trim()) : [];
        }
        
        employeeProfiles.push({
          userId: user.id,
          name: user.name || user.email,
          email: user.email,
          role: user.role || 'Employee',
          jobTitle: user.jobTitle || '',
          bio: user.bio || '',
          department: '',
          skills: skillsList,
          currentTasks: userTasks.slice(0, 5).map(t => ({ 
            title: t.title, 
            category: t.type || undefined,
            priority: t.priority || undefined
          })),
          pastCompletedTasks: completedTasks.map(t => t.title),
          taskCount,
          availabilityScore,
          workloadScore
        });
      }
    }
    
    if (employeeProfiles.length === 0) {
      return [];
    }
    
    // Use AI to intelligently match employees to tasks
    const aiMatches = await this.getAIEmployeeTaskMatches(employeeProfiles, tasksToHelp);
    
    // VALIDATION: Filter to valid employee IDs and enforce minimum score in code
    const validEmployeeIds = new Set(employeeProfiles.map(e => e.userId));
    const validatedMatches = aiMatches
      .filter(match => {
        // Must be a known employee ID
        if (!validEmployeeIds.has(match.userId)) {
          console.log(`[ARIA] Ignoring AI match for unknown userId: ${match.userId}`);
          return false;
        }
        // Must have valid numeric score >= 50
        if (typeof match.matchScore !== 'number' || match.matchScore < 50) {
          console.log(`[ARIA] Ignoring low-score match for ${match.userId}: ${match.matchScore}`);
          return false;
        }
        return true;
      });
    
    // Fallback if AI returned empty/invalid results
    if (validatedMatches.length === 0) {
      console.log('[ARIA] No valid AI matches, using fallback matching');
      const fallbackMatches = this.getFallbackMatches(employeeProfiles, tasksToHelp);
      if (fallbackMatches.length === 0) {
        return [];
      }
      return fallbackMatches.map(match => {
        const employee = employeeProfiles.find(e => e.userId === match.userId);
        if (!employee) return null;
        return {
          userId: employee.userId,
          userName: employee.name,
          email: employee.email,
          role: employee.role,
          department: employee.department,
          skills: employee.skills,
          taskCount: employee.taskCount,
          avgTaskPriority: 0,
          availabilityScore: employee.availabilityScore,
          workloadScore: employee.workloadScore,
          matchScore: match.matchScore,
          matchReasons: match.matchReasons
        };
      }).filter((p): p is EmployeeWorkloadProfile => p !== null);
    }
    
    // Convert validated AI matches to EmployeeWorkloadProfile format
    const profiles: EmployeeWorkloadProfile[] = validatedMatches
      .map(match => {
        const employee = employeeProfiles.find(e => e.userId === match.userId);
        if (!employee) return null;
        return {
          userId: employee.userId,
          userName: employee.name,
          email: employee.email,
          role: employee.role,
          department: employee.department,
          skills: employee.skills,
          taskCount: employee.taskCount,
          avgTaskPriority: 0,
          availabilityScore: employee.availabilityScore,
          workloadScore: employee.workloadScore,
          matchScore: match.matchScore,
          matchReasons: match.matchReasons || []
        };
      })
      .filter((p): p is EmployeeWorkloadProfile => p !== null);
    
    return profiles.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));
  }
  
  async getAIEmployeeTaskMatches(
    employees: Array<{
      userId: string;
      name: string;
      role: string;
      department: string;
      skills: string[];
      currentTasks: Array<{ title: string; category?: string; priority?: string }>;
      taskCount: number;
      availabilityScore: number;
    }>,
    tasksToHelp: any[]
  ): Promise<Array<{ userId: string; matchScore: number; matchReasons: { factor: string; weight: number }[] }>> {
    const openai = getOpenAIClient();
    
    if (!openai) {
      console.log('[ARIA] OpenAI not available, falling back to basic matching');
      return this.getFallbackMatches(employees, tasksToHelp);
    }
    
    const prompt = `You are ARIA, an intelligent virtual manager. Analyze these employees and tasks to determine WHO is truly CAPABLE of handling each task based on their profile, skills, job title, past work history, and experience.

EMPLOYEES:
${employees.map((e, i) => `
${i + 1}. ${e.name} (ID: ${e.userId})
   - Role: ${e.role}
   - Job Title: ${(e as any).jobTitle || 'Not specified'}
   - Department: ${e.department}
   - Bio: ${(e as any).bio || 'Not specified'}
   - Skills: ${e.skills.length > 0 ? e.skills.join(', ') : 'Not specified'}
   - Past Completed Work: ${(e as any).pastCompletedTasks?.length > 0 ? (e as any).pastCompletedTasks.join('; ') : 'No history'}
   - Current tasks (${e.taskCount}): ${e.currentTasks.map(t => t.title).join('; ') || 'None'}
   - Availability: ${e.availabilityScore}%
`).join('')}

TASKS NEEDING HELP:
${tasksToHelp.map((t, i) => `
${i + 1}. "${t.title}"
   - Category: ${t.category || 'General'}
   - Description: ${t.description || 'No description'}
   - Priority: ${t.priority || 'Medium'}
`).join('')}

MATCHING RULES:
1. Check their JOB TITLE - if relevant to the task, they're a strong match
2. Check their BIO - look for relevant experience or background
3. Check PAST COMPLETED WORK - if they've done similar tasks before, prioritize them
4. Check SKILLS - match technical skills to technical tasks
5. For TECHNICAL or HIGH-PRIORITY tasks: Be strict - only match people with relevant skills/experience
6. For GENERAL tasks (follow-up, admin, communication): Be lenient - anyone available can help
7. Department relevance is a bonus, not a requirement
8. It's OK to return matches even if skills aren't explicitly listed - use bio and past work as evidence

Return JSON with this exact structure:
{
  "matches": [
    {
      "userId": "string",
      "matchScore": 0-100,
      "reasons": [
        { "factor": "description of why they match", "weight": 10-40 }
      ]
    }
  ]
}

Include employees with matchScore >= 40. For general tasks, be more inclusive.`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        temperature: 0.3
      });
      
      const result = JSON.parse(response.choices[0].message.content || '{"matches":[]}');
      
      console.log('[ARIA] AI matching result:', JSON.stringify(result, null, 2));
      
      return (result.matches || []).map((m: any) => ({
        userId: m.userId,
        matchScore: m.matchScore || 0,
        matchReasons: (m.reasons || []).map((r: any) => ({
          factor: r.factor,
          weight: r.weight || 10
        }))
      }));
    } catch (error) {
      console.error('[ARIA] AI matching failed, using fallback:', error);
      return this.getFallbackMatches(employees, tasksToHelp);
    }
  }
  
  getFallbackMatches(
    employees: Array<{
      userId: string;
      name: string;
      department: string;
      skills: string[];
      availabilityScore: number;
    }>,
    tasksToHelp: any[]
  ): Array<{ userId: string; matchScore: number; matchReasons: { factor: string; weight: number }[] }> {
    // Technical keywords that require skill matching
    const technicalKeywords = ['code', 'coding', 'develop', 'programming', 'api', 'database', 'server', 
      'frontend', 'backend', 'react', 'node', 'python', 'javascript', 'typescript', 'sql', 
      'wordpress', 'website', 'integration', 'security', 'infrastructure', 'devops', 'deploy'];
    
    // Check if any task is technical or high priority
    const hasTechnicalTask = tasksToHelp.some(t => {
      const text = `${t.title || ''} ${t.description || ''} ${t.category || ''}`.toLowerCase();
      return technicalKeywords.some(kw => text.includes(kw));
    });
    const hasHighPriorityTask = tasksToHelp.some(t => t.priority === 'High' || t.priority === 'Urgent');
    const requiresSkillMatch = hasTechnicalTask || hasHighPriorityTask;
    
    return employees
      .filter(e => e.availabilityScore >= 30) // Anyone with decent availability
      .map(e => {
        let matchScore = Math.round(e.availabilityScore * 0.5) + 25;
        const matchReasons: { factor: string; weight: number }[] = [];
        
        // Get extended profile data
        const extendedProfile = e as any;
        const jobTitle = (extendedProfile.jobTitle || '').toLowerCase();
        const bio = (extendedProfile.bio || '').toLowerCase();
        const pastWork = (extendedProfile.pastCompletedTasks || []) as string[];
        
        // Build task keywords for matching
        const taskKeywords = tasksToHelp.flatMap(t => 
          `${t.title || ''} ${t.description || ''} ${t.category || ''}`.toLowerCase().split(/\s+/)
        ).filter(w => w.length > 3);
        
        // Check job title relevance
        const hasJobTitleMatch = taskKeywords.some(kw => jobTitle.includes(kw));
        if (hasJobTitleMatch) {
          matchScore += 25;
          matchReasons.push({ factor: 'relevant_job_title', weight: 25 });
        }
        
        // Check bio relevance
        const hasBioMatch = taskKeywords.some(kw => bio.includes(kw));
        if (hasBioMatch) {
          matchScore += 20;
          matchReasons.push({ factor: 'relevant_experience_in_bio', weight: 20 });
        }
        
        // Check past completed work for similar tasks
        const hasPastWorkMatch = pastWork.some(pw => 
          taskKeywords.some(kw => pw.toLowerCase().includes(kw))
        );
        if (hasPastWorkMatch) {
          matchScore += 30; // Strong signal - they've done this before
          matchReasons.push({ factor: 'similar_past_work_completed', weight: 30 });
        }
        
        // Check skill matches
        const hasSkillMatch = e.skills.length > 0 && tasksToHelp.some(t => 
          e.skills.some(skill => 
            (t.title || '').toLowerCase().includes(skill.toLowerCase()) ||
            (t.category || '').toLowerCase().includes(skill.toLowerCase()) ||
            skill.toLowerCase().includes((t.category || '').toLowerCase())
          )
        );
        
        // For technical/high-priority tasks, strongly prefer skill matches
        if (requiresSkillMatch) {
          if (hasSkillMatch) {
            matchScore += 30;
            matchReasons.push({ factor: 'relevant_technical_skills', weight: 30 });
          } else if (hasPastWorkMatch || hasBioMatch || hasJobTitleMatch) {
            // Has evidence of capability from profile/history - acceptable for technical work
            matchScore += 10;
            matchReasons.push({ factor: 'profile_suggests_capability', weight: 10 });
          } else if (e.skills.length === 0 && !hasPastWorkMatch && !hasBioMatch) {
            // No evidence of capability for technical tasks
            matchScore -= 15;
            matchReasons.push({ factor: 'no_evidence_of_technical_capability', weight: -15 });
          }
        } else {
          // For general/non-technical tasks - be lenient
          if (hasSkillMatch) {
            matchScore += 15;
            matchReasons.push({ factor: 'skill_relevance', weight: 15 });
          }
        }
        
        // Boost score for department matches
        const hasDeptMatch = tasksToHelp.some(t => t.department === e.department);
        if (hasDeptMatch) {
          matchScore += 10;
          matchReasons.push({ factor: 'same_department', weight: 10 });
        }
        
        // Default reason if no specific matches
        if (matchReasons.length === 0) {
          matchReasons.push({ factor: 'available_teammate', weight: 15 });
        }
        
        return { userId: e.userId, matchScore, matchReasons };
      })
      .filter(e => e.matchScore > 0) // Filter out very poor matches
      .sort((a, b) => b.matchScore - a.matchScore) // Best matches first
      .slice(0, 5); // Top 5 collaborators
  }
  
  checkTaskKeywordMatch(userSkills: string[], tasksToHelp: any[]): boolean {
    const skillKeywords: Record<string, string[]> = {
      'web': ['website', 'frontend', 'html', 'css', 'javascript', 'react', 'vue', 'angular', 'ui', 'ux'],
      'backend': ['api', 'server', 'database', 'backend', 'node', 'python', 'java', 'microservice'],
      'design': ['design', 'figma', 'sketch', 'ui', 'ux', 'graphics', 'photoshop', 'illustrator', 'branding'],
      'marketing': ['marketing', 'campaign', 'seo', 'ads', 'social media', 'content', 'email', 'analytics'],
      'sales': ['sales', 'lead', 'client', 'deal', 'proposal', 'crm', 'pipeline', 'revenue'],
      'finance': ['finance', 'budget', 'accounting', 'invoice', 'payment', 'expense', 'report'],
      'hr': ['hr', 'hiring', 'onboarding', 'employee', 'training', 'performance', 'payroll'],
      'operations': ['operations', 'process', 'logistics', 'supply', 'inventory', 'workflow'],
      'data': ['data', 'analytics', 'report', 'dashboard', 'metrics', 'sql', 'excel', 'visualization'],
      'support': ['support', 'customer', 'ticket', 'helpdesk', 'service', 'issue'],
      'writing': ['writing', 'content', 'copy', 'documentation', 'blog', 'article', 'editing'],
      'project': ['project', 'management', 'planning', 'coordination', 'schedule', 'milestone']
    };
    
    const normalizedSkills = userSkills.map(s => s.toLowerCase());
    
    for (const task of tasksToHelp) {
      const taskText = `${task.title || ''} ${task.description || ''} ${task.category || ''}`.toLowerCase();
      
      for (const [skillCategory, keywords] of Object.entries(skillKeywords)) {
        const hasSkillInCategory = normalizedSkills.some(skill => 
          skill.includes(skillCategory) || keywords.some(kw => skill.includes(kw))
        );
        
        if (hasSkillInCategory) {
          const taskMatchesCategory = keywords.some(kw => taskText.includes(kw));
          if (taskMatchesCategory) {
            return true;
          }
        }
      }
    }
    
    return false;
  }

  async sendCollaborationInvitations(
    taskId: string,
    collaboratorIds: string[],
    invitedByAriaForUserId: string,
    invitationMessage: string
  ) {
    const invitations = [];
    
    for (const collaboratorId of collaboratorIds) {
      const profile = await this.getEmployeeProfile(collaboratorId, taskId);
      
      const [invitation] = await db
        .insert(taskCollaborators)
        .values({
          taskId,
          collaboratorId,
          invitedBy: 'aria',
          invitedByUserId: invitedByAriaForUserId,
          invitationMessage,
          matchScore: profile?.matchScore || 50,
          matchReasons: profile?.matchReasons || [],
          status: 'pending'
        })
        .returning();
      
      invitations.push(invitation);
      
      notificationEvents.emit('genericNotification', {
        userId: collaboratorId,
        title: 'ARIA: Collaboration Request',
        message: invitationMessage,
        type: 'collaboration_request'
      });
    }
    
    return invitations;
  }
  
  async getEmployeeProfile(userId: string, taskId?: string): Promise<EmployeeWorkloadProfile | null> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    
    if (!user) return null;
    
    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .limit(1);
    
    const userTasks = await db
      .select()
      .from(tasks)
      .where(
        and(
          eq(tasks.assigneeId, userId),
          not(eq(tasks.status, 'completed'))
        )
      );
    
    return {
      userId: user.id,
      userName: user.name || user.email,
      email: user.email,
      role: user.role || 'Employee',
      department: user.department || '',
      skills: (profile?.skills as string[]) || [],
      taskCount: userTasks.length,
      avgTaskPriority: userTasks.length > 0 
        ? userTasks.reduce((sum, t) => sum + (t.priority === 'High' ? 3 : t.priority === 'Medium' ? 2 : 1), 0) / userTasks.length
        : 0,
      availabilityScore: Math.max(0, 100 - (userTasks.length / 10 * 100)),
      workloadScore: userTasks.length * 2,
      matchScore: 50,
      matchReasons: []
    };
  }
  
  async escalateToManager(conversation: any, employeeId: string) {
    const [employee] = await db
      .select()
      .from(users)
      .where(eq(users.id, employeeId))
      .limit(1);
    
    if (!employee) return { conversation, nextStep: 'error' };
    
    const managers = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.organizationId, employee.organizationId),
          inArray(users.role, ['Admin', 'Manager', 'Branch Manager', 'Coordinator'])
        )
      );
    
    const manager = managers.find(m => 
      m.departmentId === employee.departmentId || 
      m.branchId === employee.branchId
    ) || managers[0];
    
    if (!manager) {
      await this.addMessage(
        conversation.id,
        'aria',
        "I wasn't able to find a manager to escalate to. Please reach out to your team lead directly."
      );
      return { conversation, nextStep: 'error' };
    }
    
    await db
      .update(ariaEmployeeEngagements)
      .set({
        status: 'escalated',
        outcome: 'escalated_to_manager',
        escalatedToManagerId: manager.id,
        escalatedAt: new Date()
      })
      .where(eq(ariaEmployeeEngagements.id, conversation.id));
    
    await this.addMessage(
      conversation.id,
      'aria',
      `I've escalated this to ${manager.name || 'your manager'}. They'll be in touch soon to help resolve this.`
    );
    
    notificationEvents.emit('genericNotification', {
      userId: manager.id,
      title: 'ARIA: Team Member Needs Attention',
      message: `${employee.name || employee.email} needs assistance. Issue: ${conversation.subject}`,
      type: 'escalation'
    });
    
    return { conversation, nextStep: 'escalated', manager };
  }
  
  // Confirm sick leave request before submitting
  async confirmSickLeaveRequest(conversation: any, employeeId: string) {
    const [employee] = await db
      .select()
      .from(users)
      .where(eq(users.id, employeeId))
      .limit(1);
    
    const firstName = employee?.name?.split(' ')[0] || 'there';
    
    await this.addMessage(
      conversation.id,
      'aria',
      `I understand you need some rest, ${firstName}. Would you like me to submit a sick leave request on your behalf? I'll make sure your manager is notified and your tasks are covered.`,
      undefined,
      'action_prompt',
      [
        { label: 'Yes, submit sick leave', value: 'confirm_sick_leave' },
        { label: 'No, just redistribute work', value: 'accept_help' },
        { label: 'Cancel', value: 'i_can_handle' }
      ]
    );
    
    return { conversation, nextStep: 'awaiting_sick_leave_confirmation' };
  }
  
  // Submit sick leave ticket to manager
  async submitSickLeaveTicket(conversation: any, employeeId: string) {
    const [employee] = await db
      .select()
      .from(users)
      .where(eq(users.id, employeeId))
      .limit(1);
    
    if (!employee) return { conversation, nextStep: 'error' };
    
    // Find manager
    const managers = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.organizationId, employee.organizationId!),
          inArray(users.role, ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'])
        )
      );
    
    const manager = managers.find(m => 
      m.departmentId === employee.departmentId || 
      m.branchId === employee.branchId
    ) || managers[0];
    
    if (manager) {
      // Notify manager about sick leave
      notificationEvents.emit('genericNotification', {
        userId: manager.id,
        title: 'Sick Leave Request',
        message: `${employee.name || employee.email} has requested sick leave. ARIA is handling their workload redistribution.`,
        type: 'sick_leave_request'
      });
    }
    
    // Record the intervention
    await db
      .insert(ariaWorkloadInterventions)
      .values({
        organizationId: employee.organizationId!,
        interventionType: 'sick_leave_request',
        employeeId,
        status: 'completed',
        outcome: 'Sick leave request submitted to manager',
        triggeredBy: 'employee_request'
      });
    
    await this.addMessage(
      conversation.id,
      'aria',
      `Done! 📋 I've submitted your sick leave request${manager ? ` to ${manager.name || 'your manager'}` : ''}. Take care of yourself! Would you also like me to redistribute your urgent tasks to team members so nothing falls behind?`,
      undefined,
      'action_prompt',
      [
        { label: 'Yes, redistribute my tasks', value: 'accept_help' },
        { label: 'No, I\'ll handle it when I return', value: 'i_can_handle' }
      ]
    );
    
    return { conversation, nextStep: 'sick_leave_submitted' };
  }
  
  // Initiate leads redistribution for sales issues - AUTONOMOUS ACTION
  async initiateLeadsRedistribution(conversation: any, employeeId: string) {
    const [employee] = await db
      .select()
      .from(users)
      .where(eq(users.id, employeeId))
      .limit(1);
    
    if (!employee) return { conversation, nextStep: 'error' };
    
    // Get the employee's leads (clients)
    const employeeLeads = await db
      .select()
      .from(clients)
      .where(
        and(
          eq(clients.organizationId, employee.organizationId!),
          eq(clients.ownerId, employeeId),
          not(eq(clients.status, 'closed'))
        )
      )
      .limit(10);
    
    if (employeeLeads.length === 0) {
      await this.addMessage(
        conversation.id,
        'aria',
        "You don't have any active leads that need redistribution right now. Let me know if there's anything else I can help with!"
      );
      await this.resolveConversation(conversation.id, 'no_leads_to_redistribute');
      return { conversation, nextStep: 'resolved' };
    }
    
    // Find available team members with low workload in the same department
    const availableColleagues = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.organizationId, employee.organizationId!),
          eq(users.isActive, true),
          not(eq(users.id, employeeId)),
          employee.departmentId ? eq(users.departmentId, employee.departmentId) : sql`true`
        )
      )
      .limit(5);
    
    if (availableColleagues.length === 0) {
      await this.addMessage(
        conversation.id,
        'aria',
        "I couldn't find available team members to help with your leads right now. Let me escalate this to your manager to find a solution."
      );
      return this.escalateToManager(conversation, employeeId);
    }
    
    // AUTONOMOUS ACTION: Immediately send lead assignments without asking again
    const requesterName = employee.name?.split(' ')[0] || 'A colleague';
    const leadsToAssign = employeeLeads.slice(0, Math.min(3, availableColleagues.length));
    const assignmentsSent: any[] = [];
    
    for (let i = 0; i < leadsToAssign.length; i++) {
      const lead = leadsToAssign[i];
      const collaborator = availableColleagues[i % availableColleagues.length];
      
      assignmentsSent.push({
        leadName: lead.name,
        leadId: lead.id,
        company: lead.company,
        assigneeName: collaborator.name || collaborator.email,
        assigneeId: collaborator.id
      });
      
      // Start a conversation with the assigned employee
      await this.startConversation(
        conversation.organizationId,
        collaborator.id,
        'work_assignment',
        `Lead Assignment from ${requesterName}`,
        `Hi ${(collaborator.name || 'there').split(' ')[0]}! ${requesterName} needs help and I'm assigning you a lead: "${lead.name}"${lead.company ? ` at ${lead.company}` : ''}. Can you add this to your pipeline?`,
        undefined,
        [
          { label: 'Accept', value: 'accept_work_assignment' },
          { label: 'I am occupied', value: 'occupied_work_assignment' }
        ]
      );
      
      // Store lead info in the conversation metadata
      const latestConv = await db
        .select()
        .from(ariaEmployeeEngagements)
        .where(
          and(
            eq(ariaEmployeeEngagements.employeeId, collaborator.id),
            eq(ariaEmployeeEngagements.engagementType, 'work_assignment')
          )
        )
        .orderBy(desc(ariaEmployeeEngagements.createdAt))
        .limit(1);
      
      if (latestConv[0]) {
        await db
          .update(ariaEngagementMessages)
          .set({ 
            metadata: { 
              leadId: lead.id, 
              originalAssigneeId: employeeId,
              isLeadAssignment: true
            } 
          })
          .where(eq(ariaEngagementMessages.engagementId, latestConv[0].id));
        
        notificationEvents.emit('genericNotification', {
          userId: collaborator.id,
          title: 'Lead Assignment',
          message: `${requesterName} needs help - new lead: "${lead.name}"${lead.company ? ` at ${lead.company}` : ''}`,
          type: 'work_assignment',
          metadata: { engagementId: latestConv[0].id, leadId: lead.id, originalAssigneeId: employeeId, isLeadAssignment: true }
        });
      }
    }
    
    const colleagueNames = [...new Set(assignmentsSent.map(a => a.assigneeName.split(' ')[0]))].join(', ');
    const summary = assignmentsSent.map(a => `• "${a.leadName}"${a.company ? ` (${a.company})` : ''} → ${a.assigneeName.split(' ')[0]}`).join('\n');
    
    await this.addMessage(
      conversation.id,
      'aria',
      `Done! I've assigned ${assignmentsSent.length} lead(s) to ${colleagueNames}:\n\n${summary}\n\nI'll let you know when they respond. If they're busy, I'll find someone else. 📬`
    );
    
    await db
      .update(ariaEmployeeEngagements)
      .set({ status: 'active', updatedAt: new Date() })
      .where(eq(ariaEmployeeEngagements.id, conversation.id));
    
    return { conversation, nextStep: 'awaiting_collaboration_responses', assignmentsSent };
  }
  
  // Accept work assignment (when an employee receives a task or lead from ARIA)
  async acceptWorkAssignment(conversation: any, employeeId: string) {
    console.log('[ARIA] acceptWorkAssignment called for conversation:', conversation.id, 'employee:', employeeId);
    
    // Get the assignment info from the conversation metadata
    const messages = await this.getConversationMessages(conversation.id);
    console.log('[ARIA] Found messages:', messages.length, messages.map((m: any) => ({ id: m.id, metadata: m.metadata })));
    
    // Check for task or lead assignment
    const assignmentMessage = messages.reverse().find((m: any) => m.metadata?.taskId || m.metadata?.leadId);
    console.log('[ARIA] Assignment message found:', assignmentMessage ? { taskId: assignmentMessage.metadata?.taskId, leadId: assignmentMessage.metadata?.leadId, originalAssigneeId: assignmentMessage.metadata?.originalAssigneeId } : 'NOT FOUND');
    
    // Handle lead assignment
    if (assignmentMessage?.metadata?.leadId) {
      return this.acceptLeadWorkAssignment(conversation, employeeId, assignmentMessage.metadata);
    }
    
    if (!assignmentMessage?.metadata?.taskId) {
      await this.addMessage(
        conversation.id,
        'aria',
        "I couldn't find the assignment details. The item may have already been reassigned."
      );
      return { conversation, nextStep: 'error' };
    }
    
    const taskId = assignmentMessage.metadata.taskId;
    const originalAssigneeId = assignmentMessage.metadata.originalAssigneeId;
    
    // FIRST-TO-ACCEPT WINS: Check if this task has already been accepted by someone else
    const [existingAcceptance] = await db
      .select()
      .from(taskCollaborators)
      .where(
        and(
          eq(taskCollaborators.taskId, taskId),
          eq(taskCollaborators.status, 'accepted')
        )
      )
      .limit(1);
    
    if (existingAcceptance) {
      // Task already taken by someone else
      const [winnerUser] = await db.select().from(users).where(eq(users.id, existingAcceptance.collaboratorId)).limit(1);
      const winnerName = winnerUser?.name?.split(' ')[0] || 'Another colleague';
      
      await this.resolveConversation(conversation.id, 'task_already_taken');
      await this.addMessage(
        conversation.id,
        'aria',
        `Thanks for your willingness to help! 🙏 However, ${winnerName} already accepted this task. No action needed from you. I'll reach out if more help is needed!`
      );
      
      // Update this user's invitation to 'superseded'
      await db
        .update(taskCollaborators)
        .set({ status: 'declined', updatedAt: new Date() })
        .where(
          and(
            eq(taskCollaborators.taskId, taskId),
            eq(taskCollaborators.collaboratorId, employeeId)
          )
        );
      
      return { conversation, nextStep: 'resolved', alreadyTaken: true };
    }
    
    console.log('[ARIA] Reassigning task:', taskId, 'from:', originalAssigneeId, 'to:', employeeId);
    
    // RACE CONDITION SAFEGUARD: Only accept if invitation is still pending (atomic check)
    const updateResult = await db
      .update(taskCollaborators)
      .set({ status: 'accepted', updatedAt: new Date() })
      .where(
        and(
          eq(taskCollaborators.taskId, taskId),
          eq(taskCollaborators.collaboratorId, employeeId),
          eq(taskCollaborators.status, 'pending') // Only if still pending
        )
      )
      .returning();
    
    // If no rows were updated, the invitation was already processed (race condition)
    if (updateResult.length === 0) {
      // Double-check if task was already accepted by someone else
      const [currentAcceptance] = await db
        .select()
        .from(taskCollaborators)
        .where(
          and(
            eq(taskCollaborators.taskId, taskId),
            eq(taskCollaborators.status, 'accepted')
          )
        )
        .limit(1);
      
      if (currentAcceptance && currentAcceptance.collaboratorId !== employeeId) {
        const [winnerUser] = await db.select().from(users).where(eq(users.id, currentAcceptance.collaboratorId)).limit(1);
        const winnerName = winnerUser?.name?.split(' ')[0] || 'Another colleague';
        
        await this.resolveConversation(conversation.id, 'task_already_taken');
        await this.addMessage(
          conversation.id,
          'aria',
          `Thanks for your willingness to help! 🙏 However, ${winnerName} just accepted this task. No action needed from you. I'll reach out if more help is needed!`
        );
        return { conversation, nextStep: 'resolved', alreadyTaken: true };
      }
    }
    
    // Reject all OTHER pending invitations for this task (first-to-accept wins)
    await db
      .update(taskCollaborators)
      .set({ status: 'declined', updatedAt: new Date() })
      .where(
        and(
          eq(taskCollaborators.taskId, taskId),
          eq(taskCollaborators.status, 'pending'),
          not(eq(taskCollaborators.collaboratorId, employeeId))
        )
      );
    
    // Get the winner's name for notifications
    const [winnerUser] = await db.select().from(users).where(eq(users.id, employeeId)).limit(1);
    const winnerName = winnerUser?.name?.split(' ')[0] || 'A colleague';
    
    // Close all OTHER work_assignment engagements for this task so they disappear from sidebars
    // Find engagements that have messages with this taskId in metadata
    const allRelatedEngagements = await db
      .select({ engagementId: ariaEngagementMessages.engagementId })
      .from(ariaEngagementMessages)
      .where(sql`${ariaEngagementMessages.metadata}->>'taskId' = ${taskId}`)
      .groupBy(ariaEngagementMessages.engagementId);
    
    for (const { engagementId } of allRelatedEngagements) {
      if (engagementId !== conversation.id) {
        // Resolve the engagement and add a message explaining task was taken
        await db
          .update(ariaEmployeeEngagements)
          .set({ status: 'resolved', updatedAt: new Date() })
          .where(eq(ariaEmployeeEngagements.id, engagementId));
        
        await db.insert(ariaEngagementMessages).values({
          engagementId,
          senderType: 'aria',
          content: `This task was already claimed by ${winnerName}. No action needed from you. Thanks for your willingness to help!`,
          messageType: 'text'
        });
      }
    }
    
    // Reassign the task to the accepting employee
    await db
      .update(tasks)
      .set({ 
        assigneeId: employeeId,
        updatedAt: new Date()
      })
      .where(eq(tasks.id, taskId));
    
    // Get task details
    const [task] = await db
      .select()
      .from(tasks)
      .where(eq(tasks.id, taskId))
      .limit(1);
    
    console.log('[ARIA] Task after update:', task ? { id: task.id, assigneeId: task.assigneeId, title: task.title } : 'NOT FOUND');
    
    // Record the successful intervention
    await db
      .insert(ariaWorkloadInterventions)
      .values({
        organizationId: conversation.organizationId,
        interventionType: 'task_redistribution',
        employeeId: originalAssigneeId,
        taskId,
        status: 'completed',
        outcome: `Task reassigned to employee who accepted`,
        triggeredBy: 'employee_request'
      });
    
    // Notify the original assignee with helpful message
    if (originalAssigneeId) {
      const [acceptingUser] = await db.select().from(users).where(eq(users.id, employeeId)).limit(1);
      const acceptorName = acceptingUser?.name?.split(' ')[0] || 'A colleague';
      
      console.log('[ARIA] Sending notification to original assignee:', originalAssigneeId, 'about task acceptance by:', acceptorName);
      
      // Send notification via all channels (sidebar, Telegram, email)
      notificationEvents.emit('genericNotification', {
        userId: originalAssigneeId,
        organizationId: conversation.organizationId,
        title: 'Help is on the way',
        message: `${acceptorName} accepted to help you with "${task?.title}". Make sure to reach out and confirm progress via messaging or other means.`,
        type: 'task_reassignment',
        metadata: {
          taskId: task?.id,
          taskTitle: task?.title,
          colleagueId: employeeId,
          colleagueName: acceptingUser?.name || acceptingUser?.email,
          actionType: 'task_accepted'
        }
      });
      console.log('[ARIA] Notification emitted for task acceptance');
      
      // Also create an engagement for the original employee to see in sidebar
      const [originalEngagement] = await db
        .insert(ariaEmployeeEngagements)
        .values({
          organizationId: conversation.organizationId,
          employeeId: originalAssigneeId,
          engagementType: 'task_help',
          subject: 'Someone accepted your task',
          status: 'resolved'
        })
        .returning();
      
      await db.insert(ariaEngagementMessages).values({
        engagementId: originalEngagement.id,
        senderType: 'aria',
        content: `Good news! ${acceptorName} has agreed to help you with "${task?.title}". Reach out to them via the messaging panel to coordinate on progress.`,
        messageType: 'text'
      });
    }
    
    await this.resolveConversation(conversation.id, 'work_assignment_accepted');
    await this.addMessage(
      conversation.id,
      'aria',
      `The task "${task?.title || 'this task'}" is now yours. Thanks for stepping up to help!`
    );
    
    return { conversation, nextStep: 'resolved', taskId };
  }
  
  // Accept lead work assignment
  async acceptLeadWorkAssignment(conversation: any, employeeId: string, metadata: any) {
    const leadId = metadata.leadId;
    const originalAssigneeId = metadata.originalAssigneeId;
    
    console.log('[ARIA] Reassigning lead:', leadId, 'from:', originalAssigneeId, 'to:', employeeId);
    
    // Reassign the lead to the accepting employee
    await db
      .update(clients)
      .set({ 
        ownerId: employeeId,
        updatedAt: new Date()
      })
      .where(eq(clients.id, leadId));
    
    // Get lead details
    const [lead] = await db
      .select()
      .from(clients)
      .where(eq(clients.id, leadId))
      .limit(1);
    
    console.log('[ARIA] Lead after update:', lead ? { id: lead.id, ownerId: lead.ownerId, name: lead.name } : 'NOT FOUND');
    
    // Record the successful intervention
    await db
      .insert(ariaWorkloadInterventions)
      .values({
        organizationId: conversation.organizationId,
        interventionType: 'lead_redistribution',
        employeeId: originalAssigneeId,
        status: 'completed',
        outcome: `Lead reassigned to employee who accepted`,
        triggeredBy: 'employee_request'
      });
    
    // Notify the original assignee with helpful message
    if (originalAssigneeId) {
      const [acceptingUser] = await db.select().from(users).where(eq(users.id, employeeId)).limit(1);
      const acceptorName = acceptingUser?.name?.split(' ')[0] || 'A colleague';
      
      // Send notification via all channels (sidebar, Telegram, email)
      notificationEvents.emit('genericNotification', {
        userId: originalAssigneeId,
        title: 'Help is on the way',
        message: `${acceptorName} accepted to help you with the lead "${lead?.name}"${lead?.company ? ` at ${lead.company}` : ''}. Make sure to reach out and confirm progress via messaging or other means.`,
        type: 'task_reassignment'
      });
      
      // Also create an engagement for the original employee to see in sidebar
      const [originalEngagement] = await db
        .insert(ariaEmployeeEngagements)
        .values({
          organizationId: conversation.organizationId,
          employeeId: originalAssigneeId,
          engagementType: 'lead_help',
          subject: 'Someone accepted your lead',
          status: 'resolved'
        })
        .returning();
      
      await db.insert(ariaEngagementMessages).values({
        engagementId: originalEngagement.id,
        senderType: 'aria',
        content: `Good news! ${acceptorName} has agreed to help you with the lead "${lead?.name}". Reach out to them via the messaging panel to coordinate.`,
        messageType: 'text'
      });
    }
    
    await this.resolveConversation(conversation.id, 'work_assignment_accepted');
    await this.addMessage(
      conversation.id,
      'aria',
      `The lead "${lead?.name || 'this lead'}" is now yours. Thanks for stepping up to help!`
    );
    
    return { conversation, nextStep: 'resolved', leadId };
  }
  
  // Decline work assignment (employee is occupied)
  async declineWorkAssignment(conversation: any, employeeId: string, reason: string) {
    const messages = await this.getConversationMessages(conversation.id);
    const assignmentMessage = messages.reverse().find((m: any) => m.metadata?.taskId || m.metadata?.leadId);
    
    // Handle lead decline
    if (assignmentMessage?.metadata?.leadId) {
      return this.declineLeadWorkAssignment(conversation, employeeId, assignmentMessage.metadata);
    }
    
    if (!assignmentMessage?.metadata?.taskId) {
      await this.resolveConversation(conversation.id, 'assignment_not_found');
      return { conversation, nextStep: 'resolved' };
    }
    
    const taskId = assignmentMessage.metadata.taskId;
    const originalAssigneeId = assignmentMessage.metadata.originalAssigneeId;
    
    // Get the declining user's name
    const [decliningUser] = await db.select().from(users).where(eq(users.id, employeeId)).limit(1);
    const declinerName = decliningUser?.name?.split(' ')[0] || 'A colleague';
    
    // Get task details
    const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    
    // Update the work assignment record
    await db
      .update(taskCollaborators)
      .set({ 
        status: 'declined',
        responseMessage: 'I am currently occupied',
        respondedAt: new Date()
      })
      .where(
        and(
          eq(taskCollaborators.taskId, taskId),
          eq(taskCollaborators.collaboratorId, employeeId)
        )
      );
    
    // Check if there are other pending assignments for this task
    const pendingAssignments = await db
      .select()
      .from(taskCollaborators)
      .where(
        and(
          eq(taskCollaborators.taskId, taskId),
          eq(taskCollaborators.status, 'pending')
        )
      );
    
    // Notify original assignee about the decline and offer to find another
    if (originalAssigneeId) {
      // Create engagement for the original employee with action options
      const [declineEngagement] = await db
        .insert(ariaEmployeeEngagements)
        .values({
          organizationId: conversation.organizationId,
          employeeId: originalAssigneeId,
          engagementType: 'task_help',
          subject: 'Help request update',
          status: 'active'
        })
        .returning();
      
      await db.insert(ariaEngagementMessages).values({
        engagementId: declineEngagement.id,
        senderType: 'aria',
        content: `${declinerName} is currently occupied and cannot help with "${task?.title}". Would you like me to find someone else?`,
        messageType: 'action_prompt',
        actionOptions: [
          { label: 'Yes, find another', value: 'accept_help' },
          { label: 'No, I got it', value: 'i_can_handle' }
        ],
        metadata: { taskId, originalTaskForRetry: true }
      });
      
      // Also send notification
      notificationEvents.emit('genericNotification', {
        userId: originalAssigneeId,
        title: 'Help request update',
        message: `${declinerName} is occupied and cannot help with "${task?.title}". Let me know if you need me to find someone else.`,
        type: 'task_help_declined'
      });
    }
    
    if (pendingAssignments.length === 0 && !originalAssigneeId) {
      // No one else to try and no one to notify - escalate to manager
      await this.escalateTaskToManager(taskId, originalAssigneeId, conversation.organizationId);
    }
    
    await this.resolveConversation(conversation.id, 'work_assignment_declined');
    await this.addMessage(
      conversation.id,
      'aria',
      "No worries, thanks for letting me know. I will update the requester."
    );
    
    return { conversation, nextStep: 'resolved' };
  }
  
  // Decline lead work assignment
  async declineLeadWorkAssignment(conversation: any, employeeId: string, metadata: any) {
    const leadId = metadata.leadId;
    const originalAssigneeId = metadata.originalAssigneeId;
    
    // Get the declining user's name
    const [decliningUser] = await db.select().from(users).where(eq(users.id, employeeId)).limit(1);
    const declinerName = decliningUser?.name?.split(' ')[0] || 'A colleague';
    
    // Get lead details
    const [lead] = await db.select().from(clients).where(eq(clients.id, leadId)).limit(1);
    
    // Notify original assignee about the decline and offer to find another
    if (originalAssigneeId) {
      // Create engagement for the original employee with action options
      const [declineEngagement] = await db
        .insert(ariaEmployeeEngagements)
        .values({
          organizationId: conversation.organizationId,
          employeeId: originalAssigneeId,
          engagementType: 'lead_help',
          subject: 'Help request update',
          status: 'active'
        })
        .returning();
      
      await db.insert(ariaEngagementMessages).values({
        engagementId: declineEngagement.id,
        senderType: 'aria',
        content: `${declinerName} is currently occupied and cannot help with the lead "${lead?.name}". Would you like me to find someone else?`,
        messageType: 'action_prompt',
        actionOptions: [
          { label: 'Yes, find another', value: 'request_leads_help' },
          { label: 'No, I got it', value: 'i_can_handle' }
        ],
        metadata: { leadId, originalLeadForRetry: true }
      });
      
      // Also send notification
      notificationEvents.emit('genericNotification', {
        userId: originalAssigneeId,
        title: 'Help request update',
        message: `${declinerName} is occupied and cannot help with the lead "${lead?.name}". Let me know if you need me to find someone else.`,
        type: 'task_help_declined'
      });
    }
    
    await this.resolveConversation(conversation.id, 'work_assignment_declined');
    await this.addMessage(
      conversation.id,
      'aria',
      "No worries, thanks for letting me know. I will update the requester."
    );
    
    return { conversation, nextStep: 'resolved' };
  }
  
  // Escalate task to manager when no one accepts the work assignment
  async escalateTaskToManager(taskId: string, originalAssigneeId: string | undefined, organizationId: string) {
    const [task] = await db
      .select()
      .from(tasks)
      .where(eq(tasks.id, taskId))
      .limit(1);
    
    if (!task) return;
    
    // Find a manager
    const managers = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.organizationId, organizationId),
          inArray(users.role, ['Admin', 'Organization Owner', 'Branch Manager', 'Coordinator'])
        )
      )
      .limit(1);
    
    const manager = managers[0];
    if (!manager) return;
    
    // Get original assignee info
    let originalAssigneeName = 'A team member';
    if (originalAssigneeId) {
      const [originalAssignee] = await db.select().from(users).where(eq(users.id, originalAssigneeId)).limit(1);
      originalAssigneeName = originalAssignee?.name || originalAssignee?.email || 'A team member';
    }
    
    // Create approval request for manager
    const { Aria360Service } = await import('./aria360Service');
    const ariaService = new Aria360Service();
    
    await ariaService.createApprovalRequest(
      organizationId,
      {
        requestType: 'task_reassignment',
        title: `Task Redistribution Required: ${task.title}`,
        description: `ARIA tried to redistribute this task from ${originalAssigneeName} but no team member was available to accept. Manager approval is needed to assign this task.`,
        urgency: task.priority === 'High' ? 'high' : 'medium',
        proposedAction: {
          type: 'task_reassignment',
          taskId,
          originalAssigneeId
        },
        ariaReasoning: `All available team members declined or were occupied. This task needs manager intervention for reassignment.`,
        previewData: {
          taskTitle: task.title,
          taskPriority: task.priority,
          dueDate: task.dueDate
        }
      },
      manager.id
    );
    
    notificationEvents.emit('genericNotification', {
      userId: manager.id,
      title: 'Task Redistribution Needs Approval',
      message: `ARIA couldn't find someone to take "${task.title}". Your approval is needed.`,
      type: 'approval_required'
    });
    
    // Record the escalation
    await db
      .insert(ariaWorkloadInterventions)
      .values({
        organizationId,
        interventionType: 'manager_escalation',
        employeeId: originalAssigneeId,
        taskId,
        status: 'escalated',
        outcome: 'Escalated to manager - no one available to accept',
        triggeredBy: 'auto_escalation'
      });
  }
  
  async resolveConversation(engagementId: string, outcome: string) {
    await db
      .update(ariaEmployeeEngagements)
      .set({
        status: 'resolved',
        outcome,
        resolvedAt: new Date(),
        updatedAt: new Date()
      })
      .where(eq(ariaEmployeeEngagements.id, engagementId));
  }
  
  async runStabilityScan(organizationId: string, triggeredBy: string, scanType: string = 'full') {
    const [scan] = await db
      .insert(ariaStabilityScans)
      .values({
        organizationId,
        scanType,
        triggeredBy,
        status: 'running',
        startedAt: new Date()
      })
      .returning();
    
    try {
      const results: StabilityScanResult[] = [];
      
      const workloadIssues = await this.scanWorkloadImbalance(organizationId);
      if (workloadIssues.length > 0) {
        results.push({
          category: 'Workload',
          issueType: 'workload_imbalance',
          count: workloadIssues.length,
          severity: 'medium',
          autoResolvable: true,
          details: workloadIssues
        });
      }
      
      const overdueIssues = await this.scanOverdueTasks(organizationId);
      if (overdueIssues.length > 0) {
        results.push({
          category: 'Tasks',
          issueType: 'overdue_tasks',
          count: overdueIssues.length,
          severity: 'high',
          autoResolvable: true,
          details: overdueIssues
        });
      }
      
      const burnoutRisks = await this.scanBurnoutRisk(organizationId);
      if (burnoutRisks.length > 0) {
        results.push({
          category: 'Wellness',
          issueType: 'burnout_risk',
          count: burnoutRisks.length,
          severity: 'critical',
          autoResolvable: false,
          details: burnoutRisks
        });
      }
      
      const teamHealth = await this.calculateTeamHealth(organizationId);
      
      let issuesAutoResolved = 0;
      let issuesEscalated = 0;
      
      for (const result of results) {
        if (result.autoResolvable && result.severity !== 'critical') {
          for (const detail of result.details) {
            const handled = await this.handleIssueAutonomously(organizationId, result.issueType, detail);
            if (handled) issuesAutoResolved++;
          }
        } else if (result.severity === 'critical') {
          issuesEscalated += result.details.length;
        }
      }
      
      const totalIssues = results.reduce((sum, r) => sum + r.count, 0);
      
      await db
        .update(ariaStabilityScans)
        .set({
          status: 'completed',
          completedAt: new Date(),
          issuesDetected: totalIssues,
          issuesAutoResolved,
          issuesRequiringAttention: totalIssues - issuesAutoResolved - issuesEscalated,
          issuesEscalatedToManager: issuesEscalated,
          scanResults: results,
          teamHealthScore: teamHealth.score,
          workloadBalance: teamHealth.workloadBalance,
          burnoutRiskLevel: teamHealth.burnoutRiskLevel
        })
        .where(eq(ariaStabilityScans.id, scan.id));
      
      return {
        scanId: scan.id,
        status: 'completed',
        results,
        teamHealth,
        summary: {
          issuesDetected: totalIssues,
          issuesAutoResolved,
          issuesRequiringAttention: totalIssues - issuesAutoResolved - issuesEscalated,
          issuesEscalatedToManager: issuesEscalated
        }
      };
    } catch (error: any) {
      await db
        .update(ariaStabilityScans)
        .set({
          status: 'failed',
          completedAt: new Date()
        })
        .where(eq(ariaStabilityScans.id, scan.id));
      
      throw error;
    }
  }
  
  async scanWorkloadImbalance(organizationId: string) {
    const orgUsers = await db
      .select()
      .from(users)
      .where(eq(users.organizationId, organizationId));
    
    const workloads: { userId: string; userName: string; taskCount: number }[] = [];
    
    for (const user of orgUsers) {
      const userTasks = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(tasks)
        .where(
          and(
            eq(tasks.assigneeId, user.id),
            not(eq(tasks.status, 'completed'))
          )
        );
      
      workloads.push({
        userId: user.id,
        userName: user.name || user.email,
        taskCount: userTasks[0]?.count || 0
      });
    }
    
    const avgWorkload = workloads.reduce((sum, w) => sum + w.taskCount, 0) / workloads.length;
    const threshold = avgWorkload * 1.5;
    
    return workloads.filter(w => w.taskCount > threshold);
  }
  
  async scanOverdueTasks(organizationId: string) {
    const now = new Date();
    
    const overdueTasks = await db
      .select({
        task: tasks,
        assignee: users
      })
      .from(tasks)
      .innerJoin(users, eq(tasks.assignerId, users.id))
      .where(
        and(
          eq(users.organizationId, organizationId),
          not(eq(tasks.status, 'completed')),
          not(isNull(tasks.dueDate)),
          lte(tasks.dueDate, now)
        )
      );
    
    return overdueTasks.map(({ task, assignee }) => ({
      taskId: task.id,
      taskTitle: task.title,
      assigneeId: task.assigneeId,
      assigneeName: assignee?.name || 'Unassigned',
      dueDate: task.dueDate,
      daysOverdue: task.dueDate ? Math.floor((now.getTime() - new Date(task.dueDate).getTime()) / (1000 * 60 * 60 * 24)) : 0
    }));
  }
  
  async scanBurnoutRisk(organizationId: string) {
    const profiles = await db
      .select()
      .from(userProfiles)
      .innerJoin(users, eq(users.id, userProfiles.userId))
      .where(eq(users.organizationId, organizationId));
    
    return profiles
      .filter(({ user_profiles }) => {
        const burnoutRisk = user_profiles.burnoutRisk as number || 0;
        const workloadRisk = user_profiles.workloadRisk as number || 0;
        return burnoutRisk >= 70 || workloadRisk >= 70;
      })
      .map(({ users: user, user_profiles: profile }) => ({
        userId: user.id,
        userName: user.name || user.email,
        burnoutRisk: profile.burnoutRisk as number || 0,
        workloadRisk: profile.workloadRisk as number || 0
      }));
  }
  
  async calculateTeamHealth(organizationId: string) {
    const profiles = await db
      .select()
      .from(userProfiles)
      .innerJoin(users, eq(users.id, userProfiles.userId))
      .where(eq(users.organizationId, organizationId));
    
    if (profiles.length === 0) {
      return { score: 100, workloadBalance: 100, burnoutRiskLevel: 'low' as const };
    }
    
    const avgBurnout = profiles.reduce((sum, p) => sum + ((p.user_profiles.burnoutRisk as number) || 0), 0) / profiles.length;
    const avgWorkload = profiles.reduce((sum, p) => sum + ((p.user_profiles.workloadRisk as number) || 0), 0) / profiles.length;
    
    const healthScore = Math.round(100 - (avgBurnout + avgWorkload) / 2);
    
    const workloadScores = profiles.map(p => (p.user_profiles.workloadRisk as number) || 0);
    const workloadVariance = workloadScores.reduce((sum, w) => sum + Math.abs(w - avgWorkload), 0) / workloadScores.length;
    const workloadBalance = Math.round(100 - workloadVariance);
    
    const burnoutRiskLevel = avgBurnout >= 60 ? 'high' : avgBurnout >= 40 ? 'medium' : 'low';
    
    return {
      score: Math.max(0, healthScore),
      workloadBalance: Math.max(0, workloadBalance),
      burnoutRiskLevel
    };
  }
  
  async handleIssueAutonomously(organizationId: string, issueType: string, issueDetail: any): Promise<boolean> {
    switch (issueType) {
      case 'workload_imbalance':
        return this.handleWorkloadImbalanceAutonomously(organizationId, issueDetail);
      
      case 'overdue_tasks':
        return this.handleOverdueTaskAutonomously(organizationId, issueDetail);
      
      default:
        return false;
    }
  }
  
  async handleWorkloadImbalanceAutonomously(organizationId: string, imbalance: any): Promise<boolean> {
    const conversation = await this.startConversation(
      organizationId,
      imbalance.userId,
      'workload_check',
      `Workload Check: You have ${imbalance.taskCount} active tasks`,
      `Hi there! 👋 I noticed you have ${imbalance.taskCount} tasks on your plate right now, which is more than average for the team. How are you feeling about your workload?`,
      undefined,
      [
        { label: 'I\'m managing fine', value: 'i_can_handle' },
        { label: 'I could use some help', value: 'accept_help' },
        { label: 'Let\'s redistribute some tasks', value: 'redistribute_tasks' }
      ]
    );
    
    return true;
  }
  
  async handleOverdueTaskAutonomously(organizationId: string, overdueTask: any): Promise<boolean> {
    if (!overdueTask.assigneeId) return false;
    
    const conversation = await this.startConversation(
      organizationId,
      overdueTask.assigneeId,
      'task_help',
      `Overdue Task: ${overdueTask.taskTitle}`,
      `Hi! I noticed "${overdueTask.taskTitle}" is ${overdueTask.daysOverdue} days past its due date. Is there anything blocking you on this? I'd love to help you get it across the finish line! 🎯`,
      undefined,
      [
        { label: 'I\'m working on it', value: 'i_can_handle' },
        { label: 'I need help with this', value: 'accept_help' },
        { label: 'Please reassign to someone else', value: 'redistribute_tasks' },
        { label: 'Talk to my manager', value: 'escalate_to_manager' }
      ]
    );
    
    return true;
  }
  
  async getConversationsForUser(userId: string) {
    return db
      .select()
      .from(ariaEmployeeEngagements)
      .where(eq(ariaEmployeeEngagements.employeeId, userId))
      .orderBy(desc(ariaEmployeeEngagements.updatedAt));
  }
  
  async getConversationMessages(engagementId: string) {
    return db
      .select()
      .from(ariaEngagementMessages)
      .where(eq(ariaEngagementMessages.engagementId, engagementId))
      .orderBy(ariaEngagementMessages.createdAt);
  }
  
  async getLatestScan(organizationId: string) {
    const [scan] = await db
      .select()
      .from(ariaStabilityScans)
      .where(eq(ariaStabilityScans.organizationId, organizationId))
      .orderBy(desc(ariaStabilityScans.createdAt))
      .limit(1);
    
    return scan;
  }
  
  async getCollaborationInvitations(userId: string) {
    return db
      .select({
        invitation: taskCollaborators,
        task: tasks
      })
      .from(taskCollaborators)
      .innerJoin(tasks, eq(tasks.id, taskCollaborators.taskId))
      .where(
        and(
          eq(taskCollaborators.collaboratorId, userId),
          eq(taskCollaborators.status, 'pending')
        )
      );
  }
  
  async respondToCollaborationInvitation(
    invitationId: string,
    userId: string,
    accepted: boolean,
    responseMessage?: string
  ) {
    const [existingInvitation] = await db
      .select()
      .from(taskCollaborators)
      .where(
        and(
          eq(taskCollaborators.id, invitationId),
          eq(taskCollaborators.collaboratorId, userId)
        )
      )
      .limit(1);
    
    if (!existingInvitation) {
      return { error: 'Invitation not found or you are not the invited collaborator' };
    }
    
    if (existingInvitation.status !== 'pending') {
      return { error: 'This invitation has already been responded to' };
    }
    
    const [updatedInvitation] = await db
      .update(taskCollaborators)
      .set({
        status: accepted ? 'accepted' : 'declined',
        responseMessage,
        respondedAt: new Date(),
        updatedAt: new Date()
      })
      .where(
        and(
          eq(taskCollaborators.id, invitationId),
          eq(taskCollaborators.collaboratorId, userId)
        )
      )
      .returning();
    
    if (!updatedInvitation) {
      return { error: 'Failed to update invitation' };
    }
    
    if (accepted && existingInvitation.taskId) {
      await db
        .update(tasks)
        .set({ 
          assigneeId: userId,
          updatedAt: new Date()
        })
        .where(eq(tasks.id, existingInvitation.taskId));
      
      const [task] = await db
        .select()
        .from(tasks)
        .where(eq(tasks.id, existingInvitation.taskId))
        .limit(1);
      
      notificationEvents.emit('genericNotification', {
        userId: userId,
        title: 'Task Assigned',
        message: `"${task?.title || 'A task'}" has been assigned to you.`,
        type: 'task_assignment'
      });
    }
    
    if (updatedInvitation.invitedByUserId) {
      const [collaborator] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      
      const [task] = existingInvitation.taskId ? await db
        .select()
        .from(tasks)
        .where(eq(tasks.id, existingInvitation.taskId))
        .limit(1) : [null];
      
      notificationEvents.emit('genericNotification', {
        userId: updatedInvitation.invitedByUserId,
        title: accepted ? 'Collaboration Accepted!' : 'Collaboration Declined',
        message: accepted 
          ? `${collaborator?.name || 'A team member'} has accepted and will now handle "${task?.title || 'the task'}".`
          : `${collaborator?.name || 'A team member'} has declined your collaboration request.`,
        type: 'collaboration_response'
      });
    }
    
    return updatedInvitation;
  }
  
  // Execute a smart suggestion - either auto-executed or when manager acknowledges
  async executeSmartSuggestion(
    organizationId: string,
    suggestionType: string,
    title: string,
    affectedUsers: string[],
    specificActions: string[],
    suggestionId?: string
  ): Promise<{ executed: boolean; message: string; interventions?: any[] }> {
    
    const interventions: any[] = [];
    
    try {
      // Idempotency check - skip if we already processed this suggestion recently
      if (suggestionId) {
        const recentIntervention = await db
          .select()
          .from(ariaWorkloadInterventions)
          .where(
            and(
              eq(ariaWorkloadInterventions.organizationId, organizationId),
              eq(ariaWorkloadInterventions.suggestionId, suggestionId),
              sql`${ariaWorkloadInterventions.createdAt} > NOW() - INTERVAL '1 hour'`
            )
          )
          .limit(1);
        
        if (recentIntervention.length > 0) {
          console.log(`[ARIA] Skipping duplicate execution for suggestion ${suggestionId}`);
          return { executed: false, message: 'Already processed this suggestion recently' };
        }
      }
      
      // Log the intervention start
      console.log(`[ARIA] Executing smart suggestion: ${suggestionType} for org ${organizationId}`);
      console.log(`[ARIA] Affected users: ${affectedUsers.length}, Actions: ${specificActions.length}`);
      
      // Handle based on suggestion type
      switch (suggestionType) {
        case 'workload_crisis':
        case 'resource_misallocation':
          // Start conversations with overloaded employees
          for (const userName of affectedUsers) {
            const searchPattern = `%${userName}%`;
            const [user] = await db
              .select()
              .from(users)
              .where(
                and(
                  eq(users.organizationId, organizationId),
                  ilike(users.name, searchPattern)
                )
              )
              .limit(1);
            
            if (user) {
              // Get their current task count
              const taskCountResult = await db
                .select({ count: sql<number>`count(*)::int` })
                .from(tasks)
                .where(
                  and(
                    eq(tasks.assigneeId, user.id),
                    not(eq(tasks.status, 'completed'))
                  )
                );
              
              const taskCount = taskCountResult[0]?.count || 0;
              
              // Start engagement conversation - skip notification since this is auto-executed
              await this.startConversation(
                organizationId,
                user.id,
                'workload_check',
                `Workload Balancing: ${title}`,
                `Hi ${user.name?.split(' ')[0] || 'there'}! 👋 I noticed you have ${taskCount} active tasks and I'd like to help balance things. Would you like me to find team members who could help with some of your tasks?`,
                undefined,
                [
                  { label: 'Yes, please find help', value: 'accept_help' },
                  { label: 'I can manage, thanks', value: 'i_can_handle' },
                  { label: 'Let me pick tasks to share', value: 'redistribute_tasks' }
                ],
                true // Skip notification - suggestion appears in sidebar, no spam
              );
              
              // Record intervention
              const [intervention] = await db
                .insert(ariaWorkloadInterventions)
                .values({
                  organizationId,
                  interventionType: 'workload_conversation',
                  employeeId: user.id,
                  status: 'initiated',
                  triggeredBy: 'smart_suggestion',
                  suggestionId
                })
                .returning();
              
              interventions.push(intervention);
            }
          }
          break;
        
        case 'burnout_risk':
          // For burnout, engage employees directly with wellness check and sick leave option
          for (const userName of affectedUsers) {
            const searchPattern2 = `%${userName}%`;
            const [user] = await db
              .select()
              .from(users)
              .where(
                and(
                  eq(users.organizationId, organizationId),
                  ilike(users.name, searchPattern2)
                )
              )
              .limit(1);
            
            if (user) {
              await this.startConversation(
                organizationId,
                user.id,
                'burnout_check',
                `Wellness Check`,
                `Hey ${user.name?.split(' ')[0] || 'there'}! 💙 Just checking in - how are you doing? I've noticed you've been working hard lately. Is there anything I can help with?`,
                undefined,
                [
                  { label: 'I\'m doing great!', value: 'i_can_handle' },
                  { label: 'I need some rest', value: 'request_sick_leave' },
                  { label: 'Help redistribute my work', value: 'accept_help' },
                  { label: 'Need to talk to manager', value: 'escalate_to_manager' }
                ],
                true // Skip notification - suggestion appears in sidebar, no spam
              );
              
              const [intervention] = await db
                .insert(ariaWorkloadInterventions)
                .values({
                  organizationId,
                  interventionType: 'wellness_check',
                  employeeId: user.id,
                  status: 'initiated',
                  triggeredBy: 'smart_suggestion',
                  suggestionId
                })
                .returning();
              
              interventions.push(intervention);
            }
          }
          break;
        
        case 'efficiency_bottleneck':
          // For efficiency issues, look for tasks that need redistribution
          for (const userName of affectedUsers) {
            const searchPattern3 = `%${userName}%`;
            const [user] = await db
              .select()
              .from(users)
              .where(
                and(
                  eq(users.organizationId, organizationId),
                  ilike(users.name, searchPattern3)
                )
              )
              .limit(1);
            
            if (user) {
              await this.startConversation(
                organizationId,
                user.id,
                'task_help',
                `Task Efficiency Check`,
                `Hi ${user.name?.split(' ')[0] || 'there'}! 🎯 I'm doing a quick efficiency review. Are there any tasks you're blocked on or that could move faster with some help?`,
                undefined,
                [
                  { label: 'All good here', value: 'i_can_handle' },
                  { label: 'Yes, I\'m blocked on something', value: 'accept_help' },
                  { label: 'Could use a teammate', value: 'redistribute_tasks' }
                ],
                true // Skip notification - suggestion appears in sidebar, no spam
              );
              
              const [intervention] = await db
                .insert(ariaWorkloadInterventions)
                .values({
                  organizationId,
                  interventionType: 'workload_conversation',
                  employeeId: user.id,
                  status: 'initiated',
                  triggeredBy: 'smart_suggestion',
                  suggestionId
                })
                .returning();
              
              interventions.push(intervention);
            }
          }
          break;
        
        default:
          return { 
            executed: false, 
            message: `Suggestion type '${suggestionType}' is not handled autonomously by ARIA` 
          };
      }
      
      return {
        executed: true,
        message: `ARIA is now engaging with ${interventions.length} team member(s) to resolve this issue`,
        interventions
      };
      
    } catch (error: any) {
      console.error('[ARIA] Error executing smart suggestion:', error);
      return {
        executed: false,
        message: `Failed to execute: ${error.message}`
      };
    }
  }
  
  // Get workload intervention stats for stability graph
  async getInterventionStats(organizationId: string, days: number = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    // Get interventions grouped by day
    const interventions = await db
      .select({
        date: sql<string>`DATE(${ariaWorkloadInterventions.createdAt})`,
        type: ariaWorkloadInterventions.interventionType,
        status: ariaWorkloadInterventions.status,
        count: sql<number>`count(*)::int`
      })
      .from(ariaWorkloadInterventions)
      .where(
        and(
          eq(ariaWorkloadInterventions.organizationId, organizationId),
          sql`${ariaWorkloadInterventions.createdAt} >= ${startDate}`
        )
      )
      .groupBy(
        sql`DATE(${ariaWorkloadInterventions.createdAt})`,
        ariaWorkloadInterventions.interventionType,
        ariaWorkloadInterventions.status
      )
      .orderBy(sql`DATE(${ariaWorkloadInterventions.createdAt})`);
    
    // Get summary counts
    const summary = await db
      .select({
        total: sql<number>`count(*)::int`,
        completed: sql<number>`count(*) FILTER (WHERE status = 'completed')::int`,
        inProgress: sql<number>`count(*) FILTER (WHERE status = 'in_progress' OR status = 'initiated')::int`,
        declined: sql<number>`count(*) FILTER (WHERE status = 'declined')::int`
      })
      .from(ariaWorkloadInterventions)
      .where(
        and(
          eq(ariaWorkloadInterventions.organizationId, organizationId),
          sql`${ariaWorkloadInterventions.createdAt} >= ${startDate}`
        )
      );
    
    // Get active engagement conversations
    const activeConversations = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(ariaEmployeeEngagements)
      .where(
        and(
          eq(ariaEmployeeEngagements.organizationId, organizationId),
          eq(ariaEmployeeEngagements.status, 'active')
        )
      );
    
    // Get collaboration invitations stats
    const collaborations = await db
      .select({
        pending: sql<number>`count(*) FILTER (WHERE ${taskCollaborators.status} = 'pending')::int`,
        accepted: sql<number>`count(*) FILTER (WHERE ${taskCollaborators.status} = 'accepted')::int`,
        declined: sql<number>`count(*) FILTER (WHERE ${taskCollaborators.status} = 'declined')::int`
      })
      .from(taskCollaborators)
      .innerJoin(tasks, eq(tasks.id, taskCollaborators.taskId))
      .innerJoin(users, eq(tasks.assignerId, users.id))
      .where(eq(users.organizationId, organizationId));
    
    return {
      dailyInterventions: interventions,
      summary: summary[0] || { total: 0, completed: 0, inProgress: 0, declined: 0 },
      activeConversations: activeConversations[0]?.count || 0,
      collaborations: collaborations[0] || { pending: 0, accepted: 0, declined: 0 }
    };
  }
}

export const ariaAutonomyService = new AriaAutonomyService();
