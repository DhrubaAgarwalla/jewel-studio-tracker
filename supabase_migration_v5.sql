-- Optional upgrade from v4. Apply only when ready to switch the live app.
-- Existing records are validated in place. Any incompatible row aborts the change.
BEGIN;
ALTER TABLE ledger_entries
  DROP CONSTRAINT IF EXISTS ledger_entries_partner_check,
  ADD CONSTRAINT ledger_entries_partner_check CHECK (partner IN ('mukul', 'abhishek'));

ALTER TABLE sales
  ADD CONSTRAINT sales_credited_to_check CHECK (credited_to IN ('', 'mukul', 'abhishek')),
  ADD CONSTRAINT sales_cost_paid_by_check CHECK (cost_paid_by IN ('', 'mukul', 'abhishek'));
ALTER TABLE monthly_expenses
  ADD CONSTRAINT monthly_expenses_paid_by_check CHECK (paid_by IN ('', 'mukul', 'abhishek'));
ALTER TABLE misc_expenses
  ADD CONSTRAINT misc_expenses_paid_by_check CHECK (paid_by IN ('', 'mukul', 'abhishek'));

INSERT INTO settings (key, value) VALUES ('profit_split_percent', '50')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
COMMIT;
