import { routeIntent, IntentType } from "./intentRouter";
import { extractSlots, ExtractedSlots } from "./slotExtractor";
import { requestQueue } from "./requestQueue";
import { ariaCache } from "./cache";
import { executeScheduleMeeting, executeUpdateMeeting, executeCancelMeeting, executeGetMeetings } from "./executors/meetingExecutor";
import { executeCreateTask, executeGetMyTasks, executeReassignTask } from "./executors/taskExecutor";
import { executeSendCrmEmail, executeBroadcastMessage, executeSequentialCrmOutreach, executeSendStaffEmail } from "./executors/messageExecutor";
import { executeQueryEmailHistory, executeQueryLeadInfo } from "./executors/queryExecutor";

export interface AriaContext {
  userId: string;
  organizationId: string;
  userRole: string;
  userName?: string;
  branchId?: string;
  departmentId?: string;
  timezone?: string;
}

export interface AriaPipelineResult {
  success: boolean;
  response: string;
  actionTaken: boolean;
  entityCreated?: { type: string; id: string; name?: string };
  visualData?: any;
  messageType: 'conversation' | 'lookup' | 'action';
  intent: IntentType;
  pipelineUsed: boolean;
  latencyMs: number;
}

const PIPELINE_INTENTS: IntentType[] = [
  'schedule_meeting',
  'update_meeting',
  'cancel_meeting',
  'get_meetings',
  'create_task',
  'get_my_tasks',
  'reassign_task',
  'send_crm_email',
  'send_message',
  'bulk_crm_outreach',
  'broadcast_message',
  'send_staff_email',
  'query_email_history',
  'query_lead_info',
];

export async function processWithPipeline(
  context: AriaContext,
  message: string,
  conversationHistory: any[] = []
): Promise<AriaPipelineResult | null> {
  const startTime = Date.now();
  
  try {
    const routedIntent = await routeIntent(message);
    console.log(`[AriaPipeline] Intent: ${routedIntent.intent} (confidence: ${routedIntent.confidence}, fallback: ${routedIntent.fallbackUsed})`);
    if (routedIntent.reasoning) {
      console.log(`[AriaPipeline] AI Reasoning: ${routedIntent.reasoning}`);
    }
    
    if (!PIPELINE_INTENTS.includes(routedIntent.intent)) {
      console.log(`[AriaPipeline] Intent ${routedIntent.intent} not handled by pipeline, delegating to legacy`);
      return null;
    }
    
    const contextDependentPatterns = [
      /\b(that|the|this)\s+(meeting|task|lead)/i,
      /\bupdate\s+it\b/i,
      /\bchange\s+it\b/i,
      /\breschedule\s+it\b/i,
      /\bcancel\s+it\b/i,
    ];
    
    const needsContext = contextDependentPatterns.some(pattern => pattern.test(message));
    const hasContext = conversationHistory && conversationHistory.length > 0;
    
    if (needsContext && !hasContext && routedIntent.intent !== 'query_email_history' && routedIntent.intent !== 'query_lead_info') {
      console.log(`[AriaPipeline] Context-dependent request without history, delegating to legacy`);
      return null;
    }
    
    let contextMeetingId: string | undefined;
    let contextTaskId: string | undefined;
    
    if (needsContext && hasContext) {
      for (let i = conversationHistory.length - 1; i >= 0 && i >= conversationHistory.length - 5; i--) {
        const msg = conversationHistory[i];
        if (msg.entityCreated?.type === 'meeting') {
          contextMeetingId = msg.entityCreated.id;
          break;
        }
        if (msg.entityCreated?.type === 'task') {
          contextTaskId = msg.entityCreated.id;
          break;
        }
      }
      
      if (!contextMeetingId && !contextTaskId && routedIntent.intent !== 'query_email_history' && routedIntent.intent !== 'query_lead_info') {
        console.log(`[AriaPipeline] No entity found in context, delegating to legacy`);
        return null;
      }
    }
    
    const slots = await extractSlots(message, routedIntent.intent, context.timezone);
    
    if (contextMeetingId) (slots as any).contextMeetingId = contextMeetingId;
    if (contextTaskId) (slots as any).contextTaskId = contextTaskId;
    
    if (routedIntent.extractedEntities?.personName) {
      (slots as any).personName = routedIntent.extractedEntities.personName;
    }
    
    console.log(`[AriaPipeline] Slots extracted:`, Object.keys(slots).filter(k => k !== 'rawMessage'));
    
    let result;
    
    switch (routedIntent.intent) {
      case 'schedule_meeting':
        result = await executeScheduleMeeting(context, slots);
        break;
      case 'update_meeting':
        result = await executeUpdateMeeting(context, slots);
        break;
      case 'cancel_meeting':
        result = await executeCancelMeeting(context, slots);
        break;
      case 'get_meetings':
        result = await executeGetMeetings(context, slots);
        break;
      case 'create_task':
        result = await executeCreateTask(context, slots);
        break;
      case 'get_my_tasks':
        result = await executeGetMyTasks(context, slots);
        break;
      case 'reassign_task':
        result = await executeReassignTask(context, slots);
        break;
      case 'send_crm_email':
      case 'send_message':
        result = await executeSendCrmEmail(context, slots);
        break;
      case 'bulk_crm_outreach':
        result = await executeSequentialCrmOutreach(context, slots);
        break;
      case 'broadcast_message':
        result = await executeBroadcastMessage(context, slots);
        break;
      case 'send_staff_email':
        result = await executeSendStaffEmail(context, slots);
        break;
      case 'query_email_history':
        result = await executeQueryEmailHistory(context, slots);
        break;
      case 'query_lead_info':
        result = await executeQueryLeadInfo(context, slots);
        break;
      default:
        return null;
    }
    
    const latencyMs = Date.now() - startTime;
    console.log(`[AriaPipeline] Completed in ${latencyMs}ms`);
    
    const nonActionIntents: IntentType[] = ['get_my_tasks', 'get_meetings', 'query_email_history', 'query_lead_info'];
    
    return {
      success: result.success,
      response: result.message,
      actionTaken: result.success && !nonActionIntents.includes(routedIntent.intent),
      entityCreated: result.entityCreated,
      visualData: result.visualData,
      messageType: getMessageType(routedIntent.intent),
      intent: routedIntent.intent,
      pipelineUsed: true,
      latencyMs,
    };
    
  } catch (error) {
    console.error('[AriaPipeline] Error:', error);
    return null;
  }
}

export async function processWithQueue(
  context: AriaContext,
  message: string,
  conversationHistory: any[] = []
): Promise<AriaPipelineResult | null> {
  return requestQueue.enqueue(context.userId, () => 
    processWithPipeline(context, message, conversationHistory)
  );
}

function getMessageType(intent: IntentType): 'conversation' | 'lookup' | 'action' {
  const lookupIntents: IntentType[] = ['get_my_tasks', 'get_meetings', 'get_leads', 'get_team_stats', 'query_email_history', 'query_lead_info'];
  const actionIntents: IntentType[] = ['schedule_meeting', 'create_task', 'create_lead', 'send_message', 'reassign_task', 'update_meeting', 'cancel_meeting', 'add_user', 'bulk_crm_outreach', 'send_crm_email', 'broadcast_message', 'send_staff_email'];
  
  if (lookupIntents.includes(intent)) return 'lookup';
  if (actionIntents.includes(intent)) return 'action';
  return 'conversation';
}

export { ariaCache } from "./cache";
export { requestQueue } from "./requestQueue";
export { routeIntent } from "./intentRouter";
export { extractSlots } from "./slotExtractor";
