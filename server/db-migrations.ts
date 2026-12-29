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

    // Phase 3B: UAE compliance - leads source + commissions VAT + co-broker
    await db.execute(sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS source TEXT`);
    await db.execute(sql`ALTER TABLE commissions ADD COLUMN IF NOT EXISTS vat_rate DECIMAL(5,2) DEFAULT 5`);
    await db.execute(sql`ALTER TABLE commissions ADD COLUMN IF NOT EXISTS vat_amount DECIMAL(15,2)`);
    await db.execute(sql`ALTER TABLE commissions ADD COLUMN IF NOT EXISTS co_broker_name TEXT`);
    await db.execute(sql`ALTER TABLE commissions ADD COLUMN IF NOT EXISTS co_broker_company TEXT`);
    await db.execute(sql`ALTER TABLE commissions ADD COLUMN IF NOT EXISTS co_broker_share_percent DECIMAL(5,2)`);
    await db.execute(sql`ALTER TABLE commissions ADD COLUMN IF NOT EXISTS co_broker_amount DECIMAL(15,2)`);

    // Vehicle CRM linking columns
    await db.execute(sql`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES clients(id) ON DELETE SET NULL`);
    await db.execute(sql`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS assigned_user_id UUID REFERENCES users(id) ON DELETE SET NULL`);

    // Branch isolation: branch-specific Amani Knowledge + Inventory
    await db.execute(sql`ALTER TABLE aria_knowledge_base ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES branches(id) ON DELETE SET NULL`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES branches(id) ON DELETE SET NULL`);

    // Inventory client linking + vehicle photos
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES clients(id) ON DELETE SET NULL`);
    await db.execute(sql`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'`);

    // Inventory listing category (secondary | offplan | rental)
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS listing_category TEXT DEFAULT 'secondary'`);

    // Branch branding fields for invoices/quotations
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS website TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS address TEXT DEFAULT ''`);

    // Maintenance tickets + vehicle rental enhancements
    await db.execute(sql`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS security_deposit DECIMAL(10,2)`);
    await db.execute(sql`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS rental_amount DECIMAL(10,2)`);
    await db.execute(sql`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS rental_type TEXT DEFAULT 'daily_rental'`);
    await db.execute(sql`ALTER TABLE expenses ADD COLUMN IF NOT EXISTS maintenance_ticket_id UUID`);

    // Mileage tracking for rentals
    await db.execute(sql`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS mileage_limit INTEGER`);
    await db.execute(sql`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS mileage_start INTEGER`);
    await db.execute(sql`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS mileage_return INTEGER`);

    // Rental payments tracking
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS rental_payments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
        deal_id UUID REFERENCES deals(id) ON DELETE SET NULL,
        amount DECIMAL(10,2) NOT NULL,
        currency TEXT DEFAULT 'AED',
        due_date TIMESTAMP NOT NULL,
        paid_at TIMESTAMP,
        status TEXT NOT NULL DEFAULT 'pending',
        payment_method TEXT,
        period TEXT,
        notes TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS maintenance_tickets (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
        type TEXT NOT NULL DEFAULT 'vehicle',
        vehicle_id UUID REFERENCES vehicles(id) ON DELETE SET NULL,
        property_id UUID REFERENCES inventory(id) ON DELETE SET NULL,
        deal_id UUID REFERENCES deals(id) ON DELETE SET NULL,
        client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        description TEXT,
        category TEXT DEFAULT 'other',
        priority TEXT DEFAULT 'normal',
        status TEXT DEFAULT 'open',
        responsibility TEXT DEFAULT 'company',
        assigned_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        scheduled_date TIMESTAMP,
        completed_date TIMESTAMP,
        estimated_cost DECIMAL(10,2),
        actual_cost DECIMAL(10,2),
        bill_to TEXT DEFAULT 'company',
        invoice_url TEXT,
        notes TEXT,
        source TEXT DEFAULT 'manual',
        created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Phase 3C: Car Rental Fleet module
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS vehicles (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
        make TEXT NOT NULL,
        model TEXT NOT NULL,
        year INTEGER,
        color TEXT,
        plate_number TEXT NOT NULL,
        chassis_number TEXT,
        category TEXT NOT NULL DEFAULT 'standard',
        status TEXT NOT NULL DEFAULT 'available',
        daily_rate DECIMAL(10,2),
        weekly_rate DECIMAL(10,2),
        monthly_rate DECIMAL(10,2),
        mileage INTEGER,
        fuel_type TEXT DEFAULT 'petrol',
        transmission TEXT DEFAULT 'automatic',
        seats INTEGER DEFAULT 5,
        mulkiya_expiry TIMESTAMP,
        insurance_expiry TIMESTAMP,
        insurance_company TEXT,
        salik_tag TEXT,
        notes TEXT,
        current_renter_name TEXT,
        current_renter_phone TEXT,
        rental_start_date TIMESTAMP,
        rental_end_date TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS vehicle_fines (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        fine_date TIMESTAMP,
        amount DECIMAL(10,2) NOT NULL,
        description TEXT,
        fine_number TEXT,
        location TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        paid_date TIMESTAMP,
        notes TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Seed fleet vehicles (idempotent - skip if already seeded)
    const orgRow = await db.execute(sql`SELECT id FROM organizations LIMIT 1`);
    const orgId = (orgRow.rows[0] as any)?.id;
    if (orgId) {
      const existingCount = await db.execute(sql`SELECT COUNT(*) as cnt FROM vehicles WHERE organization_id = ${orgId}`);
      const cnt = parseInt((existingCount.rows[0] as any)?.cnt ?? '0');
      if (cnt === 0) {
        // 2022 Audi A6 fleet
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,insurance_expiry,mulkiya_expiry) VALUES (${orgId},'Audi','A6',2022,'F 52801','WAUZZZF23NN019336','luxury','available','Gulf Insurance Group',NULL,'2026-05-13')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,insurance_expiry,mulkiya_expiry) VALUES (${orgId},'Audi','A6',2022,'F 30262','WAUZZZF26NN019508','luxury','available','Gulf Insurance Group',NULL,'2026-05-13')`);
        // 2025 Mitsubishi Attrage DD fleet
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94108 DD','MMDAFT6J9SH002159','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94109 DD','MMDAFT6J0SH002289','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94130 DD','MMDAFT6J8SH002184','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','ASX',2025,'94116 DD','JE4LPT1U1SU700669','standard','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'91427 DD','MMDAFT6J1SH002219','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94128 DD','MMDAFT6J8SH002279','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'91434 DD','MMDAFT6J7SH002239','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Xpander',2025,'94115 DD','MK2L6T1Y7SN000671','standard','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94126 DD','MMDAFT6J9SH002162','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94129 DD','MMDAFT6JXSH002087','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'91432 DD','MMDAFT6JXSH002185','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Xpander',2025,'91436 DD','MK2L6T1Y6SN000645','standard','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'91438 DD','MMDAFT6J9SH002100','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94110 DD','MMDAFT6J8SH002282','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94122 DD','MMDAFT6J7SH002158','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'91430 DD','MMDAFT6JXSH002283','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94134 DD','MMDAFT6J0SH002261','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94118 DD','MMDAFT6J6SH002278','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94107 DD','MMDAFT6J7SH002273','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','ASX',2025,'91437 DD','JE4LPT1U0SU700310','standard','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Xpander',2025,'91435 DD','MK2L6T1Y7SN000654','standard','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94124 DD','MMDAFT6J8SH002105','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94120 DD','MMDAFT6J6SH002202','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','ASX',2025,'94121 DD','JE4LPT1U1SU700235','standard','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94132 DD','MMDAFT6J7SH002161','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Xpander',2025,'94112 DD','MK2L6T1Y7SN000704','standard','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Xpander',2025,'91425 DD','MK2L6T1Y6SN000581','standard','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Outlander',2025,'94133 DD','JE4M4W181SZ711837','suv','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94125 DD','MMDAFT6J9SH002095','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'91428 DD','MMDAFT6JXSH002235','economy','available','Gulf Insurance Group','2026-05-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2025,'94131 DD','MMDAFT6J7SH002189','economy','available','Gulf Insurance Group','2026-05-19')`);
        // 2024 Mitsubishi R-plate fleet
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Outlander',2024,'R 50157','JE4M4W184RZ708988','suv','available','Gulf Insurance Group','2026-07-31')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'R 83119','MMDAFT6J0RH011598','economy','available','Gulf Insurance Group','2026-07-31')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Outlander',2024,'R 16520','JE4M4W182RZ708066','suv','available','Gulf Insurance Group','2026-07-31')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'R 76561','MMDAFT6J2RH011327','economy','available','Gulf Insurance Group','2026-07-31')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'R 45907','MMDAFT6J2RH011523','economy','available','Gulf Insurance Group','2026-07-31')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'R 80443','MMDAFT6J1RH011576','economy','available','Gulf Insurance Group','2026-07-31')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'R 58920','MMDAFT6J3RH011529','economy','available','Gulf Insurance Group','2026-07-31')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'R 78523','MMDAFT6J2RH011490','economy','available','Gulf Insurance Group','2026-07-31')`);
        // 2025 Nissan Sunny fleet
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55310 EE','MDHBN7AD2SG505200','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'N 93016','MDHBN7AD3SG504363','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'O 80438','MDHBN7AD3SG504248','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55308 EE','MDHBN7AD3SG504394','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55304 EE','MDHBN7AD3SG504198','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'O 85411','MDHBN7AD2SG505195','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55298 EE','MDHBN7AD5SG504851','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55312 EE','MDHBN7AD3SG504220','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55317 EE','MDHBN7AD2SG505259','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55318 EE','MDHBN7AD3SG504380','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'O 81675','MDHBN7AD5SG504381','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'N 87681','MDHBN7AD2SG505262','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55297 EE','MDHBN7AD5SG505160','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55307 EE','MDHBN7AD3SG504427','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55314 EE','MDHBN7AD6SG504373','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'N 86590','MDHBN7AD2SG505228','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55302 EE','MDHBN7AD6SG504499','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'N 89637','MDHBN7AD3SG504377','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55319 EE','MDHBN7AD2SG505181','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55296 EE','MDHBN7AD6SG504695','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55295 EE','MDHBN7AD3SG503729','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55305 EE','MDHBN7AD2SG505214','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'N 80655','MDHBN7AD3SG504413','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55315 EE','MDHBN7AD3SG503715','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55301 EE','MDHBN7AD3SG504217','economy','available','Gulf Insurance Group','2026-09-01')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Nissan','Sunny',2025,'55309 EE','MDHBN7AD5SG505188','economy','available','Gulf Insurance Group','2026-09-01')`);
        // Luxury / premium vehicles
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Porsche','Cayenne',2023,'K 78707','WP1BA2AY8PDA24148','luxury','available','Gulf Insurance Group','2026-10-19')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Land Rover','Range Rover',2024,'O 13585','SALKA9BU6RA219555','luxury','available','Gulf Insurance Group','2026-12-21')`);
        // 2024 Mitsubishi CC-plate fleet
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'43037 CC','MMDAFT6J9RH011437','economy','available','Gulf Insurance Group','2026-12-21')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'94027 CC','MMDAFT6J6RH011072','economy','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'94032 CC','MMDAFT6J5RH010950','economy','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','ASX',2024,'98910 CC','JE4LPT1U0RU709275','standard','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Xpander',2024,'82036 CC','MK2L6T1Y9RN000388','standard','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'94030 CC','MMDAFT6J2RH010940','economy','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'94025 CC','MMDAFT6J6RH011055','economy','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'94028 CC','MMDAFT6J5RH010981','economy','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'98907 CC','MMDAFT6J7RH010836','economy','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','ASX',2024,'82037 CC','JE4LPT1U0RU709101','standard','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Airtrek',2024,'98905 CC','MMDAFT6J7RH010996','standard','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','ASX',2024,'82034 CC','JE4LPT1U1RU708300','standard','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','ASX',2024,'82033 CC','JE4LPT1U1RU708362','standard','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','ASX',2024,'82038 CC','JE4LPT1U0RU709146','standard','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'98908 CC','MMDAFT6J1RH010962','economy','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'94026 CC','MMDAFT6J4RH010812','economy','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'94029 CC','MMDAFT6J7RH011047','economy','available','Gulf Insurance Group','2027-01-25')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2024,'98906 CC','MMDAFT6J1RH010993','economy','available','Gulf Insurance Group','2027-01-25')`);
        // Premium SUVs
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Cadillac','Escalade',2023,'N 75214','1GYS47KL1PR134769','luxury','available','Gulf Insurance Group','2027-02-10')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Chevrolet','Suburban',2023,'V 52746','1GNSK9KD7PR143242','suv','available','Gulf Insurance Group','2027-02-10')`);
        // 2022 Mitsubishi Attrage X-plate
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2022,'X 98546','MMDAFT6J7NH002956','economy','available','Gulf Insurance Group','2027-03-09')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2022,'X 97109','MMDAFT6J6NH002978','economy','available','Gulf Insurance Group','2027-03-09')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Mitsubishi','Attrage',2022,'X 97103','MMDAFT6J7NH002746','economy','available','Gulf Insurance Group','2027-03-09')`);
        await db.execute(sql`INSERT INTO vehicles (organization_id,make,model,year,plate_number,chassis_number,category,status,insurance_company,mulkiya_expiry) VALUES (${orgId},'Cadillac','Escalade',2023,'D 12923','1GYS47KL4PR280616','luxury','available','Gulf Insurance Group','2027-03-16')`);
        console.log('[Migrations] Fleet vehicles seeded successfully');
      }
    }

    // Make rental_payments.vehicle_id nullable so payments work for any deal type
    await db.execute(sql`ALTER TABLE rental_payments ALTER COLUMN vehicle_id DROP NOT NULL`);

    // Link deals to vehicles (for car rental balance sheet)
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS vehicle_id UUID REFERENCES vehicles(id) ON DELETE SET NULL`);

    // Overage rate per km for mileage calculations
    await db.execute(sql`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS overage_rate_per_km DECIMAL(10,2) DEFAULT 1.00`);

    // CRM contact type
    await db.execute(sql`ALTER TABLE clients ADD COLUMN IF NOT EXISTS contact_type TEXT DEFAULT 'client'`);

    // Documents (quotations, invoices, maintenance invoices)
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS documents (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        branch_id UUID REFERENCES branches(id) ON DELETE SET NULL,
        deal_id UUID REFERENCES deals(id) ON DELETE SET NULL,
        client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
        document_type TEXT NOT NULL DEFAULT 'quotation',
        status TEXT NOT NULL DEFAULT 'draft',
        document_number TEXT NOT NULL,
        subject TEXT NOT NULL DEFAULT '',
        line_items JSONB DEFAULT '[]',
        subtotal DECIMAL(15,2) DEFAULT 0,
        vat_total DECIMAL(15,2) DEFAULT 0,
        grand_total DECIMAL(15,2) DEFAULT 0,
        currency TEXT DEFAULT 'AED',
        notes TEXT,
        terms TEXT,
        valid_until TIMESTAMP,
        due_date TIMESTAMP,
        sent_at TIMESTAMP,
        created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // External agents (off-system referrers/brokers for commission tracking)
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS external_agents (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        email TEXT,
        phone TEXT,
        company TEXT,
        notes TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);
    await db.execute(sql`ALTER TABLE commissions ADD COLUMN IF NOT EXISTS external_agent_id UUID REFERENCES external_agents(id) ON DELETE SET NULL`);

    // Personal email signature & ARIA auto-reply fields on users
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS personal_sig_enabled BOOLEAN DEFAULT false`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS personal_sig_company_name TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS personal_sig_social_linkedin TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS personal_sig_social_instagram TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS personal_sig_social_facebook TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS personal_sig_social_twitter TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS personal_sig_social_youtube TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS personal_aria_auto_reply_enabled BOOLEAN DEFAULT false`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS personal_aria_auto_reply_minutes INTEGER DEFAULT 30`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS personal_aria_biz_hours_start TEXT DEFAULT '09:00'`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS personal_aria_biz_hours_end TEXT DEFAULT '18:00'`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS personal_aria_biz_timezone TEXT DEFAULT 'Asia/Dubai'`);
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS personal_aria_biz_days TEXT[] DEFAULT '{monday,tuesday,wednesday,thursday,friday}'`);

    // Branch-level branding & settings columns
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS company_display_name TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS email_signature_enabled BOOLEAN DEFAULT false`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS social_linkedin TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS social_instagram TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS social_facebook TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS social_twitter TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS social_youtube TEXT DEFAULT ''`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS aria_auto_reply_enabled BOOLEAN DEFAULT false`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS aria_auto_reply_after_minutes INTEGER DEFAULT 30`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS business_hours_start TEXT DEFAULT '09:00'`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS business_hours_end TEXT DEFAULT '18:00'`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS business_timezone TEXT DEFAULT 'Asia/Dubai'`);
    await db.execute(sql`ALTER TABLE branches ADD COLUMN IF NOT EXISTS business_days TEXT[] DEFAULT '{monday,tuesday,wednesday,thursday,friday}'`);

    // Property management fields for rental & sale inventory
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS contract_expiry_date TIMESTAMP`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS move_in_date TIMESTAMP`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS move_out_date TIMESTAMP`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS security_deposit_amount DECIMAL(10,2)`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS security_deposit_type TEXT`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS security_deposit_cheque_number TEXT`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS dewa_account_number TEXT`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS dewa_registration_date TIMESTAMP`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS chiller_account_number TEXT`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS chiller_provider TEXT`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS rental_cheques JSONB DEFAULT '[]'`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS rental_contract JSONB DEFAULT '{}'`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS property_inventory_list JSONB DEFAULT '[]'`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS service_fee_amount DECIMAL(10,2)`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS service_fee_period TEXT`);
    await db.execute(sql`ALTER TABLE inventory ADD COLUMN IF NOT EXISTS service_fee_portal_url TEXT`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS notification_preferences (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        category TEXT NOT NULL,
        in_app BOOLEAN NOT NULL DEFAULT true,
        email BOOLEAN NOT NULL DEFAULT true,
        telegram BOOLEAN NOT NULL DEFAULT false,
        updated_at TIMESTAMP DEFAULT NOW(),
        CONSTRAINT notif_pref_user_category_uniq UNIQUE (user_id, category)
      )
    `);

    // WhatsApp phone on users (for staff notifications + staff identification)
    await db.execute(sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS whatsapp_phone TEXT`);

    // WhatsApp messages table (customer ↔ ARIA/staff conversations)
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS whatsapp_messages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        contact_phone TEXT NOT NULL,
        contact_name TEXT,
        direction TEXT NOT NULL DEFAULT 'inbound',
        message_text TEXT NOT NULL,
        wa_message_id TEXT,
        sent_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        is_aria_reply BOOLEAN DEFAULT FALSE,
        sent_at TIMESTAMP DEFAULT NOW(),
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_org_phone ON whatsapp_messages(organization_id, contact_phone)`);

    // Meta Ads Integration settings on organizations
    await db.execute(sql`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS meta_page_access_token TEXT`);
    await db.execute(sql`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS meta_webhook_verify_token TEXT DEFAULT 'abre_meta_verify'`);
    await db.execute(sql`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS meta_whatsapp_phone_number_id TEXT`);
    await db.execute(sql`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS meta_page_id TEXT`);
    await db.execute(sql`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS meta_default_assignee_id UUID REFERENCES users(id) ON DELETE SET NULL`);
    await db.execute(sql`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS meta_leadgen_enabled BOOLEAN DEFAULT FALSE`);
    await db.execute(sql`ALTER TABLE organizations ADD COLUMN IF NOT EXISTS meta_whatsapp_enabled BOOLEAN DEFAULT FALSE`);

    // CRM Email Campaigns — rate-throttled bulk email queue
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS crm_email_campaigns (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        subject TEXT NOT NULL,
        body_html TEXT NOT NULL,
        recipients JSONB NOT NULL DEFAULT '[]',
        attachments JSONB,
        rate_per_hour INTEGER NOT NULL DEFAULT 0,
        sent_count INTEGER NOT NULL DEFAULT 0,
        total_count INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending',
        next_send_at TIMESTAMP DEFAULT NOW(),
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Email open tracking & bounce detection
    await db.execute(sql`ALTER TABLE clients ADD COLUMN IF NOT EXISTS email_bounced BOOLEAN DEFAULT FALSE`);
    await db.execute(sql`ALTER TABLE clients ADD COLUMN IF NOT EXISTS email_bounced_at TIMESTAMP`);
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS email_tracking (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
        email_message_id TEXT,
        recipient_email TEXT NOT NULL,
        tracking_pixel_id UUID NOT NULL UNIQUE,
        open_count INTEGER NOT NULL DEFAULT 0,
        first_opened_at TIMESTAMP,
        last_opened_at TIMESTAMP,
        bounced BOOLEAN NOT NULL DEFAULT FALSE,
        bounced_at TIMESTAMP,
        bounce_reason TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Inventory image upload storage
    await db.execute(sql`ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'`);

    // Email outreach campaign tracking
    await db.execute(sql`ALTER TABLE email_tracking ADD COLUMN IF NOT EXISTS campaign_type TEXT NOT NULL DEFAULT 'general'`);
    await db.execute(sql`ALTER TABLE email_tracking ADD COLUMN IF NOT EXISTS campaign_name TEXT`);

    // Deal cheques (PDC) and signed contract
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS cheques JSONB DEFAULT '[]'`);
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS contract_file_url TEXT`);

    // Multiple contract file uploads
    await db.execute(sql`ALTER TABLE deals ADD COLUMN IF NOT EXISTS contract_files JSONB DEFAULT '[]'`);

    console.log('[Migrations] All schemas up to date');
  } catch (error) {
    console.error('[Migrations] Error running migrations:', error);
  }
}
