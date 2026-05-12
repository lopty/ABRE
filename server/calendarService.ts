// Google Calendar Integration Service for Aria
// Supports both Replit's Google Calendar connector and per-user OAuth tokens

import { google } from 'googleapis';
import { storage } from './storage';

let connectionSettings: any;

// Get access token from Replit connector (for admin/system use)
async function getAccessToken() {
  if (connectionSettings && connectionSettings.settings.expires_at && new Date(connectionSettings.settings.expires_at).getTime() > Date.now()) {
    return connectionSettings.settings.access_token;
  }
  
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=google-calendar',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  const accessToken = connectionSettings?.settings?.access_token || connectionSettings.settings?.oauth?.credentials?.access_token;

  if (!connectionSettings || !accessToken) {
    throw new Error('Google Calendar not connected');
  }
  return accessToken;
}

// Get calendar client (system/admin)
async function getCalendarClient() {
  const accessToken = await getAccessToken();
  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({ access_token: accessToken });
  return google.calendar({ version: 'v3', auth: oauth2Client });
}

// Get calendar client for a specific user with automatic token refresh
async function getUserCalendarClient(userId: string) {
  // Get Google Calendar integration
  const integration = await storage.getUserIntegration(userId, 'google-calendar');
  
  if (!integration || !integration.isConnected) {
    throw new Error('Google Calendar not connected. Please connect Google Calendar in settings.');
  }
  
  if (!integration.accessToken) {
    throw new Error('Google Calendar access token not found');
  }

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  );
  
  oauth2Client.setCredentials({
    access_token: integration.accessToken,
    refresh_token: integration.refreshToken || undefined
  });

  // Set up automatic token refresh - save to the source integration
  oauth2Client.on('tokens', async (tokens) => {
    console.log('[Calendar Service] Token refreshed for user:', userId, 'source:', tokenSource);
    try {
      await storage.updateUserIntegration(userId, tokenSource, {
        accessToken: tokens.access_token || integration!.accessToken,
        refreshToken: tokens.refresh_token || integration!.refreshToken,
        expiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : null
      });
    } catch (err) {
      console.error('[Calendar Service] Failed to save refreshed token:', err);
    }
  });

  return google.calendar({ version: 'v3', auth: oauth2Client });
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  location?: string;
  description?: string;
  attendees?: string[];
  isAllDay: boolean;
}

// Helper to map calendar event response to CalendarEvent
function mapEvent(event: any): CalendarEvent {
  return {
    id: event.id!,
    title: event.summary || '(No title)',
    start: new Date(event.start?.dateTime || event.start?.date || ''),
    end: new Date(event.end?.dateTime || event.end?.date || ''),
    location: event.location,
    description: event.description,
    attendees: event.attendees?.map((a: any) => a.email || '') || [],
    isAllDay: !event.start?.dateTime,
  };
}

// Get upcoming events (system/admin)
export async function getUpcomingEvents(maxResults: number = 10): Promise<CalendarEvent[]> {
  try {
    const calendar = await getCalendarClient();
    
    const response = await calendar.events.list({
      calendarId: 'primary',
      timeMin: new Date().toISOString(),
      maxResults,
      singleEvents: true,
      orderBy: 'startTime',
    });

    const events = response.data.items || [];
    return events.map(mapEvent);
  } catch (error) {
    console.error('[Calendar Service] Error fetching events:', error);
    throw error;
  }
}

// Get upcoming events for a specific user
export async function getUserUpcomingEvents(userId: string, maxResults: number = 10): Promise<CalendarEvent[]> {
  try {
    const calendar = await getUserCalendarClient(userId);
    
    const response = await calendar.events.list({
      calendarId: 'primary',
      timeMin: new Date().toISOString(),
      maxResults,
      singleEvents: true,
      orderBy: 'startTime',
    });

    const events = response.data.items || [];
    return events.map(mapEvent);
  } catch (error) {
    console.error('[Calendar Service] Error fetching user events:', error);
    throw error;
  }
}

// Get today's events (system/admin)
export async function getTodaysEvents(): Promise<CalendarEvent[]> {
  try {
    const calendar = await getCalendarClient();
    
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    
    const response = await calendar.events.list({
      calendarId: 'primary',
      timeMin: startOfDay.toISOString(),
      timeMax: endOfDay.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
    });

    const events = response.data.items || [];
    return events.map(mapEvent);
  } catch (error) {
    console.error('[Calendar Service] Error fetching today\'s events:', error);
    throw error;
  }
}

// Get today's events for a specific user
export async function getUserTodaysEvents(userId: string): Promise<CalendarEvent[]> {
  try {
    const calendar = await getUserCalendarClient(userId);
    
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    
    const response = await calendar.events.list({
      calendarId: 'primary',
      timeMin: startOfDay.toISOString(),
      timeMax: endOfDay.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
    });

    const events = response.data.items || [];
    return events.map(mapEvent);
  } catch (error) {
    console.error('[Calendar Service] Error fetching user today\'s events:', error);
    throw error;
  }
}

// Create a new event (system/admin)
export async function createEvent(
  title: string,
  startTime: Date,
  endTime: Date,
  options?: { location?: string; description?: string; attendees?: string[] }
): Promise<CalendarEvent | null> {
  try {
    const calendar = await getCalendarClient();
    
    const event: any = {
      summary: title,
      start: { dateTime: startTime.toISOString() },
      end: { dateTime: endTime.toISOString() },
    };
    
    if (options?.location) event.location = options.location;
    if (options?.description) event.description = options.description;
    if (options?.attendees) {
      event.attendees = options.attendees.map(email => ({ email }));
    }
    
    const response = await calendar.events.insert({
      calendarId: 'primary',
      requestBody: event,
    });
    
    const created = response.data;
    return {
      id: created.id!,
      title: created.summary || title,
      start: new Date(created.start?.dateTime || ''),
      end: new Date(created.end?.dateTime || ''),
      location: created.location,
      description: created.description,
      attendees: created.attendees?.map((a: any) => a.email || '') || [],
      isAllDay: false,
    };
  } catch (error) {
    console.error('[Calendar Service] Error creating event:', error);
    return null;
  }
}

// Create a new event for a specific user
export async function createUserEvent(
  userId: string,
  title: string,
  startTime: Date,
  endTime: Date,
  options?: { location?: string; description?: string; attendees?: string[] }
): Promise<CalendarEvent | null> {
  try {
    const calendar = await getUserCalendarClient(userId);
    
    const event: any = {
      summary: title,
      start: { dateTime: startTime.toISOString() },
      end: { dateTime: endTime.toISOString() },
    };
    
    if (options?.location) event.location = options.location;
    if (options?.description) event.description = options.description;
    if (options?.attendees) {
      event.attendees = options.attendees.map(email => ({ email }));
    }
    
    const response = await calendar.events.insert({
      calendarId: 'primary',
      requestBody: event,
    });
    
    const created = response.data;
    return {
      id: created.id!,
      title: created.summary || title,
      start: new Date(created.start?.dateTime || ''),
      end: new Date(created.end?.dateTime || ''),
      location: created.location,
      description: created.description,
      attendees: created.attendees?.map((a: any) => a.email || '') || [],
      isAllDay: false,
    };
  } catch (error) {
    console.error('[Calendar Service] Error creating user event:', error);
    return null;
  }
}

// Check for scheduling conflicts (system/admin)
export async function checkConflicts(startTime: Date, endTime: Date): Promise<CalendarEvent[]> {
  try {
    const calendar = await getCalendarClient();
    
    const response = await calendar.events.list({
      calendarId: 'primary',
      timeMin: startTime.toISOString(),
      timeMax: endTime.toISOString(),
      singleEvents: true,
    });

    const events = response.data.items || [];
    return events.map(mapEvent);
  } catch (error) {
    console.error('[Calendar Service] Error checking conflicts:', error);
    return [];
  }
}

// Check for scheduling conflicts for a specific user
export async function checkUserConflicts(userId: string, startTime: Date, endTime: Date): Promise<CalendarEvent[]> {
  try {
    const calendar = await getUserCalendarClient(userId);
    
    const response = await calendar.events.list({
      calendarId: 'primary',
      timeMin: startTime.toISOString(),
      timeMax: endTime.toISOString(),
      singleEvents: true,
    });

    const events = response.data.items || [];
    return events.map(mapEvent);
  } catch (error) {
    console.error('[Calendar Service] Error checking user conflicts:', error);
    return [];
  }
}

// Delete a calendar event for a specific user
export async function deleteUserEvent(userId: string, eventId: string): Promise<boolean> {
  try {
    const calendar = await getUserCalendarClient(userId);
    
    await calendar.events.delete({
      calendarId: 'primary',
      eventId: eventId,
    });
    
    console.log('[Calendar Service] Deleted event:', eventId);
    return true;
  } catch (error: any) {
    // 404 means event doesn't exist, which is fine
    if (error?.code === 404) {
      console.log('[Calendar Service] Event not found (already deleted):', eventId);
      return true;
    }
    console.error('[Calendar Service] Error deleting user event:', error);
    return false;
  }
}

// Update a calendar event for a specific user
export async function updateUserEvent(userId: string, eventId: string, eventData: {
  summary?: string;
  description?: string;
  start?: { dateTime: string };
  end?: { dateTime: string };
}): Promise<boolean> {
  try {
    const calendar = await getUserCalendarClient(userId);
    
    await calendar.events.patch({
      calendarId: 'primary',
      eventId: eventId,
      requestBody: eventData,
    });
    
    console.log('[Calendar Service] Updated event:', eventId);
    return true;
  } catch (error: any) {
    console.error('[Calendar Service] Error updating user event:', error);
    return false;
  }
}

// Delete a calendar event (system/admin)
export async function deleteEvent(eventId: string): Promise<boolean> {
  try {
    const calendar = await getCalendarClient();
    
    await calendar.events.delete({
      calendarId: 'primary',
      eventId: eventId,
    });
    
    console.log('[Calendar Service] Deleted event:', eventId);
    return true;
  } catch (error: any) {
    if (error?.code === 404) {
      console.log('[Calendar Service] Event not found (already deleted):', eventId);
      return true;
    }
    console.error('[Calendar Service] Error deleting event:', error);
    return false;
  }
}

// Check if calendar is connected (system/admin)
export async function isCalendarConnected(): Promise<boolean> {
  try {
    await getAccessToken();
    return true;
  } catch {
    return false;
  }
}

// Check if Google Calendar is connected for a specific user
export async function isUserCalendarConnected(userId: string): Promise<boolean> {
  try {
    const calendarIntegration = await storage.getUserIntegration(userId, 'google-calendar');
    return !!(calendarIntegration && calendarIntegration.isConnected && calendarIntegration.accessToken);
  } catch {
    return false;
  }
}
