import { db } from './db';
import { sql } from 'drizzle-orm';

export async function runMigrations() {
  try {
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS industry TEXT DEFAULT 'general'`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS logo TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS primary_color TEXT DEFAULT '#2563eb'`);
    console.log('[Migrations] Branch schema up to date');
  } catch (error) {
    console.error('[Migrations] Error running migrations:', error);
  }
}
