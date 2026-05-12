import { db } from './db';
import { userNotifications, users } from '../shared/schema';
import { eq } from 'drizzle-orm';
import { notificationEvents, NOTIFICATION_EVENTS, type GenericNotificationData } from './notificationEvents';

export class NotificationService {
  private static instance: NotificationService;
  private listenerSetup = false;

  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  setupListeners() {
    if (this.listenerSetup) return;

    notificationEvents.on(NOTIFICATION_EVENTS.GENERIC, async (data: GenericNotificationData) => {
      try {
        console.log('[NotificationService] Storing in-app notification:', { userId: data.userId, title: data.title, type: data.type });
        
        const [user] = await db.select().from(users).where(eq(users.id, data.userId)).limit(1);
        if (!user || !user.organizationId) {
          console.log('[NotificationService] User not found or no organization');
          return;
        }

        await db.insert(userNotifications).values({
          userId: data.userId,
          organizationId: data.organizationId || user.organizationId,
          title: data.title,
          message: data.message,
          category: this.mapTypeToCategory(data.type),
          actionUrl: data.actionUrl,
          metadata: { 
            type: data.type,
            ...data.metadata
          }
        });

        console.log('[NotificationService] In-app notification stored successfully');
      } catch (error) {
        console.error('[NotificationService] Failed to store notification:', error);
      }
    });

    this.listenerSetup = true;
    console.log('[NotificationService] In-app notification listener configured');
  }

  private mapTypeToCategory(type: string): string {
    if (type.includes('task') || type.includes('reassign') || type.includes('work')) {
      return 'work_assignment';
    }
    if (type.includes('announcement') || type.includes('broadcast')) {
      return 'announcement';
    }
    return 'system';
  }

  async getNotificationsForUser(userId: string, limit = 10) {
    const notifications = await db
      .select()
      .from(userNotifications)
      .where(eq(userNotifications.userId, userId))
      .orderBy(userNotifications.createdAt)
      .limit(limit);
    
    return notifications.reverse();
  }

  async markAsRead(notificationId: string, userId: string) {
    await db
      .update(userNotifications)
      .set({ readAt: new Date() })
      .where(
        eq(userNotifications.id, notificationId)
      );
  }

  async markAllAsRead(userId: string) {
    await db
      .update(userNotifications)
      .set({ readAt: new Date() })
      .where(eq(userNotifications.userId, userId));
  }
}

export const notificationService = NotificationService.getInstance();
