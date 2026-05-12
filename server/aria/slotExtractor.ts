import OpenAI from "openai";
import { parse, addDays, addWeeks, nextMonday, nextTuesday, nextWednesday, nextThursday, nextFriday, setHours, setMinutes } from "date-fns";

export interface ExtractedSlots {
  // Common slots
  personName?: string;
  personNames?: string[];
  date?: Date;
  time?: string;
  
  // Task-specific
  taskTitle?: string;
  taskDescription?: string;
  priority?: 'Low' | 'Medium' | 'High' | 'Critical';
  assignee?: string;
  
  // Meeting-specific
  meetingTitle?: string;
  attendees?: string[];
  duration?: number; // minutes
  externalGuestName?: string; // Name for external guest (when email is provided)
  
  // Lead-specific
  leadName?: string;
  company?: string;
  email?: string;
  phone?: string;
  
  // Message-specific
  recipient?: string;
  messageContent?: string;
  
  // Report-specific
  reportType?: string;
  scope?: string;
  employeeName?: string;
  
  // Raw
  rawMessage: string;
}

let openai: OpenAI | null = null;

function getOpenAI(): OpenAI | null {
  if (!process.env.OPENAI_API_KEY) return null;
  if (!openai) {
    openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openai;
}

export async function extractSlots(message: string, intentType: string, userTimezone?: string): Promise<ExtractedSlots> {
  const slots: ExtractedSlots = { rawMessage: message };
  
  // Always try regex extraction first (fast, no cost)
  const regexSlots = extractWithRegex(message, intentType);
  Object.assign(slots, regexSlots);
  
  // For complex intents, use AI to fill gaps
  const complexIntents = ['schedule_meeting', 'create_task', 'create_lead', 'generate_report', 'broadcast_message', 'send_crm_email', 'send_message', 'bulk_crm_outreach'];
  
  if (complexIntents.includes(intentType)) {
    const client = getOpenAI();
    if (client) {
      try {
        const aiSlots = await extractWithAI(client, message, intentType, userTimezone);
        const aiOverrideIntents = ['send_message', 'schedule_meeting'];
        for (const [key, value] of Object.entries(aiSlots)) {
          if (value !== undefined && value !== null) {
            if (aiOverrideIntents.includes(intentType) || !(key in slots)) {
              (slots as any)[key] = value;
            }
          }
        }
      } catch (error) {
        console.error('[SlotExtractor] AI extraction failed:', error);
      }
    }
  }
  
  return slots;
}

function extractWithRegex(message: string, intentType: string): Partial<ExtractedSlots> {
  const slots: Partial<ExtractedSlots> = {};
  const lowerMessage = message.toLowerCase();
  
  // Extract date/time patterns
  const dateResult = parseNaturalDate(message);
  if (dateResult) {
    slots.date = dateResult;
  }
  
  // Extract time patterns - require am/pm for standalone numbers, or colon/dot separator for 24h format
  const timePatterns = [
    /\b(\d{1,2})\s*:\s*(\d{2})\s*(am|pm|AM|PM)?\b/,
    /\b(\d{1,2})\s*\.\s*(\d{2})\s*(am|pm|AM|PM)?\b/,
    /\b(\d{1,2})\s*(am|pm|AM|PM)\b/,
  ];
  
  for (const pattern of timePatterns) {
    const timeMatch = message.match(pattern);
    if (timeMatch) {
      let hour = parseInt(timeMatch[1]);
      const hasMinutesGroup = timeMatch[2] && /^\d+$/.test(timeMatch[2]);
      const minutes = hasMinutesGroup ? parseInt(timeMatch[2]) : 0;
      const period = (hasMinutesGroup ? timeMatch[3] : timeMatch[2])?.toLowerCase();
      
      if (period === 'pm' && hour < 12) hour += 12;
      if (period === 'am' && hour === 12) hour = 0;
      
      slots.time = `${hour.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
      break;
    }
  }
  
  // Extract priority
  if (/\b(urgent|critical|asap|immediately)\b/i.test(message)) {
    slots.priority = 'Critical';
  } else if (/\b(high\s*priority|important)\b/i.test(message)) {
    slots.priority = 'High';
  } else if (/\b(low\s*priority|when\s*you\s*can|no\s*rush)\b/i.test(message)) {
    slots.priority = 'Low';
  }
  
  // Extract duration (for meetings)
  const durationMatch = message.match(/(\d+)\s*(hour|hr|minute|min)/i);
  if (durationMatch) {
    const value = parseInt(durationMatch[1]);
    const unit = durationMatch[2].toLowerCase();
    slots.duration = unit.startsWith('hour') || unit.startsWith('hr') ? value * 60 : value;
  }
  
  // Extract email pattern
  const emailMatch = message.match(/\b[\w.-]+@[\w.-]+\.\w+\b/);
  if (emailMatch) {
    slots.email = emailMatch[0];
  }
  
  // Extract phone pattern
  const phoneMatch = message.match(/\b[\d\s\-+()]{10,}\b/);
  if (phoneMatch) {
    slots.phone = phoneMatch[0].replace(/\s+/g, '');
  }
  
  // Intent-specific extractions
  if (intentType === 'schedule_meeting') {
    // Extract "with [name]" pattern
    const withMatch = message.match(/\bwith\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
    if (withMatch) {
      slots.attendees = [withMatch[1]];
    }
  }
  
  if (intentType === 'send_message') {
    const recipientMatch = message.match(/\b(?:tell|message|notify|send\s*(?:a\s*)?(?:message|email|mail)\s*(?:and\s*\w+\s*)*\s*to)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/i);
    if (recipientMatch) {
      slots.recipient = recipientMatch[1];
    }
    if (!slots.recipient) {
      const toMatch = message.match(/\bto\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/);
      if (toMatch) {
        slots.recipient = toMatch[1];
      }
    }
  }
  
  if (intentType === 'generate_report') {
    // Extract report type
    if (/performance/i.test(message)) slots.reportType = 'performance';
    else if (/workload/i.test(message)) slots.reportType = 'workload';
    else if (/pipeline|sales|revenue/i.test(message)) slots.reportType = 'pipeline';
    else if (/trend/i.test(message)) slots.reportType = 'trends';
    else if (/issue|problem/i.test(message)) slots.reportType = 'issues';
    
    // Extract scope
    if (/team|department/i.test(message)) slots.scope = 'team';
    else if (/branch/i.test(message)) slots.scope = 'branch';
    else if (/organization|company|org-wide/i.test(message)) slots.scope = 'organization';
    
    // Extract employee name for individual reports
    const forMatch = message.match(/\bfor\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
    if (forMatch) {
      slots.employeeName = forMatch[1];
      slots.scope = 'individual';
    }
  }
  
  return slots;
}

function parseNaturalDate(message: string): Date | undefined {
  const lowerMessage = message.toLowerCase();
  const now = new Date();
  
  // Today
  if (/\btoday\b/.test(lowerMessage)) {
    return now;
  }
  
  // Tomorrow
  if (/\btomorrow\b/.test(lowerMessage)) {
    return addDays(now, 1);
  }
  
  // Day after tomorrow
  if (/\bday\s*after\s*tomorrow\b/.test(lowerMessage)) {
    return addDays(now, 2);
  }
  
  // Next week
  if (/\bnext\s*week\b/.test(lowerMessage)) {
    return addWeeks(now, 1);
  }
  
  // Specific weekdays
  if (/\b(next\s*)?monday\b/.test(lowerMessage)) return nextMonday(now);
  if (/\b(next\s*)?tuesday\b/.test(lowerMessage)) return nextTuesday(now);
  if (/\b(next\s*)?wednesday\b/.test(lowerMessage)) return nextWednesday(now);
  if (/\b(next\s*)?thursday\b/.test(lowerMessage)) return nextThursday(now);
  if (/\b(next\s*)?friday\b/.test(lowerMessage)) return nextFriday(now);
  
  // In X days
  const inDaysMatch = lowerMessage.match(/\bin\s*(\d+)\s*days?\b/);
  if (inDaysMatch) {
    return addDays(now, parseInt(inDaysMatch[1]));
  }
  
  // Specific date formats (MM/DD, DD/MM, etc.)
  const dateMatch = message.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/);
  if (dateMatch) {
    const [_, first, second, year] = dateMatch;
    const month = parseInt(first);
    const day = parseInt(second);
    const fullYear = year ? (year.length === 2 ? 2000 + parseInt(year) : parseInt(year)) : now.getFullYear();
    return new Date(fullYear, month - 1, day);
  }
  
  return undefined;
}

async function extractWithAI(
  client: OpenAI, 
  message: string, 
  intentType: string,
  userTimezone?: string
): Promise<Partial<ExtractedSlots>> {
  const today = new Date().toISOString().split('T')[0];
  
  const promptByIntent: Record<string, string> = {
    schedule_meeting: `Extract meeting details. Return JSON:
{"meetingTitle": "title", "attendees": ["name1", "name2"], "date": "YYYY-MM-DD", "time": "HH:MM", "duration": minutes, "email": "guest@email.com if external email provided", "externalGuestName": "name of external guest if mentioned"}
Today is ${today}. If user provides an email for an external guest, extract the email and their name if mentioned (e.g. "his name is X" means externalGuestName is X).`,
    
    create_task: `Extract task details. Return JSON:
{"taskTitle": "title", "assignee": "name or SELF or AUTO", "date": "YYYY-MM-DD", "priority": "Low/Medium/High/Critical"}
Today is ${today}. SELF means assign to user. AUTO means auto-assign.`,
    
    create_lead: `Extract lead/prospect details. Return JSON:
{"leadName": "name", "company": "company", "email": "email", "phone": "phone"}`,
    
    generate_report: `Extract report details. Return JSON:
{"reportType": "performance/workload/pipeline/trends/issues", "scope": "individual/team/branch/organization", "employeeName": "name if individual"}`,
    
    broadcast_message: `Extract broadcast details. Return JSON:
{"message": "the message/announcement content", "target": "everyone/managers/employees/branch/department", "priority": "normal/important/urgent", "branchName": "if branch", "departmentName": "if department"}`,
    
    send_message: `Extract the recipient name from this message request. The user wants to send an email/message to a CRM lead or client. Return JSON:
{"recipient": "the person's full name only - no extra words", "subject": "email subject if explicitly provided", "body": "email content if explicitly provided"}
IMPORTANT: "recipient" must be ONLY the person's name (e.g. "John Smith"), not phrases around it.`,

    send_crm_email: `Extract email details for CRM lead/client. Return JSON:
{"recipient": "client/lead name", "subject": "email subject if provided", "body": "email content if provided", "client_name": "client name"}`,
    
    bulk_crm_outreach: `Extract bulk email outreach details. Return JSON:
{"filter": "all/cold/hot/my leads/inactive", "purpose": "the goal/purpose of the outreach emails"}`
  };
  
  const prompt = promptByIntent[intentType] || 'Extract key entities as JSON.';
  
  const response = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: prompt },
      { role: "user", content: message }
    ],
    temperature: 0.1,
    max_tokens: 150,
    response_format: { type: "json_object" }
  });
  
  try {
    const result = JSON.parse(response.choices[0].message.content || '{}');
    
    // Convert date string to Date object
    if (result.date && typeof result.date === 'string') {
      result.date = new Date(result.date);
    }
    
    return result;
  } catch {
    return {};
  }
}
