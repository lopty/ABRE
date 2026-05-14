import { db } from './db';
import { sql } from 'drizzle-orm';

export async function runMigrations() {
  try {
    // Branch branding columns
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS industry TEXT DEFAULT 'general'`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS logo TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS primary_color TEXT DEFAULT '#2563eb'`);

    // Expenses table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS expenses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
        created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        description TEXT,
        amount DECIMAL(15,2) NOT NULL,
        currency TEXT DEFAULT 'AED',
        category TEXT NOT NULL DEFAULT 'general',
        status TEXT NOT NULL DEFAULT 'pending',
        date TIMESTAMP NOT NULL,
        receipt_url TEXT,
        notes TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Time-off requests table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS time_off_requests (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type TEXT NOT NULL DEFAULT 'vacation',
        start_date TIMESTAMP NOT NULL,
        end_date TIMESTAMP NOT NULL,
        total_days DECIMAL(4,1) NOT NULL,
        reason TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
        approved_at TIMESTAMP,
        rejection_reason TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Industry column on deals table
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS industry TEXT DEFAULT 'real_estate'`);

    // Industry column on leads table
    await db.execute(sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS industry TEXT DEFAULT 'real_estate'`);

    // Industry column on inventory table
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS industry TEXT DEFAULT 'real_estate'`);

    // Department functions and coordinators
    await db.execute(sql`ALTER TABLE departments ADD COLUMN IF NOT EXISTS functions TEXT[] DEFAULT '{}'`);
    await db.execute(sql`ALTER TABLE departments ADD COLUMN IF NOT EXISTS coordinator_ids TEXT[] DEFAULT '{}'`);

    // Allow departments to be HQ-level (no branch) — company-wide scope
    await db.execute(sql`ALTER TABLE departments ALTER COLUMN branch_id DROP NOT NULL`);

    // RERA agent compliance fields on users
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS rera_card_number TEXT`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS rera_card_expiry TEXT`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS emirates_id TEXT`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS emirates_id_expiry TEXT`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS visa_expiry TEXT`);

    // RERA legal form fields on deals
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS form_a_number TEXT`);
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS form_a_date TEXT`);
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS form_b_number TEXT`);
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS form_b_date TEXT`);
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS form_f_number TEXT`);
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS form_f_date TEXT`);
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS noc_status TEXT`);
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS noc_date TEXT`);
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS dld_transfer_number TEXT`);
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS dld_transfer_date TEXT`);
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS ejari_number TEXT`);
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS ejari_date TEXT`);

    console.log('[Migrations] All schemas up to date');
  } catch (error) {
    console.error('[Migrations] Error running migrations:', error);
  }
}
