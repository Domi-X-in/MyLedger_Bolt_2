/*
  # Alter transaction_date column to timestamp with time zone

  ## Changes
  - Change transaction_date column from 'date' to 'timestamp with time zone'
  - This allows storing both date and time for each transaction
  - Data is stored in UTC and displayed in user's local timezone
  
  ## Impact
  - Existing transactions deleted (as per user confirmation)
  - All queries and triggers using transaction_date will continue to work
  - Sorting by transaction_date now includes time component
  - Display logic in frontend will show both date and time
  
  ## Implementation
  - Drop dependent triggers first
  - Alter column type
  - Recreate triggers
*/

-- Drop the trigger that depends on transaction_date
DROP TRIGGER IF EXISTS trigger_auto_calculate_transaction_usd ON transactions;

-- Alter the transaction_date column to timestamp with time zone
ALTER TABLE transactions 
ALTER COLUMN transaction_date TYPE timestamp with time zone 
USING transaction_date::timestamp with time zone;

-- Recreate the trigger
CREATE TRIGGER trigger_auto_calculate_transaction_usd
  BEFORE INSERT OR UPDATE OF amount, transaction_date, ledger_id, currency_code
  ON transactions
  FOR EACH ROW
  EXECUTE FUNCTION auto_calculate_transaction_usd();