/*
  # Add Missing Ledger Columns

  1. Changes
    - Add ledger_type column to ledgers table
    - Add is_shared column to ledgers table
    - Update RLS policies if needed

  2. Notes
    - These columns are needed for proper ledger categorization
    - ledger_type helps organize different account types
    - is_shared enables collaborative ledger management
*/

-- Add ledger_type column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ledgers' AND column_name = 'ledger_type'
  ) THEN
    ALTER TABLE ledgers ADD COLUMN ledger_type text DEFAULT 'cash' NOT NULL;
    ALTER TABLE ledgers ADD CONSTRAINT ledgers_ledger_type_check 
      CHECK (ledger_type IN ('cash', 'bank', 'credit_card', 'investment', 'asset', 'liability', 'other'));
  END IF;
END $$;

-- Add is_shared column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ledgers' AND column_name = 'is_shared'
  ) THEN
    ALTER TABLE ledgers ADD COLUMN is_shared boolean DEFAULT false;
  END IF;
END $$;
