import { db } from "../../db";
import { meetings, meetingAttendees, users, organizations } from "@shared/schema";
import { eq, and, sql, gte, lte, ilike } from "drizzle-orm";
import { ariaCache, TeamMember } from "../cache";
import { ExtractedSlots } from "../slotExtractor";
import { formatResponse } from "../responseTemplates";
import { addMinutes, setHours, setMinutes, format } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import { v4 as uuidv4 } from "uuid";
import { notificationEvents, NOTIFICATION_EVENTS } from "../../notificationEvents";
import { sendMeetingInvitationEmail } from "../../mailgun";

interface MeetingExecutorContext {
  userId: string;
  organizationId: string;
  userRole: string;
  userName?: string;
  branchId?: string;
  timezone?: string;
}

interface ExecutorResult {
  success: boolean;
  message: string;
  entityCreated?: { type: string; id: string; name?: string };
  visualData?: any;
}

export async function executeScheduleMeeting(
  context: MeetingExecutorContext,
  slots: ExtractedSlots
): Promise<ExecutorResult> {
  try {
    // Validate required slots
    if (!slots.date) {
      return {
        success: false,
        message: "When would you like to schedule this meeting? Please provide a date."
      };
    }

    // Resolve attendees
    const attendeeNames = slots.attendees || [];
    const resolvedAttendees: TeamMember[] = [];
    const unresolvedNames: string[] = [];

    for (const name of attendeeNames) {
      const member = await ariaCache.findTeamMemberByName(context.organizationId, name);
      if (member) {
        resolvedAttendees.push(member);
      } else {
        // Check for multiple matches
        const matches = await ariaCache.findMultipleByName(context.organizationId, name);
        if (matches.length > 1) {
          return {
            success: false,
            message: formatResponse('multipleMatches', {
              entityName: name,
              additionalInfo: { matches: matches.map(m => m.name) }
            })
          };
        }
        unresolvedNames.push(name);
      }
    }

    if (unresolvedNames.length > 0) {
      const allMembers = await ariaCache.getTeamMembers(context.organizationId);
      const suggestions = allMembers
        .filter(m => unresolvedNames.some(n => 
          m.name.toLowerCase().includes(n.toLowerCase().split(' ')[0])
        ))
        .map(m => m.name)
        .slice(0, 5);

      return {
        success: false,
        message: formatResponse('personNotFound', {
          entityName: unresolvedNames[0],
          additionalInfo: { suggestions }
        })
      };
    }

    const userTimezone = context.timezone || 'Asia/Dubai';

    let localDate = new Date(slots.date);
    if (slots.time) {
      const [hours, minutes] = slots.time.split(':').map(Number);
      localDate = setHours(localDate, hours);
      localDate = setMinutes(localDate, minutes);
    } else {
      localDate = setHours(localDate, 10);
      localDate = setMinutes(localDate, 0);
    }
    localDate.setSeconds(0, 0);
    const meetingDate = fromZonedTime(localDate, userTimezone);

    // Default duration
    const duration = slots.duration || 30;
    const endTime = addMinutes(meetingDate, duration);

    // Handle external guests (email addresses)
    const externalEmail = slots.email;
    const externalGuestName = slots.externalGuestName || 'Guest';
    const hasExternalGuest = !!externalEmail;

    // Generate meeting title - ignore generic placeholders from AI
    const aiTitle = slots.meetingTitle;
    const isValidTitle = aiTitle && 
      aiTitle.toLowerCase() !== 'title' && 
      aiTitle.toLowerCase() !== 'meeting' &&
      aiTitle.length > 3;
    
    const meetingTitle = isValidTitle ? aiTitle : 
      (resolvedAttendees.length > 0 
        ? `Meeting with ${resolvedAttendees.map(a => a.name.split(' ')[0]).join(', ')}`
        : hasExternalGuest 
          ? `Meeting with ${externalGuestName}`
          : 'New Meeting');

    // Create the meeting
    const meetingId = uuidv4();
    
    await db.insert(meetings).values({
      id: meetingId,
      organizationId: context.organizationId,
      createdById: context.userId,
      organizerId: context.userId,
      title: meetingTitle,
      description: slots.rawMessage,
      startTime: meetingDate,
      endTime: endTime,
      type: hasExternalGuest ? 'external' : 'internal',
      isExternal: hasExternalGuest,
      status: 'scheduled',
      branchId: context.branchId || null,
    });

    // Add organizer as attendee
    await db.insert(meetingAttendees).values({
      id: uuidv4(),
      meetingId: meetingId,
      userId: context.userId,
      attendeeType: 'internal',
      status: 'accepted',
    });

    // Add internal attendees and send notifications
    for (const attendee of resolvedAttendees) {
      await db.insert(meetingAttendees).values({
        id: uuidv4(),
        meetingId: meetingId,
        userId: attendee.id,
        attendeeType: 'internal',
        status: 'pending',
      });
      
      // Notify attendee about the meeting via Telegram/Email
      notificationEvents.emit(NOTIFICATION_EVENTS.MEETING_SCHEDULED, {
        organizationId: context.organizationId,
        attendeeId: attendee.id,
        title: meetingTitle,
        startTime: meetingDate.toISOString(),
        description: slots.rawMessage || meetingTitle,
        organizerName: context.userName || 'A colleague',
      });
    }

    // Handle external guest if provided
    const externalGuestsAdded: string[] = [];
    if (hasExternalGuest && externalEmail) {
      // Add external attendee
      await db.insert(meetingAttendees).values({
        id: uuidv4(),
        meetingId: meetingId,
        externalName: externalGuestName,
        externalEmail: externalEmail,
        attendeeType: 'external',
        status: 'pending',
      });
      externalGuestsAdded.push(externalGuestName);

      // Get organizer and organization info for email
      const [organizer] = await db.select().from(users).where(eq(users.id, context.userId)).limit(1);
      const [organization] = await db.select().from(organizations).where(eq(organizations.id, context.organizationId)).limit(1);

      if (organizer && organization) {
        try {
          await sendMeetingInvitationEmail({
            to: externalEmail,
            guestName: externalGuestName,
            meetingTitle,
            startTime: meetingDate,
            endTime: endTime,
            organizerName: organizer.name,
            organizerEmail: organizer.email,
            organizationName: organization.name,
            description: slots.rawMessage || '',
            location: 'Virtual',
            organizerTimezone: organizer.timezone || context.timezone || 'Asia/Dubai',
          });
          console.log(`[MeetingExecutor] Email invite sent to ${externalEmail}`);
        } catch (emailError) {
          console.error('[MeetingExecutor] Failed to send email invite:', emailError);
        }
      }
    }

    const zonedMeetingDate = toZonedTime(meetingDate, userTimezone);
    const timeStr = format(zonedMeetingDate, 'h:mm a');

    // Build attendee list for response
    const allAttendeeNames = [
      ...resolvedAttendees.map(a => a.name.split(' ')[0]),
      ...externalGuestsAdded
    ];

    // Build response message
    let responseMessage = formatResponse('meetingScheduled', {
      entityName: meetingTitle,
      date: meetingDate,
      time: timeStr,
      attendees: allAttendeeNames
    });
    
    // Add note about email invite if external guest was added
    if (externalGuestsAdded.length > 0 && externalEmail) {
      responseMessage += ` Calendar invite sent to ${externalEmail}.`;
    }

    return {
      success: true,
      message: responseMessage,
      entityCreated: {
        type: 'meeting',
        id: meetingId,
        name: meetingTitle
      }
    };

  } catch (error) {
    console.error('[MeetingExecutor] Error:', error);
    return {
      success: false,
      message: formatResponse('generalError', {
        additionalInfo: { action: 'scheduling the meeting' }
      })
    };
  }
}

export async function executeUpdateMeeting(
  context: MeetingExecutorContext,
  slots: ExtractedSlots & { contextMeetingId?: string }
): Promise<ExecutorResult> {
  try {
    let meeting;
    
    // First check if we have a context meeting ID from conversation history
    if (slots.contextMeetingId) {
      const [contextMeeting] = await db.select()
        .from(meetings)
        .where(and(
          eq(meetings.id, slots.contextMeetingId),
          eq(meetings.organizationId, context.organizationId)
        ))
        .limit(1);
      
      if (contextMeeting) {
        meeting = contextMeeting;
      }
    }
    
    // If no context meeting, search by title/keyword
    if (!meeting) {
      const searchTerm = slots.meetingTitle || slots.rawMessage;
      
      const existingMeetings = await db.select()
        .from(meetings)
        .where(and(
          eq(meetings.organizationId, context.organizationId),
          eq(meetings.status, 'scheduled'),
          gte(meetings.startTime, new Date()),
          ilike(meetings.title, `%${searchTerm}%`)
        ))
        .limit(5);

      if (existingMeetings.length === 0) {
        return {
          success: false,
          message: formatResponse('meetingNotFound', { entityName: searchTerm })
        };
      }

      if (existingMeetings.length > 1) {
        return {
          success: false,
          message: `I found ${existingMeetings.length} meetings matching that description. Which one did you mean?\n${
            existingMeetings.map((m, i) => `${i + 1}. ${m.title} - ${format(m.startTime!, 'MMM d, h:mm a')}`).join('\n')
          }`
        };
      }

      meeting = existingMeetings[0];
    }

    const userTimezone = context.timezone || 'Asia/Dubai';
    let newStartTime = meeting.startTime!;
    if (slots.date) {
      let localDate = new Date(slots.date);
      if (slots.time) {
        const [hours, minutes] = slots.time.split(':').map(Number);
        localDate = setHours(localDate, hours);
        localDate = setMinutes(localDate, minutes);
      } else {
        const originalLocal = toZonedTime(meeting.startTime!, userTimezone);
        localDate = setHours(localDate, originalLocal.getHours());
        localDate = setMinutes(localDate, originalLocal.getMinutes());
      }
      localDate.setSeconds(0, 0);
      newStartTime = fromZonedTime(localDate, userTimezone);
    }

    const duration = meeting.endTime!.getTime() - meeting.startTime!.getTime();
    const newEndTime = new Date(newStartTime.getTime() + duration);

    await db.update(meetings)
      .set({
        startTime: newStartTime,
        endTime: newEndTime,
        title: slots.meetingTitle || meeting.title,
      })
      .where(eq(meetings.id, meeting.id));

    const zonedNewStart = toZonedTime(newStartTime, userTimezone);
    return {
      success: true,
      message: formatResponse('meetingUpdated', {
        entityName: meeting.title,
        date: newStartTime,
        time: format(zonedNewStart, 'h:mm a')
      })
    };

  } catch (error) {
    console.error('[MeetingExecutor] Update error:', error);
    return {
      success: false,
      message: formatResponse('generalError', {
        additionalInfo: { action: 'updating the meeting' }
      })
    };
  }
}

export async function executeCancelMeeting(
  context: MeetingExecutorContext,
  slots: ExtractedSlots
): Promise<ExecutorResult> {
  try {
    const searchTerm = slots.meetingTitle || slots.rawMessage;
    
    const existingMeetings = await db.select()
      .from(meetings)
      .where(and(
        eq(meetings.organizationId, context.organizationId),
        eq(meetings.status, 'scheduled'),
        gte(meetings.startTime, new Date()),
        ilike(meetings.title, `%${searchTerm}%`)
      ))
      .limit(5);

    if (existingMeetings.length === 0) {
      return {
        success: false,
        message: formatResponse('meetingNotFound', { entityName: searchTerm })
      };
    }

    if (existingMeetings.length > 1) {
      return {
        success: false,
        message: `I found ${existingMeetings.length} meetings matching that description. Which one did you want to cancel?\n${
          existingMeetings.map((m, i) => `${i + 1}. ${m.title} - ${format(m.startTime!, 'MMM d, h:mm a')}`).join('\n')
        }`
      };
    }

    const meeting = existingMeetings[0];

    await db.update(meetings)
      .set({ status: 'cancelled' })
      .where(eq(meetings.id, meeting.id));

    return {
      success: true,
      message: formatResponse('meetingCancelled', { entityName: meeting.title })
    };

  } catch (error) {
    console.error('[MeetingExecutor] Cancel error:', error);
    return {
      success: false,
      message: formatResponse('generalError', {
        additionalInfo: { action: 'cancelling the meeting' }
      })
    };
  }
}

export async function executeGetMeetings(
  context: MeetingExecutorContext,
  slots: ExtractedSlots
): Promise<ExecutorResult> {
  try {
    const now = new Date();
    let endDate = new Date();
    
    // Determine time range based on filter
    const filter = (slots.additionalInfo as any)?.filter || 'this_week';
    switch (filter) {
      case 'today':
        endDate.setHours(23, 59, 59, 999);
        break;
      case 'tomorrow':
        endDate = new Date(now);
        endDate.setDate(endDate.getDate() + 1);
        endDate.setHours(23, 59, 59, 999);
        break;
      case 'this_week':
      default:
        endDate.setDate(endDate.getDate() + 7);
        break;
    }

    const upcomingMeetings = await db.select({
      id: meetings.id,
      title: meetings.title,
      startTime: meetings.startTime,
      endTime: meetings.endTime,
    })
    .from(meetings)
    .innerJoin(meetingAttendees, eq(meetingAttendees.meetingId, meetings.id))
    .where(and(
      eq(meetingAttendees.userId, context.userId),
      eq(meetings.status, 'scheduled'),
      gte(meetings.startTime, now),
      lte(meetings.startTime, endDate)
    ))
    .orderBy(meetings.startTime)
    .limit(10);

    if (upcomingMeetings.length === 0) {
      return {
        success: true,
        message: formatResponse('noResults', {
          entityType: 'meetings',
          additionalInfo: { filter: filter === 'today' ? 'today' : 'this week' }
        })
      };
    }

    const meetingList = upcomingMeetings.map(m => 
      `• ${m.title} - ${format(m.startTime!, 'EEE, MMM d')} at ${format(m.startTime!, 'h:mm a')}`
    ).join('\n');

    return {
      success: true,
      message: `${formatResponse('listIntro', { 
        entityType: 'upcoming meeting',
        additionalInfo: { count: upcomingMeetings.length }
      })}\n\n${meetingList}`
    };

  } catch (error) {
    console.error('[MeetingExecutor] Get meetings error:', error);
    return {
      success: false,
      message: formatResponse('generalError', {
        additionalInfo: { action: 'fetching your meetings' }
      })
    };
  }
}
