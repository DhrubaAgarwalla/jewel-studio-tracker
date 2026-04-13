-- =============================================
-- Migration v3: Add ledger owner field
-- Run this AFTER migration v2
-- =============================================

-- Add owner to ledger (admin or partner)
ALTER TABLE ledger ADD COLUMN IF NOT EXISTS owner TEXT DEFAULT 'admin';

-- Index for owner lookup
CREATE INDEX IF NOT EXISTS idx_ledger_owner ON ledger(owner);
