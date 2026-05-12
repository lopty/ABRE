// Enhanced admin security middleware for Team-IT Platform
import type { Request, Response, NextFunction } from 'express';

// Secure admin key stored as environment variable (in production, use proper secrets management)
const ADMIN_SECURITY_KEY = process.env.ADMIN_SECURITY_KEY || 'replit123admin';

// IP whitelist for admin access (in production, configure properly)
const ADMIN_IP_WHITELIST = [
  '127.0.0.1',
  'localhost',
  // Add your authorized IP addresses here
];

// Rate limiting for admin routes
const adminRequestCounts = new Map();
const ADMIN_RATE_LIMIT = 100; // requests per hour
const RATE_LIMIT_WINDOW = 60 * 60 * 1000; // 1 hour

export const enhancedAdminSecurity = (req: Request, res: Response, next: NextFunction) => {
  const clientIP = req.headers['x-forwarded-for'] || req.connection.remoteAddress || req.socket.remoteAddress;
  const adminKey = req.headers['x-admin-key'];
  const userAgent = req.headers['user-agent'];
  
  // Log all admin access attempts
  console.log(`[ADMIN ACCESS ATTEMPT] IP: ${clientIP}, User-Agent: ${userAgent}, Path: ${req.path}, Time: ${new Date().toISOString()}`);
  
  // Check admin key
  if (!adminKey || adminKey !== ADMIN_SECURITY_KEY) {
    console.warn(`[ADMIN ACCESS DENIED] Invalid or missing admin key from IP: ${clientIP}`);
    return res.status(403).json({ 
      message: 'Access denied. Invalid admin credentials.',
      error: 'INVALID_ADMIN_KEY'
    });
  }
  
  // Rate limiting check
  const now = Date.now();
  const requestKey = `${clientIP}:admin`;
  const requests = adminRequestCounts.get(requestKey) || [];
  
  // Clean old requests outside the window
  const validRequests = requests.filter((timestamp: number) => now - timestamp < RATE_LIMIT_WINDOW);
  
  if (validRequests.length >= ADMIN_RATE_LIMIT) {
    console.warn(`[ADMIN RATE LIMIT] IP ${clientIP} exceeded admin rate limit`);
    return res.status(429).json({ 
      message: 'Too many admin requests. Please try again later.',
      error: 'ADMIN_RATE_LIMIT_EXCEEDED'
    });
  }
  
  // Add current request timestamp
  validRequests.push(now);
  adminRequestCounts.set(requestKey, validRequests);
  
  // Security headers for admin routes
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  
  console.log(`[ADMIN ACCESS GRANTED] IP: ${clientIP}, Path: ${req.path}`);
  next();
};

// Simple admin authentication for platform admin routes
export const adminAuth = (req: any, res: Response, next: NextFunction) => {
  const adminKey = req.headers['x-admin-key'];
  
  if (!adminKey || adminKey !== ADMIN_SECURITY_KEY) {
    return res.status(403).json({ message: 'Admin access denied' });
  }
  
  next();
};