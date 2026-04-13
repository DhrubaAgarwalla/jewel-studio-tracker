-- =============================================
-- Migration V4: Multi-Partner Ledger System
-- =============================================

-- 1. New ledger_entries table (per-person CR/DB transactions)
CREATE TABLE IF NOT EXISTS ledger_entries (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  partner TEXT NOT NULL CHECK (partner IN ('mukul', 'abhishek', 'manish')),
  type TEXT NOT NULL CHECK (type IN ('cr', 'db')),
  amount NUMERIC NOT NULL DEFAULT 0,
  payment_method TEXT DEFAULT 'cash' CHECK (payment_method IN ('cash', 'upi', 'other')),
  note TEXT DEFAULT '',
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  sale_id UUID REFERENCES sales(id) ON DELETE SET NULL,
  source_type TEXT DEFAULT '',
  source_id UUID DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Add new columns to sales
ALTER TABLE sales ADD COLUMN IF NOT EXISTS cost NUMERIC DEFAULT 0;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS cost_per_img NUMERIC DEFAULT 0;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'cash';
ALTER TABLE sales ADD COLUMN IF NOT EXISTS credited_to TEXT DEFAULT '';
ALTER TABLE sales ADD COLUMN IF NOT EXISTS cost_paid_by TEXT DEFAULT '';

-- 3. Add paid_by to monthly_expenses & misc_expenses
ALTER TABLE monthly_expenses ADD COLUMN IF NOT EXISTS paid_by TEXT DEFAULT '';
ALTER TABLE misc_expenses ADD COLUMN IF NOT EXISTS paid_by TEXT DEFAULT '';

-- 4. RLS for ledger_entries
ALTER TABLE ledger_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all on ledger_entries" ON ledger_entries FOR ALL USING (true) WITH CHECK (true);

-- 5. Indexes
CREATE INDEX IF NOT EXISTS idx_ledger_entries_partner ON ledger_entries(partner);
CREATE INDEX IF NOT EXISTS idx_ledger_entries_date ON ledger_entries(date);
CREATE INDEX IF NOT EXISTS idx_ledger_entries_sale ON ledger_entries(sale_id);

-- 6. Update default profit split to represent 3-way split
UPDATE settings SET value = '33.33' WHERE key = 'profit_split_percent';

-- 7. Clear old data (fresh start as requested)
DELETE FROM sale_expenses;
DELETE FROM sales;
DELETE FROM monthly_expenses;
DELETE FROM misc_expenses;
DELETE FROM ledger;
