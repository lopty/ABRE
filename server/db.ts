import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from "@shared/schema";

// Standard PostgreSQL driver (node-postgres). Works with Azure Database for PostgreSQL and with Neon alike,
// so the same build runs on either during the move. SSL comes from the connection string (?sslmode=require).
const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  maxUses: 100,
  allowExitOnIdle: false,
});

export const db = drizzle({ client: pool, schema });

pool.on('error', (err) => {
  console.error('Database connection error:', err);
});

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
