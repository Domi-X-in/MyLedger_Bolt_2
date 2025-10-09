/*
  # Update ledgers table to add currency_code column

  1. Changes
    - Rename existing `currency` column to `currency_code` for clarity
    - Add foreign key constraint to currencies table
    - Default remains USD
    
  2. Notes
    - Uses IF EXISTS check to avoid errors if column already exists
    - Existing data will keep their currency values
*/

DO $$
BEGIN
  -- Check if currency column exists and rename it to currency_code
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ledgers' AND column_name = 'currency'
  ) THEN
    ALTER TABLE ledgers RENAME COLUMN currency TO currency_code;
  END IF;
  
  -- Check if currency_code column doesn't exist yet, add it
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ledgers' AND column_name = 'currency_code'
  ) THEN
    ALTER TABLE ledgers ADD COLUMN currency_code text DEFAULT 'USD';
  END IF;
END $$;

-- Add foreign key constraint if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'ledgers_currency_code_fkey'
    AND table_name = 'ledgers'
  ) THEN
    ALTER TABLE ledgers 
      ADD CONSTRAINT ledgers_currency_code_fkey 
      FOREIGN KEY (currency_code) REFERENCES currencies(code);
  END IF;
END $$;