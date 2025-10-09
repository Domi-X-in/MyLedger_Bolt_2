/*
  # Create currencies reference table

  1. New Tables
    - `currencies`
      - `code` (text, primary key) - ISO 4217 currency code (USD, INR, EUR, etc.)
      - `name` (text) - Full currency name
      - `symbol` (text) - Currency symbol (₹, $, €, etc.)
      - `created_at` (timestamptz) - Timestamp of creation

  2. Security
    - Enable RLS on `currencies` table
    - Add policy for all authenticated users to read currencies
    - Add policy for admin users to manage currencies

  3. Initial Data
    - Seed with common currencies: USD, INR, EUR, GBP, JPY, AUD, CAD
*/

CREATE TABLE IF NOT EXISTS currencies (
  code text PRIMARY KEY,
  name text NOT NULL,
  symbol text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE currencies ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to read currencies
CREATE POLICY "Authenticated users can read currencies"
  ON currencies
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow admin users to insert currencies
CREATE POLICY "Admin users can insert currencies"
  ON currencies
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.is_admin = true
    )
  );

-- Allow admin users to update currencies
CREATE POLICY "Admin users can update currencies"
  ON currencies
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.is_admin = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.is_admin = true
    )
  );

-- Allow admin users to delete currencies
CREATE POLICY "Admin users can delete currencies"
  ON currencies
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.is_admin = true
    )
  );

-- Seed initial currencies
INSERT INTO currencies (code, name, symbol) VALUES
  ('USD', 'US Dollar', '$'),
  ('INR', 'Indian Rupee', '₹'),
  ('EUR', 'Euro', '€'),
  ('GBP', 'British Pound', '£'),
  ('JPY', 'Japanese Yen', '¥'),
  ('AUD', 'Australian Dollar', 'A$'),
  ('CAD', 'Canadian Dollar', 'C$')
ON CONFLICT (code) DO NOTHING;