import OpenAI from "openai";

const INTENT_TYPES = [
  'schedule_meeting',
  'create_task',
  'get_my_tasks',
  'get_team_stats',
  'get_critical_issues',
  'generate_report',
  'send_message',
  'broadcast_message',
  'send_crm_email',
  'bulk_crm_outreach',
  'send_staff_email',
  'create_lead',
  'get_leads',
  'reassign_task',
  'add_user',
  'set_reminder',
  'get_meetings',
  'update_meeting',
  'cancel_meeting',
  'get_time_off',
  'search_knowledge_base',
  'query_email_history',
  'query_lead_info',
  'general_chat',
] as const;

export type IntentType = typeof INTENT_TYPES[number];

export interface RoutedIntent {
  intent: IntentType;
  confidence: number;
  fallbackUsed: boolean;
  reasoning?: string;
  extractedEntities?: {
    personName?: string;
    isQuestion?: boolean;
    isAction?: boolean;
  };
}

let openai: OpenAI | null = null;

function getOpenAI(): OpenAI | null {
  if (!process.env.OPENAI_API_KEY) return null;
  if (!openai) {
    openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openai;
}

export async function routeIntent(message: string): Promise<RoutedIntent> {
  const client = getOpenAI();
  if (client) {
    try {
      const aiResult = await classifyWithAI(client, message);
      console.log(`[IntentRouter] AI reasoning: ${aiResult.reasoning || 'none'}`);
      console.log(`[IntentRouter] AI result: ${aiResult.intent} (confidence: ${aiResult.confidence}), entities: ${JSON.stringify(aiResult.extractedEntities || {})}`);
      return { ...aiResult, fallbackUsed: false };
    } catch (error) {
      console.error('[IntentRouter] AI classification failed, using keyword fallback:', error);
    }
  }

  const keywordMatch = matchKeywords(message);
  if (keywordMatch) {
    console.log(`[IntentRouter] Keyword fallback: ${keywordMatch.intent} (${keywordMatch.confidence})`);
    return { ...keywordMatch, fallbackUsed: true };
  }

  console.log('[IntentRouter] Defaulting to general_chat');
  return { intent: 'general_chat', confidence: 0.5, fallbackUsed: true };
}

const KEYWORD_PATTERNS: Partial<Record<IntentType, RegExp[]>> = {
  schedule_meeting: [
    /\b(schedule|book|set up|arrange|plan)\s*(a\s*)?(meeting|call|sync|session)/i,
    /\bmeeting\s*(with|for|at|on|tomorrow|today|next)/i,
  ],
  create_task: [
    /\b(create|add|make|new)\s*(a\s*)?(task|todo|to-do|assignment)/i,
    /\bassign\s*(a\s*)?(task|work)/i,
  ],
  get_my_tasks: [
    /\b(my|show\s*my|what\s*are\s*my)\s*(tasks|todos|to-dos|assignments)/i,
  ],
  get_meetings: [
    /\b(my|show|what|upcoming)\s*(meetings|calendar|schedule)/i,
  ],
  cancel_meeting: [
    /\b(cancel|delete|remove)\s*(the\s*)?(meeting|call)/i,
  ],
  update_meeting: [
    /\b(reschedule|move|change|update|postpone)\s*(the\s*)?(meeting|call)/i,
  ],
  send_message: [
    /\bsend\s*(a\s*)?(message|note|email)\s+to\s+\w+/i,
    /\b(message|tell|notify)\s+\w+\s+(that|about|to)/i,
  ],
  send_crm_email: [
    /\b(send|email)\s*(a\s*)?(email|message)\s*(to)\s*(the\s*)?(lead|client|prospect)\b/i,
    /\bfollow\s*up\s*(with|on)\s*(the\s*)?(lead|client|prospect)\b/i,
  ],
  bulk_crm_outreach: [
    /\b(send|email)\s*(personalized\s*)?(emails?)?\s*(to\s*)?(all|my|cold|hot)?\s*(leads|clients|prospects|customers)/i,
    /\bbulk\s*(email|outreach)/i,
  ],
  broadcast_message: [
    /\b(broadcast|announce|tell\s*everyone|inform\s*(the\s*)?team)/i,
  ],
  send_staff_email: [
    /\b(send|email|write)\s*(an?\s*)?(email|message)\s*to\s*(the\s*)?(hr|finance|admin|manager|director|staff|employee|team\s*member)/i,
    /\bemail\s*(the\s*)?(hr|finance|admin|team|staff)\b/i,
    /\b(send|write)\s*(to)\s*(hr|finance)\b/i,
  ],
  create_lead: [
    /\b(add|create|new)\s*(a\s*)?(lead|prospect|client|contact)/i,
  ],
  get_leads: [
    /\b(my|show|list|get)\s*(crm\s*)?(leads|prospects|clients|pipeline)/i,
  ],
  reassign_task: [
    /\b(reassign|transfer|move|give)\s*(the\s*)?(task|work)/i,
  ],
  add_user: [
    /\b(add|create|invite|onboard)\s*(a\s*)?(new\s*)?(user|member|employee|team\s*member)/i,
  ],
  set_reminder: [
    /\b(remind|reminder|set\s*reminder)\b/i,
    /\bremind\s*me/i,
  ],
};

function matchKeywords(message: string): { intent: IntentType; confidence: number } | null {
  const normalizedMessage = message.toLowerCase().trim();
  
  for (const [intent, patterns] of Object.entries(KEYWORD_PATTERNS)) {
    if (!patterns) continue;
    for (const pattern of patterns) {
      if (pattern.test(normalizedMessage)) {
        return { intent: intent as IntentType, confidence: 0.7 };
      }
    }
  }
  
  return null;
}

async function classifyWithAI(client: OpenAI, message: string): Promise<{
  intent: IntentType;
  confidence: number;
  reasoning?: string;
  extractedEntities?: { personName?: string; isQuestion?: boolean; isAction?: boolean };
}> {
  const response = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: `You are a reasoning-first intent classifier for a real estate CRM virtual manager called Amani. Your job is to THINK carefully about what the user wants before classifying.

STEP 1 - REASON: Think about what the user is really asking. Is this a question? Is this a request to do something? Who or what are they referring to?

STEP 2 - EXTRACT ENTITIES: If the user mentions a person's name, extract it. The name could be a CRM lead, a client, or a team member - you don't need to resolve which, just extract the name.

STEP 3 - CLASSIFY: Based on your reasoning, pick the most appropriate intent.

Return JSON:
{
  "reasoning": "Brief explanation of what the user wants and why you chose this intent",
  "intent": "<intent_type>",
  "confidence": 0.0-1.0,
  "person_name": "<extracted name or null>",
  "is_question": true/false,
  "is_action": true/false
}

INTENT TYPES:
- schedule_meeting: User wants to BOOK/SCHEDULE a meeting or call
- create_task: User wants to CREATE or ASSIGN a task
- get_my_tasks: User wants to SEE their own tasks
- get_team_stats: User asks about team performance/stats
- get_critical_issues: User asks what needs attention or what issues exist
- generate_report: User wants a report generated
- send_message: User explicitly wants to SEND/COMPOSE a NEW message or email to a specific person. Clear action intent like "email John about X", "send a message to Ahmed", "write to Sara".
- broadcast_message: User wants to announce something to the whole team
- send_crm_email: User wants to send an email to a CRM lead specifically. Clear sending intent.
- bulk_crm_outreach: User wants to send emails to MULTIPLE leads/clients at once
- create_lead: User wants to ADD a new lead/prospect/client to CRM
- get_leads: User wants to VIEW/LIST their CRM leads or pipeline
- reassign_task: User wants to MOVE a task to someone else
- add_user: User wants to ADD a new team member
- set_reminder: User wants to set a reminder
- get_meetings: User wants to VIEW their meetings/calendar/schedule
- update_meeting: User wants to CHANGE/RESCHEDULE a meeting
- cancel_meeting: User wants to CANCEL a meeting
- get_time_off: User asks about time off/vacation/leave
- search_knowledge_base: User asks about company policies/info
- query_email_history: User is ASKING ABOUT past email conversations. They want to KNOW what was sent, received, discussed, proposed. This includes any question about past communications with a person. Examples: "do you remember what we sent to Ivan?", "what did the client say?", "check my emails with Sara", "what was discussed with Ahmed?", "did Ivan reply?", "what's the latest with John's email?". Key signal: the user is asking a QUESTION about past communications, NOT requesting to send something new.
- query_lead_info: User is asking for INFORMATION about a specific lead/client/deal - their status, background, preferences, history, or any details. Examples: "tell me about Ivan", "what do we know about this client?", "what's the status of the deal with Ahmed?", "brief me on the lead".
- send_staff_email: User wants to send an email to an internal staff member or a department (e.g. HR, Finance, a colleague by name or role). Distinct from send_crm_email (which is for external leads/clients).
- general_chat: Greetings, general conversation, personal questions, or anything that doesn't fit above.

CRITICAL REASONING RULES:
1. QUESTIONS vs ACTIONS: "Do you remember what we sent to Ivan?" is a QUESTION about email history (query_email_history), NOT a request to send something. Think: is the user asking me to DO something, or asking me to TELL them something?
2. PERSON NAMES: When someone mentions a name like "Ivan", "Ahmed", "Sara" - that person could be a lead, a client, OR a team member. Extract the name so the system can look them up. Don't assume they're a lead just because CRM exists.
3. MEMORY/RECALL: "Do you remember...", "What did we...", "Have we...", "Did you..." - these are ALL questions about past activity, usually query_email_history or query_lead_info.
4. SENDING vs ASKING: "Send John an email" = send_message (ACTION). "What did we send John?" = query_email_history (QUESTION). "How is John's deal going?" = query_lead_info (QUESTION).
5. AMBIGUOUS NAMES: If a user just says a name with a question ("what about Ivan?", "any updates on Sara?"), classify based on context - it's likely query_lead_info or query_email_history.
6. FOLLOW UP vs QUERY: "Follow up with the client" = send_crm_email (action to send). "What's the follow up status with the client?" = query_email_history (question).
7. NATURAL CONVERSATION: People don't always use formal language. "hey what did we tell that guy Ivan?" = query_email_history. "Ivan - did he get back to us?" = query_email_history.`
      },
      { role: "user", content: message }
    ],
    temperature: 0.1,
    max_tokens: 200,
    response_format: { type: "json_object" }
  });

  const result = JSON.parse(response.choices[0].message.content || '{}');
  
  return {
    intent: (INTENT_TYPES.includes(result.intent) ? result.intent : 'general_chat') as IntentType,
    confidence: typeof result.confidence === 'number' ? result.confidence : 0.7,
    reasoning: result.reasoning || undefined,
    extractedEntities: {
      personName: result.person_name || undefined,
      isQuestion: result.is_question || false,
      isAction: result.is_action || false,
    }
  };
}
