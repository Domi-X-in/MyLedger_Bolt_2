/*
  # Create exchange rates table

  1. New Tables
    - `exchange_rates`
      - `id` (uuid, primary key)
      - `from_currency` (text) - Source currency code
      - `to_currency` (text) - Target currency code (always USD for consistency)
      - `rate` (decimal) - Exchange rate (how many from_currency equals 1 to_currency)
      - `effective_date` (timestamptz) - When this rate becomes effective
      - `created_by` (uuid) - Admin who created this rate
      - `created_at` (timestamptz)
      
  2. Security
    - Enable RLS on `exchange_rates` table
    - Add policy for all authenticated users to read exchange rates
    - Add policy for admin users to manage exchange rates
    
  3. Indexes
    - Index on (from_currency, to_currency, effective_date) for fast lookups
    
  4. Initial Data
    - Seed with USD to USD rate (1.0)
    - Seed with example rates for common currencies
*/

CREATE TABLE IF NOT EXISTS exchange_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_currency text NOT NULL REFERENCES currencies(code) ON DELETE CASCADE,
  to_currency text NOT NULL REFERENCES currencies(code) ON DELETE CASCADE,
  rate decimal(15,6) NOT NULL CHECK (rate > 0),
  effective_date timestamptz DEFAULT now(),
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE exchange_rates ENABLE ROW LEVEL SECURITY;

-- Create index for fast rate lookups
CREATE INDEX IF NOT EXISTS idx_exchange_rates_lookup 
  ON exchange_rates(from_currency, to_currency, effective_date DESC);

-- Allow all authenticated users to read exchange rates
CREATE POLICY "Authenticated users can read exchange rates"
  ON exchange_rates
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow admin users to insert exchange rates
CREATE POLICY "Admin users can insert exchange rates"
  ON exchange_rates
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.is_admin = true
    )
  );

-- Allow admin users to update exchange rates
CREATE POLICY "Admin users can update exchange rates"
  ON exchange_rates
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

-- Allow admin users to delete exchange rates
CREATE POLICY "Admin users can delete exchange rates"
  ON exchange_rates
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.is_admin = true
    )
  );

-- Seed initial exchange rates (to USD)
-- USD to USD is always 1.0
INSERT INTO exchange_rates (from_currency, to_currency, rate, effective_date) VALUES
  ('USD', 'USD', 1.000000, now()),
  ('INR', 'USD', 0.012000, now()),  -- 1 INR = 0.012 USD (approx 83 INR = 1 USD)
  ('EUR', 'USD', 1.080000, now()),  -- 1 EUR = 1.08 USD
  ('GBP', 'USD', 1.270000, now()),  -- 1 GBP = 1.27 USD
  ('JPY', 'USD', 0.006700, now()),  -- 1 JPY = 0.0067 USD (approx 149 JPY = 1 USD)
  ('AUD', 'USD', 0.650000, now()),  -- 1 AUD = 0.65 USD
  ('CAD', 'USD', 0.730000, now())   -- 1 CAD = 0.73 USD
ON CONFLICT DO NOTHING;