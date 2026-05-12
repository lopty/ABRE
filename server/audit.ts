import { Request, Response, NextFunction } from 'express';
import { db } from './db.js';
import { auditLogs, insertAuditLogSchema } from '../shared/schema.js';

interface AuditLogData {
  userId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details: string;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
}

// Create audit log entry
export async function createAuditLog(data: AuditLogData) {
  try {
    const auditLogData = insertAuditLogSchema.parse(data);
    await db.insert(auditLogs).values(auditLogData);
  } catch (error) {
    console.error('Failed to create audit log:', error);
    // Don't throw error to avoid breaking the main operation
  }
}

// Extract IP address from request
export function getClientIP(req: Request): string {
  return (req.headers['x-forwarded-for'] as string)?.split(',')[0] ||
         req.connection.remoteAddress ||
         req.socket.remoteAddress ||
         'unknown';
}

// Audit middleware for automatic logging
export function auditMiddleware(action: string, resourceType: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const originalSend = res.send;
    
    res.send = function(data) {
      // Log the action after successful response
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const userId = (req as any).user?.id;
        const resourceId = req.params.id || req.body.id;
        
        createAuditLog({
          userId,
          action,
          resourceType,
          resourceId,
          details: JSON.stringify({
            method: req.method,
            url: req.originalUrl,
            body: req.method !== 'GET' ? req.body : undefined,
            params: req.params,
            query: req.query,
            statusCode: res.statusCode
          }),
          ipAddress: getClientIP(req),
          userAgent: req.headers['user-agent'],
          sessionId: req.sessionID
        });
      }
      
      return originalSend.call(this, data);
    };
    
    next();
  };
}

// Manual audit logging functions
export async function logUserLogin(req: Request, userId: string) {
  await createAuditLog({
    userId,
    action: 'login',
    resourceType: 'authentication',
    details: JSON.stringify({
      loginMethod: 'password',
      userAgent: req.headers['user-agent'],
      timestamp: new Date().toISOString()
    }),
    ipAddress: getClientIP(req),
    userAgent: req.headers['user-agent'],
    sessionId: req.sessionID
  });
}

export async function logUserLogout(req: Request, userId: string) {
  await createAuditLog({
    userId,
    action: 'logout',
    resourceType: 'authentication',
    details: JSON.stringify({
      sessionDuration: 'unknown', // Could calculate if we track login time
      timestamp: new Date().toISOString()
    }),
    ipAddress: getClientIP(req),
    userAgent: req.headers['user-agent'],
    sessionId: req.sessionID
  });
}

export async function logTaskAction(req: Request, action: string, taskId: string, additionalData?: any) {
  const userId = (req as any).user?.id;
  
  await createAuditLog({
    userId,
    action,
    resourceType: 'task',
    resourceId: taskId,
    details: JSON.stringify({
      taskId,
      action,
      additionalData,
      timestamp: new Date().toISOString()
    }),
    ipAddress: getClientIP(req),
    userAgent: req.headers['user-agent'],
    sessionId: req.sessionID
  });
}

export async function logUserAction(req: Request, action: string, targetUserId: string, additionalData?: any) {
  const userId = (req as any).user?.id;
  
  await createAuditLog({
    userId,
    action,
    resourceType: 'user',
    resourceId: targetUserId,
    details: JSON.stringify({
      targetUserId,
      action,
      additionalData,
      timestamp: new Date().toISOString()
    }),
    ipAddress: getClientIP(req),
    userAgent: req.headers['user-agent'],
    sessionId: req.sessionID
  });
}

export async function logSystemAction(action: string, resourceType: string, details: any) {
  await createAuditLog({
    action,
    resourceType,
    details: JSON.stringify({
      action,
      resourceType,
      ...details,
      timestamp: new Date().toISOString()
    }),
    ipAddress: 'system',
    userAgent: 'system'
  });
}