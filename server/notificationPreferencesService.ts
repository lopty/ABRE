import { db } from "./db";
import { userProfiles } from "@shared/schema";
import { eq } from "drizzle-orm";

// Helper to get user's notification delivery preference
export async function getUserNotificationPreference(userId: string): Promise<'email' | 'telegram' | 'both'> {
  try {
    const profile = await db.select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .limit(1);
    
    const preferences = (profile[0]?.preferences as Record<string, any>) || {};
    return preferences.notificationDeliveryChannel || 'email';
  } catch {
    return 'email'; // Default to email if any error
  }
}

// Check if we should send via Telegram for this user
export async function shouldSendTelegram(userId: string): Promise<boolean> {
  const pref = await getUserNotificationPreference(userId);
  return pref === 'telegram' || pref === 'both';
}

// Check if we should send via Email for this user
export async function shouldSendEmail(userId: string): Promise<boolean> {
  const pref = await getUserNotificationPreference(userId);
  return pref === 'email' || pref === 'both';
}
