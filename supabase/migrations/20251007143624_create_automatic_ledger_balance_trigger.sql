/*
  # Create Automatic Ledger Balance Updates via Trigger

  ## Overview
  This migration creates a database trigger that automatically maintains accurate ledger balances
  whenever transactions are inserted, updated, or deleted. This eliminates the need for manual
  balance calculations in the application code and ensures data consistency.

  ## 1. Changes Made
    - Creates a trigger function `auto_update_ledger_balance()` that:
      - Handles INSERT: Adds transaction amount to ledger balance
      - Handles UPDATE: Adjusts balances when amount changes or ledger moves
      - Handles DELETE: Subtracts transaction amount from ledger balance
    - Creates a trigger that fires AFTER any transaction modification
    - Automatically creates ledger_balance records if they don't exist

  ## 2. Trigger Logic Details
    ### INSERT Operation
    - Adds the new transaction amount to the ledger's balance
    - Updates last_transaction_date to the transaction's date

    ### UPDATE Operation
    - If ledger changed: Subtracts from old ledger, adds to new ledger
    - If amount changed: Adjusts the balance by the difference
    - If both changed: Handles both operations correctly

    ### DELETE Operation
    - Subtracts the deleted transaction amount from the ledger's balance

  ## 3. Security
    - Function runs with SECURITY DEFINER to bypass RLS for balance updates
    - Only triggered by authenticated transaction operations
    - Maintains data integrity across all operations

  ## 4. Benefits
    - Guarantees balance accuracy at the database level
    - Eliminates race conditions from concurrent updates
    - Works for all transaction modifications (UI, API, SQL)
    - Reduces application code complexity
    - Single source of truth for balance calculations

  ## 5. Important Notes
    - This trigger replaces manual balance update logic in the frontend
    - All balance calculations now happen automatically
    - No need to call update_ledger_balance() from application code
*/

-- Create the trigger function for automatic ledger balance updates
CREATE OR REPLACE FUNCTION auto_update_ledger_balance()
RETURNS TRIGGER AS $$
BEGIN
  -- Handle DELETE operation
  IF TG_OP = 'DELETE' THEN
    -- Subtract the deleted transaction amount from the ledger balance
    INSERT INTO ledger_balances (ledger_id, balance, last_updated)
    VALUES (OLD.ledger_id, -OLD.amount, now())
    ON CONFLICT (ledger_id)
    DO UPDATE SET
      balance = ledger_balances.balance - OLD.amount,
      last_updated = now();
    
    RETURN OLD;
  END IF;

  -- Handle INSERT operation
  IF TG_OP = 'INSERT' THEN
    -- Add the new transaction amount to the ledger balance
    INSERT INTO ledger_balances (ledger_id, balance, last_transaction_date, last_updated)
    VALUES (NEW.ledger_id, NEW.amount, NEW.transaction_date, now())
    ON CONFLICT (ledger_id)
    DO UPDATE SET
      balance = ledger_balances.balance + NEW.amount,
      last_transaction_date = NEW.transaction_date,
      last_updated = now();
    
    RETURN NEW;
  END IF;

  -- Handle UPDATE operation
  IF TG_OP = 'UPDATE' THEN
    -- Case 1: Ledger changed (moving transaction to different ledger)
    IF OLD.ledger_id != NEW.ledger_id THEN
      -- Subtract from old ledger
      INSERT INTO ledger_balances (ledger_id, balance, last_updated)
      VALUES (OLD.ledger_id, -OLD.amount, now())
      ON CONFLICT (ledger_id)
      DO UPDATE SET
        balance = ledger_balances.balance - OLD.amount,
        last_updated = now();
      
      -- Add to new ledger
      INSERT INTO ledger_balances (ledger_id, balance, last_transaction_date, last_updated)
      VALUES (NEW.ledger_id, NEW.amount, NEW.transaction_date, now())
      ON CONFLICT (ledger_id)
      DO UPDATE SET
        balance = ledger_balances.balance + NEW.amount,
        last_transaction_date = NEW.transaction_date,
        last_updated = now();
    
    -- Case 2: Amount changed (same ledger, different amount)
    ELSIF OLD.amount != NEW.amount THEN
      -- Calculate the difference and adjust balance
      DECLARE
        amount_difference numeric;
      BEGIN
        amount_difference := NEW.amount - OLD.amount;
        
        INSERT INTO ledger_balances (ledger_id, balance, last_transaction_date, last_updated)
        VALUES (NEW.ledger_id, amount_difference, NEW.transaction_date, now())
        ON CONFLICT (ledger_id)
        DO UPDATE SET
          balance = ledger_balances.balance + amount_difference,
          last_transaction_date = NEW.transaction_date,
          last_updated = now();
      END;
    END IF;
    
    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS trigger_auto_update_ledger_balance ON transactions;

-- Create the trigger
CREATE TRIGGER trigger_auto_update_ledger_balance
  AFTER INSERT OR UPDATE OR DELETE ON transactions
  FOR EACH ROW
  EXECUTE FUNCTION auto_update_ledger_balance();
