import { format } from "date-fns";

export interface ResponseContext {
  userName?: string;
  entityName?: string;
  entityType?: string;
  date?: Date;
  time?: string;
  attendees?: string[];
  additionalInfo?: Record<string, any>;
}

export const ResponseTemplates = {
  // Meeting responses
  meetingScheduled: (ctx: ResponseContext) => {
    const dateStr = ctx.date ? format(ctx.date, 'EEEE, MMMM do') : 'the scheduled date';
    const timeStr = ctx.time || '';
    const attendeeList = ctx.attendees?.join(', ') || 'attendees';
    return `Meeting "${ctx.entityName}" scheduled for ${dateStr}${timeStr ? ` at ${timeStr}` : ''} with ${attendeeList}. I've sent calendar invites to all attendees.`;
  },

  meetingUpdated: (ctx: ResponseContext) => {
    const dateStr = ctx.date ? format(ctx.date, 'EEEE, MMMM do') : '';
    return `Meeting "${ctx.entityName}" has been rescheduled${dateStr ? ` to ${dateStr}` : ''}${ctx.time ? ` at ${ctx.time}` : ''}. All attendees have been notified.`;
  },

  meetingCancelled: (ctx: ResponseContext) => {
    return `Meeting "${ctx.entityName}" has been cancelled. All attendees have been notified.`;
  },

  meetingNotFound: (ctx: ResponseContext) => {
    return `I couldn't find a meeting matching "${ctx.entityName}". Could you provide more details about which meeting you mean?`;
  },

  // Task responses
  taskCreated: (ctx: ResponseContext) => {
    const assignee = ctx.additionalInfo?.assignee || 'the assignee';
    const dueDate = ctx.date ? format(ctx.date, 'MMMM do') : '';
    return `Task "${ctx.entityName}" created${assignee !== 'you' ? ` and assigned to ${assignee}` : ''}${dueDate ? `, due ${dueDate}` : ''}. ${assignee !== 'you' ? "They've been notified." : ''}`;
  },

  taskReassigned: (ctx: ResponseContext) => {
    const newAssignee = ctx.additionalInfo?.newAssignee || 'the new assignee';
    return `Task "${ctx.entityName}" has been reassigned to ${newAssignee}. They've been notified.`;
  },

  taskNotFound: (ctx: ResponseContext) => {
    return `I couldn't find a task matching "${ctx.entityName}". Could you provide more details?`;
  },

  // Lead responses
  leadCreated: (ctx: ResponseContext) => {
    const company = ctx.additionalInfo?.company ? ` from ${ctx.additionalInfo.company}` : '';
    return `New lead "${ctx.entityName}"${company} has been added to your CRM.`;
  },

  // Message responses
  messageSent: (ctx: ResponseContext) => {
    return `Message sent to ${ctx.entityName}. They'll receive it via their preferred notification channel.`;
  },

  broadcastSent: (ctx: ResponseContext) => {
    const count = ctx.additionalInfo?.recipientCount || 0;
    return `Announcement broadcast to ${count} team member${count !== 1 ? 's' : ''}.`;
  },

  // Report responses
  reportGenerated: (ctx: ResponseContext) => {
    return `Here's your ${ctx.entityName || 'performance'} report:`;
  },

  // User responses
  userAdded: (ctx: ResponseContext) => {
    const role = ctx.additionalInfo?.role || 'team member';
    return `${ctx.entityName} has been added as a ${role}. They'll receive a welcome email with login instructions.`;
  },

  // Reminder responses
  reminderSet: (ctx: ResponseContext) => {
    const dateStr = ctx.date ? format(ctx.date, 'EEEE, MMMM do') : '';
    return `Reminder set for ${dateStr}${ctx.time ? ` at ${ctx.time}` : ''}: "${ctx.entityName}"`;
  },

  // Error responses
  personNotFound: (ctx: ResponseContext) => {
    const suggestions = ctx.additionalInfo?.suggestions as string[] || [];
    const suggestionText = suggestions.length > 0 
      ? ` Did you mean: ${suggestions.slice(0, 3).join(', ')}?`
      : '';
    return `I couldn't find anyone named "${ctx.entityName}" in your organization.${suggestionText}`;
  },

  multipleMatches: (ctx: ResponseContext) => {
    const matches = ctx.additionalInfo?.matches as string[] || [];
    return `I found multiple people matching "${ctx.entityName}": ${matches.join(', ')}. Which one did you mean?`;
  },

  permissionDenied: (ctx: ResponseContext) => {
    return `You don't have permission to ${ctx.additionalInfo?.action || 'perform this action'}. This requires ${ctx.additionalInfo?.requiredRole || 'manager'} access.`;
  },

  generalError: (ctx: ResponseContext) => {
    return `Something went wrong while ${ctx.additionalInfo?.action || 'processing your request'}. Please try again.`;
  },

  // Informational responses
  noResults: (ctx: ResponseContext) => {
    return `No ${ctx.entityType || 'results'} found${ctx.additionalInfo?.filter ? ` for ${ctx.additionalInfo.filter}` : ''}.`;
  },

  listIntro: (ctx: ResponseContext) => {
    const count = ctx.additionalInfo?.count || 0;
    return `You have ${count} ${ctx.entityType || 'item'}${count !== 1 ? 's' : ''}:`;
  },

  // Disambiguation
  needMoreInfo: (ctx: ResponseContext) => {
    return ctx.additionalInfo?.question || 'Could you provide more details?';
  },
};

export function formatResponse(template: keyof typeof ResponseTemplates, context: ResponseContext): string {
  const templateFn = ResponseTemplates[template];
  if (typeof templateFn === 'function') {
    return templateFn(context);
  }
  return 'Done.';
}
