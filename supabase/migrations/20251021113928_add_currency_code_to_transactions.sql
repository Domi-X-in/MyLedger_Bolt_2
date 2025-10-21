/*
  # Add currency support to transactions table

  1. Changes
    - Add `currency_code` column to transactions table
    - Set default value to ledger's currency for backward compatibility
    - Add foreign key constraint to currencies table
    - Backfill existing transactions with their ledger's currency

  2. Notes
    - This allows transactions to have different currencies than their ledger
    - Useful for credit cards and accounts that process multi-currency transactions
    - Existing transactions will maintain their current behavior (using ledger currency)
*/

-- Add currency_code column to transactions table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'transactions' AND column_name = 'currency_code'
  ) THEN
    ALTER TABLE transactions ADD COLUMN currency_code text;
  END IF;
END $$;

-- Backfill existing transactions with their ledger's currency
UPDATE transactions t
SET currency_code = l.currency_code
FROM ledgers l
WHERE t.ledger_id = l.id
AND t.currency_code IS NULL;

-- Set default to 'USD' for any transactions without a ledger currency
UPDATE transactions
SET currency_code = 'USD'
WHERE currency_code IS NULL;

-- Make column NOT NULL after backfilling
ALTER TABLE transactions ALTER COLUMN currency_code SET NOT NULL;

-- Add foreign key constraint to currencies table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'transactions_currency_code_fkey'
    AND table_name = 'transactions'
  ) THEN
    ALTER TABLE transactions
    ADD CONSTRAINT transactions_currency_code_fkey
    FOREIGN KEY (currency_code) REFERENCES currencies(code);
  END IF;
END $$;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_transactions_currency_code ON transactions(currency_code);
