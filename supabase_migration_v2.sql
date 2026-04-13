-- =============================================
-- Migration v2: Add direct cost fields + recurring support
-- Run this AFTER the initial supabase_schema.sql
-- =============================================

-- Add direct total cost fields to sales (our_cost_per_img stays as info-only)
ALTER TABLE sales ADD COLUMN IF NOT EXISTS our_cost NUMERIC DEFAULT 0;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS partner_cost NUMERIC DEFAULT 0;

-- Add recurring group to monthly expenses for auto-recurring
ALTER TABLE monthly_expenses ADD COLUMN IF NOT EXISTS recurring_group TEXT DEFAULT NULL;

-- Index for recurring group lookup
CREATE INDEX IF NOT EXISTS idx_monthly_expenses_group ON monthly_expenses(recurring_group);
