-- =============================================
-- AI Image Gen — Expense & Sales Tracker
-- Supabase Schema
-- =============================================

-- Settings table (profit split %, etc.)
CREATE TABLE IF NOT EXISTS settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  key TEXT UNIQUE NOT NULL,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Insert default profit split
INSERT INTO settings (key, value) VALUES ('profit_split_percent', '30')
ON CONFLICT (key) DO NOTHING;

-- Ledger table (payment accounts)
CREATE TABLE IF NOT EXISTS ledger (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Sales table
CREATE TABLE IF NOT EXISTS sales (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('own', 'partner')),
  client_name TEXT NOT NULL,
  mobile_no TEXT DEFAULT '',
  bot_link TEXT DEFAULT '',
  ledger_id UUID REFERENCES ledger(id) ON DELETE SET NULL,
  payment_received NUMERIC DEFAULT 0,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  images_given INTEGER DEFAULT 0,
  our_cost_per_img NUMERIC DEFAULT 0,
  partner_cost_per_img NUMERIC DEFAULT 0,
  price_per_img NUMERIC DEFAULT 0,
  profit_split_percent NUMERIC DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Sale expenses (multiple per sale)
CREATE TABLE IF NOT EXISTS sale_expenses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  sale_id UUID REFERENCES sales(id) ON DELETE CASCADE NOT NULL,
  expense_type TEXT NOT NULL CHECK (expense_type IN ('own', 'partner')),
  amount NUMERIC DEFAULT 0,
  note TEXT DEFAULT ''
);

-- Monthly expenses
CREATE TABLE IF NOT EXISTS monthly_expenses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  amount NUMERIC DEFAULT 0,
  month TEXT NOT NULL,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Miscellaneous expenses
CREATE TABLE IF NOT EXISTS misc_expenses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  amount NUMERIC DEFAULT 0,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- =============================================
-- Indexes
-- =============================================
CREATE INDEX IF NOT EXISTS idx_sales_type ON sales(type);
CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(date);
CREATE INDEX IF NOT EXISTS idx_sales_ledger ON sales(ledger_id);
CREATE INDEX IF NOT EXISTS idx_sale_expenses_sale ON sale_expenses(sale_id);
CREATE INDEX IF NOT EXISTS idx_monthly_expenses_month ON monthly_expenses(month);
CREATE INDEX IF NOT EXISTS idx_misc_expenses_date ON misc_expenses(date);

-- =============================================
-- Row Level Security (RLS) — DISABLED
-- Since we're using PIN-based auth (no Supabase Auth),
-- we disable RLS and handle access control in the app.
-- =============================================
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE monthly_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE misc_expenses ENABLE ROW LEVEL SECURITY;

-- Allow all operations via anon key (since we don't use Supabase Auth)
CREATE POLICY "Allow all on settings" ON settings FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on ledger" ON ledger FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on sales" ON sales FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on sale_expenses" ON sale_expenses FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on monthly_expenses" ON monthly_expenses FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all on misc_expenses" ON misc_expenses FOR ALL USING (true) WITH CHECK (true);
