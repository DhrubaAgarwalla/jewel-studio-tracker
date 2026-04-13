-- Patch: Add missing columns from v4 update
-- Run this AFTER the original supabase_migration_v4.sql

-- 1. Add source_type and source_id to ledger_entries
ALTER TABLE ledger_entries ADD COLUMN IF NOT EXISTS source_type TEXT DEFAULT '';
ALTER TABLE ledger_entries ADD COLUMN IF NOT EXISTS source_id UUID DEFAULT NULL;

-- 2. Add cost_paid_by to sales
ALTER TABLE sales ADD COLUMN IF NOT EXISTS cost_paid_by TEXT DEFAULT '';
