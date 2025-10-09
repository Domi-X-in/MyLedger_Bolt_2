/*
  # Fix trigger to calculate amount_usd without database query

  ## Problem
  The auto_calculate_transaction_usd() trigger function calls calculate_amount_usd(NEW.id),
  which queries the transactions table. During INSERT, NEW.id doesn't exist in the database yet,
  causing the function to return NULL and leaving amount_usd as NULL.

  ## Solution
  Rewrite the trigger function to:
  1. Get the currency_code directly from the ledgers table using NEW.ledger_id
  2. Calculate amount_usd inline without calling calculate_amount_usd()
  3. Use NEW.transaction_date and NEW.amount directly from the trigger context

  ## Changes
  - Updated auto_calculate_transaction_usd() to calculate inline
  - No longer calls calculate_amount_usd() from the trigger
  - Works correctly for both INSERT and UPDATE operations

  ## Impact
  - New transactions will have amount_usd calculated automatically
  - Existing transactions remain unaffected
  - No need to manually backfill future transactions
*/

-- Updated trigger function to calculate amount_usd inline
CREATE OR REPLACE FUNCTION auto_calculate_transaction_usd()
RETURNS TRIGGER AS $$
DECLARE
  ledger_currency text;
  exchange_rate decimal(15,6);
BEGIN
  -- Get the ledger's currency code
  SELECT currency_code INTO ledger_currency
  FROM ledgers
  WHERE id = NEW.ledger_id;
  
  -- If ledger not found, return NULL (should not happen with FK constraints)
  IF ledger_currency IS NULL THEN
    NEW.amount_usd := NULL;
    RETURN NEW;
  END IF;
  
  -- Get the exchange rate for this transaction
  exchange_rate := get_exchange_rate(ledger_currency, 'USD', NEW.transaction_date);
  
  -- Calculate and set amount_usd
  NEW.amount_usd := NEW.amount * exchange_rate;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate the trigger to ensure it uses the updated function
DROP TRIGGER IF EXISTS trigger_auto_calculate_transaction_usd ON transactions;

CREATE TRIGGER trigger_auto_calculate_transaction_usd
  BEFORE INSERT OR UPDATE OF amount, transaction_date, ledger_id
  ON transactions
  FOR EACH ROW
  EXECUTE FUNCTION auto_calculate_transaction_usd();
