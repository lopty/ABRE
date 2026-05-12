import { db } from "./db.js";
import { auditLogs, users } from "../shared/schema.js";

export async function seedAuditLogs() {
  try {
    console.log("Seeding audit logs...");

    // Get some existing users for the audit logs
    const existingUsers = await db.select().from(users).limit(5);
    
    if (existingUsers.length === 0) {
      console.log("No users found, skipping audit log seeding");
      return;
    }

    // Sample audit log entries for various activities
    const sampleAuditLogs = [
      // Authentication activities
      {
        userId: existingUsers[0].id,
        action: "login",
        resourceType: "authentication",
        details: JSON.stringify({
          loginMethod: "password",
          success: true,
          timestamp: new Date().toISOString()
        }),
        ipAddress: "192.168.1.100",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        sessionId: "sess_" + Math.random().toString(36).substr(2, 9)
      },
      {
        userId: existingUsers[1].id,
        action: "login",
        resourceType: "authentication",
        details: JSON.stringify({
          loginMethod: "password",
          success: true,
          timestamp: new Date(Date.now() - 3600000).toISOString() // 1 hour ago
        }),
        ipAddress: "192.168.1.101",
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        sessionId: "sess_" + Math.random().toString(36).substr(2, 9)
      },
      
      // Task management activities
      {
        userId: existingUsers[0].id,
        action: "create",
        resourceType: "task",
        resourceId: "task_" + Math.random().toString(36).substr(2, 9),
        details: JSON.stringify({
          taskTitle: "Review monthly reports",
          priority: "High",
          assignedTo: existingUsers[1].id,
          timestamp: new Date(Date.now() - 1800000).toISOString() // 30 minutes ago
        }),
        ipAddress: "192.168.1.100",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        sessionId: "sess_" + Math.random().toString(36).substr(2, 9)
      },
      {
        userId: existingUsers[1].id,
        action: "update",
        resourceType: "task",
        resourceId: "task_" + Math.random().toString(36).substr(2, 9),
        details: JSON.stringify({
          field: "status",
          oldValue: "Pending",
          newValue: "In Progress",
          timestamp: new Date(Date.now() - 900000).toISOString() // 15 minutes ago
        }),
        ipAddress: "192.168.1.101",
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        sessionId: "sess_" + Math.random().toString(36).substr(2, 9)
      },
      
      // User management activities
      {
        userId: existingUsers[0].id,
        action: "create",
        resourceType: "user",
        resourceId: existingUsers[2]?.id || "user_" + Math.random().toString(36).substr(2, 9),
        details: JSON.stringify({
          action: "create_user",
          newUserRole: "Employee",
          department: "Marketing",
          timestamp: new Date(Date.now() - 7200000).toISOString() // 2 hours ago
        }),
        ipAddress: "192.168.1.100",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        sessionId: "sess_" + Math.random().toString(36).substr(2, 9)
      },
      {
        userId: existingUsers[0].id,
        action: "update",
        resourceType: "user",
        resourceId: existingUsers[1].id,
        details: JSON.stringify({
          field: "role",
          oldValue: "Employee",
          newValue: "Coordinator",
          timestamp: new Date(Date.now() - 5400000).toISOString() // 1.5 hours ago
        }),
        ipAddress: "192.168.1.100",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        sessionId: "sess_" + Math.random().toString(36).substr(2, 9)
      },
      
      // Meeting activities
      {
        userId: existingUsers[1].id,
        action: "create",
        resourceType: "meeting",
        resourceId: "meeting_" + Math.random().toString(36).substr(2, 9),
        details: JSON.stringify({
          title: "Weekly Team Standup",
          attendees: [existingUsers[0].id, existingUsers[1].id],
          duration: "30 minutes",
          timestamp: new Date(Date.now() - 3600000).toISOString() // 1 hour ago
        }),
        ipAddress: "192.168.1.101",
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        sessionId: "sess_" + Math.random().toString(36).substr(2, 9)
      },
      
      // Message activities
      {
        userId: existingUsers[2]?.id || existingUsers[0].id,
        action: "create",
        resourceType: "message",
        resourceId: "msg_" + Math.random().toString(36).substr(2, 9),
        details: JSON.stringify({
          recipient: existingUsers[1].id,
          messageLength: 45,
          timestamp: new Date(Date.now() - 600000).toISOString() // 10 minutes ago
        }),
        ipAddress: "192.168.1.102",
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15",
        sessionId: "sess_" + Math.random().toString(36).substr(2, 9)
      },
      
      // System activities
      {
        action: "system_backup",
        resourceType: "system",
        details: JSON.stringify({
          type: "automated_backup",
          size: "2.5GB",
          status: "completed",
          timestamp: new Date(Date.now() - 86400000).toISOString() // 24 hours ago
        }),
        ipAddress: "system",
        userAgent: "system",
        sessionId: "system_backup_daily"
      },
      
      // Data access activities
      {
        userId: existingUsers[0].id,
        action: "view",
        resourceType: "analytics",
        details: JSON.stringify({
          report: "Performance Dashboard",
          filters: { department: "all", period: "last_30_days" },
          timestamp: new Date(Date.now() - 1200000).toISOString() // 20 minutes ago
        }),
        ipAddress: "192.168.1.100",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        sessionId: "sess_" + Math.random().toString(36).substr(2, 9)
      }
    ];

    // Insert the sample audit logs
    await db.insert(auditLogs).values(sampleAuditLogs);
    
    console.log(`Successfully seeded ${sampleAuditLogs.length} audit log entries`);
  } catch (error) {
    console.error('Error seeding audit logs:', error);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  seedAuditLogs().then(() => process.exit(0));
}