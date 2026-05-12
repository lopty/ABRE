import { EventEmitter } from "events";

export const notificationEvents = new EventEmitter();
export const bulkEmailProgressEvents = new EventEmitter();

export interface BulkEmailProgressData {
  sessionId: string;
  userId: string;
  organizationId: string;
  leadIndex: number;
  totalLeads: number;
  leadName: string;
  step: 'starting' | 'reading_profile' | 'viewing_conversation' | 'checking_workboard' | 'understanding_stage' | 'crafting_email' | 'sending' | 'sent' | 'failed' | 'waiting' | 'completed';
  stepMessage: string;
  error?: string;
}

export interface ApprovalNotificationData {
  organizationId: string;
  approvalId: string;
  requestedForId: string;
  title: string;
  description: string;
  urgency: string;
  requestType: string;
}

export interface TaskNotificationData {
  organizationId: string;
  assigneeId: string;
  title: string;
  priority: string;
  dueDate: string;
  assignerName: string;
}

export interface MeetingNotificationData {
  organizationId: string;
  attendeeId: string;
  title: string;
  startTime: string;
  description: string;
  organizerName: string;
}

export interface LeadNotificationData {
  organizationId: string;
  leadId: string;
  companyName: string;
  contactName: string;
  assignedToId?: string;
  createdByName: string;
  value?: number;
}

export interface ComplaintNotificationData {
  organizationId: string;
  complaintId: string;
  subject: string;
  severity: string;
  submitterName: string;
  isAnonymous: boolean;
}

export interface FeedbackNotificationData {
  organizationId: string;
  feedbackId: string;
  subject: string;
  submitterName?: string;
  isAnonymous: boolean;
}

export interface TaskStatusChangeData {
  organizationId: string;
  taskId: string;
  taskTitle: string;
  oldStatus: string;
  newStatus: string;
  assigneeId: string;
  assigneeName: string;
  managerId: string;
}

export interface BurnoutNotificationData {
  organizationId: string;
  managerId: string;
  employeeName: string;
  riskLevel: string;
  indicators: string[];
}

export interface AnnouncementNotificationData {
  organizationId: string;
  recipientId: string;
  senderName: string;
  message: string;
  priority: string;
  targetDescription: string;
}

export interface GenericNotificationData {
  userId: string;
  organizationId?: string;
  title: string;
  message: string;
  type: string;
  actionUrl?: string;
  metadata?: {
    taskId?: string;
    taskTitle?: string;
    leadId?: string;
    leadName?: string;
    colleagueId?: string;
    colleagueName?: string;
    actionType?: string;
    [key: string]: any;
  };
}

export const NOTIFICATION_EVENTS = {
  APPROVAL_CREATED: 'approval:created',
  TASK_ASSIGNED: 'task:assigned',
  TASK_STATUS_CHANGED: 'task:status_changed',
  MEETING_SCHEDULED: 'meeting:scheduled',
  BURNOUT_DETECTED: 'burnout:detected',
  ANNOUNCEMENT: 'announcement:sent',
  LEAD_CREATED: 'lead:created',
  COMPLAINT_CREATED: 'complaint:created',
  FEEDBACK_RECEIVED: 'feedback:received',
  GENERIC: 'genericNotification'
} as const;
