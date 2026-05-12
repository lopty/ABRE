// Outlook Integration Service for Aria
// Supports both Replit's Outlook connector and per-user OAuth tokens

import { Client } from '@microsoft/microsoft-graph-client';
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
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=outlook',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  const accessToken = connectionSettings?.settings?.access_token || connectionSettings.settings?.oauth?.credentials?.access_token;

  if (!connectionSettings || !accessToken) {
    throw new Error('Outlook not connected');
  }
  return accessToken;
}

// Refresh Microsoft OAuth token
async function refreshMicrosoftToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date } | null> {
  try {
    const clientId = process.env.MICROSOFT_CLIENT_ID;
    const clientSecret = process.env.MICROSOFT_CLIENT_SECRET;
    
    if (!clientId || !clientSecret) {
      console.error('[Outlook Service] Missing Microsoft OAuth credentials');
      return null;
    }

    const response = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
        scope: 'https://graph.microsoft.com/.default offline_access'
      })
    });

    if (!response.ok) {
      console.error('[Outlook Service] Token refresh failed:', await response.text());
      return null;
    }

    const data = await response.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || refreshToken,
      expiresAt: new Date(Date.now() + (data.expires_in || 3600) * 1000)
    };
  } catch (error) {
    console.error('[Outlook Service] Token refresh error:', error);
    return null;
  }
}

// Get access token for a specific user from database with auto-refresh
async function getUserAccessToken(userId: string): Promise<string> {
  const integration = await storage.getUserIntegration(userId, 'outlook');
  
  if (!integration || !integration.isConnected) {
    throw new Error('Outlook not connected for this user');
  }
  
  if (!integration.accessToken) {
    throw new Error('Outlook access token not found');
  }
  
  // Check if token is expired or about to expire (within 5 minutes)
  const bufferTime = 5 * 60 * 1000; // 5 minutes
  if (integration.expiresAt && new Date(integration.expiresAt).getTime() - bufferTime < Date.now()) {
    // Try to refresh the token
    if (integration.refreshToken) {
      console.log('[Outlook Service] Token expired, attempting refresh for user:', userId);
      const refreshed = await refreshMicrosoftToken(integration.refreshToken);
      if (refreshed) {
        // Update the stored tokens
        await storage.updateUserIntegration(userId, 'outlook', {
          accessToken: refreshed.accessToken,
          refreshToken: refreshed.refreshToken,
          expiresAt: refreshed.expiresAt
        });
        console.log('[Outlook Service] Token refreshed successfully for user:', userId);
        return refreshed.accessToken;
      }
    }
    throw new Error('Outlook token expired. Please reconnect your account.');
  }
  
  return integration.accessToken;
}

// Get Outlook client (system/admin)
async function getOutlookClient() {
  const accessToken = await getAccessToken();
  return Client.initWithMiddleware({
    authProvider: {
      getAccessToken: async () => accessToken
    }
  });
}

// Get Outlook client for a specific user
async function getUserOutlookClient(userId: string) {
  const accessToken = await getUserAccessToken(userId);
  return Client.initWithMiddleware({
    authProvider: {
      getAccessToken: async () => accessToken
    }
  });
}

export interface OutlookEmail {
  id: string;
  subject: string;
  from: string;
  snippet: string;
  date: Date;
  isRead: boolean;
}

export interface OutlookCalendarEvent {
  id: string;
  subject: string;
  start: Date;
  end: Date;
  location?: string;
  attendees?: string[];
  isAllDay: boolean;
}

// Helper to map email response
function mapEmail(msg: any): OutlookEmail {
  return {
    id: msg.id,
    subject: msg.subject || '(No Subject)',
    from: msg.from?.emailAddress?.address || 'Unknown',
    snippet: msg.bodyPreview || '',
    date: new Date(msg.receivedDateTime),
    isRead: msg.isRead || false,
  };
}

// Helper to map calendar event response
function mapCalendarEvent(event: any): OutlookCalendarEvent {
  return {
    id: event.id,
    subject: event.subject || '(No title)',
    start: new Date(event.start?.dateTime || ''),
    end: new Date(event.end?.dateTime || ''),
    location: event.location?.displayName,
    attendees: event.attendees?.map((a: any) => a.emailAddress?.address || '') || [],
    isAllDay: event.isAllDay || false,
  };
}

// Get recent emails (system/admin)
export async function getRecentEmails(maxResults: number = 10): Promise<OutlookEmail[]> {
  try {
    const client = await getOutlookClient();
    
    const response = await client.api('/me/messages')
      .top(maxResults)
      .orderby('receivedDateTime desc')
      .select('id,subject,from,bodyPreview,receivedDateTime,isRead')
      .get();

    const messages = response.value || [];
    return messages.map(mapEmail);
  } catch (error) {
    console.error('[Outlook Service] Error fetching emails:', error);
    throw error;
  }
}

// Get recent emails for a specific user
export async function getUserRecentEmails(userId: string, maxResults: number = 10): Promise<OutlookEmail[]> {
  try {
    const client = await getUserOutlookClient(userId);
    
    const response = await client.api('/me/messages')
      .top(maxResults)
      .orderby('receivedDateTime desc')
      .select('id,subject,from,bodyPreview,receivedDateTime,isRead')
      .get();

    const messages = response.value || [];
    return messages.map(mapEmail);
  } catch (error) {
    console.error('[Outlook Service] Error fetching user emails:', error);
    throw error;
  }
}

// Get unread emails (system/admin)
export async function getUnreadEmails(maxResults: number = 10): Promise<OutlookEmail[]> {
  try {
    const client = await getOutlookClient();
    
    const response = await client.api('/me/messages')
      .filter('isRead eq false')
      .top(maxResults)
      .orderby('receivedDateTime desc')
      .select('id,subject,from,bodyPreview,receivedDateTime,isRead')
      .get();

    const messages = response.value || [];
    return messages.map((msg: any) => ({ ...mapEmail(msg), isRead: false }));
  } catch (error) {
    console.error('[Outlook Service] Error fetching unread emails:', error);
    throw error;
  }
}

// Get unread emails for a specific user
export async function getUserUnreadEmails(userId: string, maxResults: number = 10): Promise<OutlookEmail[]> {
  try {
    const client = await getUserOutlookClient(userId);
    
    const response = await client.api('/me/messages')
      .filter('isRead eq false')
      .top(maxResults)
      .orderby('receivedDateTime desc')
      .select('id,subject,from,bodyPreview,receivedDateTime,isRead')
      .get();

    const messages = response.value || [];
    return messages.map((msg: any) => ({ ...mapEmail(msg), isRead: false }));
  } catch (error) {
    console.error('[Outlook Service] Error fetching user unread emails:', error);
    throw error;
  }
}

// Get upcoming calendar events (system/admin)
export async function getUpcomingEvents(maxResults: number = 10): Promise<OutlookCalendarEvent[]> {
  try {
    const client = await getOutlookClient();
    
    const now = new Date().toISOString();
    const response = await client.api('/me/events')
      .filter(`start/dateTime ge '${now}'`)
      .top(maxResults)
      .orderby('start/dateTime')
      .select('id,subject,start,end,location,attendees,isAllDay')
      .get();

    const events = response.value || [];
    return events.map(mapCalendarEvent);
  } catch (error) {
    console.error('[Outlook Service] Error fetching calendar events:', error);
    throw error;
  }
}

// Get upcoming calendar events for a specific user
export async function getUserUpcomingEvents(userId: string, maxResults: number = 10): Promise<OutlookCalendarEvent[]> {
  try {
    const client = await getUserOutlookClient(userId);
    
    const now = new Date().toISOString();
    const response = await client.api('/me/events')
      .filter(`start/dateTime ge '${now}'`)
      .top(maxResults)
      .orderby('start/dateTime')
      .select('id,subject,start,end,location,attendees,isAllDay')
      .get();

    const events = response.value || [];
    return events.map(mapCalendarEvent);
  } catch (error) {
    console.error('[Outlook Service] Error fetching user calendar events:', error);
    throw error;
  }
}

// Get today's calendar events (system/admin)
export async function getTodaysEvents(): Promise<OutlookCalendarEvent[]> {
  try {
    const client = await getOutlookClient();
    
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString();
    
    const response = await client.api('/me/calendarView')
      .query({ startDateTime: startOfDay, endDateTime: endOfDay })
      .select('id,subject,start,end,location,attendees,isAllDay')
      .get();

    const events = response.value || [];
    return events.map(mapCalendarEvent);
  } catch (error) {
    console.error('[Outlook Service] Error fetching today\'s events:', error);
    throw error;
  }
}

// Get today's calendar events for a specific user
export async function getUserTodaysEvents(userId: string): Promise<OutlookCalendarEvent[]> {
  try {
    const client = await getUserOutlookClient(userId);
    
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString();
    
    const response = await client.api('/me/calendarView')
      .query({ startDateTime: startOfDay, endDateTime: endOfDay })
      .select('id,subject,start,end,location,attendees,isAllDay')
      .get();

    const events = response.value || [];
    return events.map(mapCalendarEvent);
  } catch (error) {
    console.error('[Outlook Service] Error fetching user today\'s events:', error);
    throw error;
  }
}

// Send an email (system/admin)
export async function sendEmail(to: string, subject: string, body: string): Promise<boolean> {
  try {
    const client = await getOutlookClient();
    
    await client.api('/me/sendMail').post({
      message: {
        subject,
        body: { contentType: 'Text', content: body },
        toRecipients: [{ emailAddress: { address: to } }]
      }
    });

    return true;
  } catch (error) {
    console.error('[Outlook Service] Error sending email:', error);
    return false;
  }
}

// Send an email for a specific user
export async function sendUserEmail(userId: string, to: string, subject: string, body: string): Promise<boolean> {
  try {
    const client = await getUserOutlookClient(userId);
    
    await client.api('/me/sendMail').post({
      message: {
        subject,
        body: { contentType: 'Text', content: body },
        toRecipients: [{ emailAddress: { address: to } }]
      }
    });

    return true;
  } catch (error) {
    console.error('[Outlook Service] Error sending user email:', error);
    return false;
  }
}

// Check if Outlook is connected (system/admin)
export async function isOutlookConnected(): Promise<boolean> {
  try {
    await getAccessToken();
    return true;
  } catch {
    return false;
  }
}

// Check if Outlook is connected for a specific user
export async function isUserOutlookConnected(userId: string): Promise<boolean> {
  try {
    const integration = await storage.getUserIntegration(userId, 'outlook');
    return !!(integration && integration.isConnected && integration.accessToken);
  } catch {
    return false;
  }
}

// Create a calendar event for a specific user
export async function createUserEvent(
  userId: string,
  subject: string,
  startTime: Date,
  endTime: Date,
  options?: { location?: string; body?: string; attendees?: string[] }
): Promise<OutlookCalendarEvent | null> {
  try {
    const client = await getUserOutlookClient(userId);
    
    const event: any = {
      subject,
      start: { dateTime: startTime.toISOString(), timeZone: 'UTC' },
      end: { dateTime: endTime.toISOString(), timeZone: 'UTC' },
    };
    
    if (options?.location) event.location = { displayName: options.location };
    if (options?.body) event.body = { contentType: 'Text', content: options.body };
    if (options?.attendees) {
      event.attendees = options.attendees.map(email => ({
        emailAddress: { address: email },
        type: 'required'
      }));
    }
    
    const response = await client.api('/me/events').post(event);
    
    return {
      id: response.id,
      subject: response.subject || subject,
      start: new Date(response.start?.dateTime || startTime),
      end: new Date(response.end?.dateTime || endTime),
      location: response.location?.displayName,
      attendees: response.attendees?.map((a: any) => a.emailAddress?.address || '') || [],
      isAllDay: response.isAllDay || false,
    };
  } catch (error) {
    console.error('[Outlook Service] Error creating user event:', error);
    return null;
  }
}

// Delete a calendar event for a specific user
export async function deleteCalendarEvent(userId: string, eventId: string): Promise<boolean> {
  try {
    const client = await getUserOutlookClient(userId);
    await client.api(`/me/events/${eventId}`).delete();
    console.log('[Outlook Service] Deleted event:', eventId);
    return true;
  } catch (error: any) {
    // 404 means event doesn't exist, which is fine
    if (error?.statusCode === 404) {
      console.log('[Outlook Service] Event not found (already deleted):', eventId);
      return true;
    }
    console.error('[Outlook Service] Error deleting event:', error);
    return false;
  }
}

// Update a calendar event for a specific user
export async function updateCalendarEvent(userId: string, eventId: string, eventData: {
  subject?: string;
  body?: { content: string; contentType: string };
  start?: { dateTime: string; timeZone: string };
  end?: { dateTime: string; timeZone: string };
}): Promise<boolean> {
  try {
    const client = await getUserOutlookClient(userId);
    await client.api(`/me/events/${eventId}`).patch(eventData);
    console.log('[Outlook Service] Updated event:', eventId);
    return true;
  } catch (error: any) {
    console.error('[Outlook Service] Error updating event:', error);
    return false;
  }
}

// Get full email content for a specific user
export async function getUserEmailContent(userId: string, emailId: string): Promise<string | null> {
  try {
    const client = await getUserOutlookClient(userId);
    
    const response = await client.api(`/me/messages/${emailId}`)
      .select('body')
      .get();
    
    if (response?.body?.content) {
      // Strip HTML tags if it's HTML content
      if (response.body.contentType === 'html' || response.body.contentType === 'HTML') {
        return response.body.content
          .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
          .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/\s+/g, ' ')
          .trim();
      }
      return response.body.content;
    }
    return null;
  } catch (error) {
    console.error('[Outlook Service] Error fetching email content:', error);
    return null;
  }
}
