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

export interface MaintenanceNotificationData {
  organizationId: string;
  ticketId: string;
  title: string;
  priority: string;
  ticketType: string;
  createdByName: string;
  assignedUserId?: string;
  propertyOrVehicleName?: string;
  status?: string;
}

export interface DealStageNotificationData {
  organizationId: string;
  dealId: string;
  dealTitle: string;
  fromStage: string;
  toStage: string;
  assignedUserId?: string;
  changedByName: string;
  dealValue?: string;
}

export interface CommissionNotificationData {
  organizationId: string;
  commissionId: string;
  dealId: string;
  dealTitle?: string;
  totalCommission: string;
  agentShare?: string;
  status: string;
  recordedByName: string;
}

export interface LeaveRequestNotificationData {
  organizationId: string;
  requestId: string;
  employeeId: string;
  employeeName: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  status?: string;
  reviewerName?: string;
}

export interface DocumentExpiryNotificationData {
  organizationId: string;
  userId: string;
  documentType: string;
  expiryDate: string;
  daysUntil: number;
  userName: string;
}

export interface PropertyExpiryNotificationData {
  organizationId: string;
  propertyId: string;
  propertyTitle: string;
  expiryType: 'contract' | 'cheque';
  expiryDate: string;
  daysUntil: number;
  amount?: string;
  chequeNumber?: string;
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
    scheduleKey?: string;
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
  MAINTENANCE_CREATED: 'maintenance:created',
  MAINTENANCE_ASSIGNED: 'maintenance:assigned',
  MAINTENANCE_STATUS_CHANGED: 'maintenance:status_changed',
  DEAL_STAGE_CHANGED: 'deal:stage_changed',
  COMMISSION_CREATED: 'commission:created',
  LEAVE_REQUESTED: 'leave:requested',
  LEAVE_STATUS_CHANGED: 'leave:status_changed',
  DOCUMENT_EXPIRING: 'document:expiring',
  PROPERTY_EXPIRING: 'property:expiring',
  GENERIC: 'genericNotification',
} as const;

// Notification categories
export const NOTIFICATION_CATEGORIES = {
  WORK_ASSIGNMENT: 'work_assignment',
  TASK_UPDATE: 'task_update',
  ANNOUNCEMENT: 'announcement',
  SYSTEM: 'system',
  HR_ALERT: 'hr_alert',
  FINANCE_ALERT: 'finance_alert',
  MAINTENANCE_ALERT: 'maintenance_alert',
  LEAD_ALERT: 'lead_alert',
  DEAL_ALERT: 'deal_alert',
  PROPERTY_ALERT: 'property_alert',
} as const;

export type NotificationCategory = typeof NOTIFICATION_CATEGORIES[keyof typeof NOTIFICATION_CATEGORIES];

export const CATEGORY_LABELS: Record<string, string> = {
  work_assignment: 'Work Assignments',
  task_update: 'Task Updates',
  announcement: 'Announcements',
  system: 'System',
  hr_alert: 'HR Alerts',
  finance_alert: 'Finance',
  maintenance_alert: 'Maintenance',
  lead_alert: 'Leads',
  deal_alert: 'Deals',
  property_alert: 'Property Alerts',
};

// Default categories each role receives
export const ROLE_DEFAULT_CATEGORIES: Record<string, string[]> = {
  'Admin': Object.values(NOTIFICATION_CATEGORIES),
  'Organization Owner': Object.values(NOTIFICATION_CATEGORIES),
  'Branch Manager': ['work_assignment', 'task_update', 'announcement', 'system', 'hr_alert', 'maintenance_alert', 'lead_alert', 'deal_alert', 'property_alert'],
  'HR Manager': ['work_assignment', 'task_update', 'announcement', 'system', 'hr_alert'],
  'Finance Manager': ['work_assignment', 'task_update', 'announcement', 'system', 'finance_alert', 'deal_alert', 'property_alert'],
  'Coordinator': ['work_assignment', 'task_update', 'announcement', 'system', 'maintenance_alert', 'lead_alert'],
  'Employee': ['work_assignment', 'task_update', 'announcement', 'system'],
  'Intern': ['work_assignment', 'task_update', 'announcement'],
};
