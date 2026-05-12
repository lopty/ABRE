import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

// Configure Neon for serverless environments
neonConfig.webSocketConstructor = ws;
neonConfig.useSecureWebSocket = true;
neonConfig.pipelineConnect = false;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Create pool with optimized configuration for performance
export const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  max: 5, // Increased connection limit for better performance
  idleTimeoutMillis: 30000, // Extended idle timeout
  connectionTimeoutMillis: 10000, // Extended connection timeout
  maxUses: 100, // More reuses per connection
  allowExitOnIdle: false, // Keep pool alive
});

export const db = drizzle({ client: pool, schema });

// Add error handling for connection issues
pool.on('error', (err) => {
  console.error('Database connection error:', err);
});

// Graceful shutdown handling
process.on('SIGINT', () => {
  pool.end().then(() => {
    console.log('Database pool closed.');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  pool.end().then(() => {
    console.log('Database pool closed.');
    process.exit(0);
  });
});
