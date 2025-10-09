/*
  # Update transactions table to add amount_usd column

  1. Changes
    - Add `amount_usd` column to store USD equivalent of transaction amount
    - Column is nullable initially to allow for gradual migration
    - Will be auto-calculated by trigger on insert/update
    
  2. Notes
    - Existing transactions will have NULL amount_usd initially
    - Trigger will populate this for new transactions
    - Can backfill existing transactions later if needed
*/

DO $$
BEGIN
  -- Add amount_usd column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'transactions' AND column_name = 'amount_usd'
  ) THEN
    ALTER TABLE transactions ADD COLUMN amount_usd decimal(15,2);
  END IF;
END $$;

-- Create index for dashboard aggregations
CREATE INDEX IF NOT EXISTS idx_transactions_amount_usd 
  ON transactions(ledger_id, amount_usd) 
  WHERE amount_usd IS NOT NULL;