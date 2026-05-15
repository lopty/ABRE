import { db } from "./db";
import { userProfiles, users } from "@shared/schema";
import { eq } from "drizzle-orm";

// Helper to get user's notification delivery preference
export async function getUserNotificationPreference(userId: string): Promise<'email' | 'telegram' | 'whatsapp' | 'both' | 'all'> {
  try {
    const profile = await db.select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, userId))
      .limit(1);
    
    const preferences = (profile[0]?.preferences as Record<string, any>) || {};
    return preferences.notificationDeliveryChannel || 'email';
  } catch {
    return 'email';
  }
}

// Check if we should send via Telegram for this user
export async function shouldSendTelegram(userId: string): Promise<boolean> {
  const pref = await getUserNotificationPreference(userId);
  return pref === 'telegram' || pref === 'both' || pref === 'all';
}

// Check if we should send via Email for this user
export async function shouldSendEmail(userId: string): Promise<boolean> {
  const pref = await getUserNotificationPreference(userId);
  return pref === 'email' || pref === 'both' || pref === 'all';
}

// Check if we should send via WhatsApp for this user
// Requires user to have a whatsapp_phone AND the preference set to whatsapp/all
export async function shouldSendWhatsapp(userId: string): Promise<boolean> {
  try {
    const pref = await getUserNotificationPreference(userId);
    if (pref !== 'whatsapp' && pref !== 'all') return false;

    const [u] = await db.select({ whatsappPhone: users.whatsappPhone })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    return !!u?.whatsappPhone;
  } catch {
    return false;
  }
}
