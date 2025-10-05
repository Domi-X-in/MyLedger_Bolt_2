/*
  # Create Base Tables - Part 1

  1. Core Tables
    - users (extends auth.users with profile info)
    - user_preferences (persistent user settings)
    - ledgers (financial account containers)
    - ledger_permissions (sharing and access control)
    - transaction_types (income/expense/transfer)
    - transaction_categories (categorization system)

  2. Security
    - Enable RLS on all tables
    - Basic policies for user access
*/

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users table
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text,
  is_admin boolean DEFAULT false,
  avatar_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON users FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON users FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 2. User preferences
CREATE TABLE IF NOT EXISTS user_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  view_mode text DEFAULT 'simple' CHECK (view_mode IN ('simple', 'accounting')),
  default_time_range text DEFAULT 'all',
  theme text DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  dashboard_config jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own preferences"
  ON user_preferences FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 3. Ledgers
CREATE TABLE IF NOT EXISTS ledgers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  currency text DEFAULT 'USD',
  initial_balance decimal(15,2) DEFAULT 0,
  is_archived boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE ledgers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own ledgers"
  ON ledgers FOR SELECT
  TO authenticated
  USING (owner_id = auth.uid());

CREATE POLICY "Users can insert own ledgers"
  ON ledgers FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Owners can update own ledgers"
  ON ledgers FOR UPDATE
  TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Owners can delete own ledgers"
  ON ledgers FOR DELETE
  TO authenticated
  USING (owner_id = auth.uid());

-- 4. Ledger permissions
CREATE TABLE IF NOT EXISTS ledger_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NOT NULL REFERENCES ledgers(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'editor', 'viewer')),
  granted_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(ledger_id, user_id)
);

ALTER TABLE ledger_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own permissions"
  ON ledger_permissions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- 5. Transaction types
CREATE TABLE IF NOT EXISTS transaction_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text,
  balance_effect text NOT NULL CHECK (balance_effect IN ('add', 'subtract', 'neutral')),
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE transaction_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active transaction types"
  ON transaction_types FOR SELECT
  TO authenticated
  USING (is_active = true);

INSERT INTO transaction_types (name, description, balance_effect) VALUES
  ('Income', 'Money received or earned', 'add'),
  ('Expense', 'Money spent or paid out', 'subtract'),
  ('Transfer', 'Money moved between accounts', 'neutral')
ON CONFLICT (name) DO NOTHING;

-- 6. Transaction categories
CREATE TABLE IF NOT EXISTS transaction_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  color text DEFAULT '#3B82F6',
  icon text,
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE transaction_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active categories"
  ON transaction_categories FOR SELECT
  TO authenticated
  USING (is_active = true);

INSERT INTO transaction_categories (name, description, color, icon) VALUES
  ('Food & Dining', 'Groceries, restaurants, cafes', '#EF4444', 'utensils'),
  ('Transportation', 'Gas, public transit, parking', '#F97316', 'car'),
  ('Housing', 'Rent, mortgage, utilities', '#8B5CF6', 'home'),
  ('Entertainment', 'Movies, games, hobbies', '#EC4899', 'film'),
  ('Shopping', 'Clothing, electronics, general purchases', '#14B8A6', 'shopping-bag'),
  ('Healthcare', 'Medical expenses, insurance', '#06B6D4', 'heart-pulse'),
  ('Education', 'Tuition, books, courses', '#3B82F6', 'graduation-cap'),
  ('Salary', 'Employment income', '#22C55E', 'dollar-sign'),
  ('Investment', 'Returns, dividends, capital gains', '#10B981', 'trending-up'),
  ('Other Income', 'Miscellaneous income', '#84CC16', 'coins'),
  ('Bills & Utilities', 'Phone, internet, electricity', '#F59E0B', 'receipt'),
  ('Personal Care', 'Haircuts, cosmetics, gym', '#A855F7', 'sparkles'),
  ('Travel', 'Flights, hotels, vacations', '#0EA5E9', 'plane'),
  ('Gifts & Donations', 'Charitable giving, presents', '#F43F5E', 'gift'),
  ('Other', 'Uncategorized transactions', '#6B7280', 'more-horizontal')
ON CONFLICT DO NOTHING;

-- Create function to automatically create user record
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO users (id, email, full_name)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name')
  ON CONFLICT (id) DO NOTHING;
  
  INSERT INTO user_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();
