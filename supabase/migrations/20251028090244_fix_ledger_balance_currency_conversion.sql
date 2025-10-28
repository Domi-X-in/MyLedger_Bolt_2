/*
  # Fix ledger balance trigger to use currency conversion

  ## Problem
  The auto_update_ledger_balance() trigger adds raw transaction amounts to ledger balances
  without considering currency conversion. This causes ledgers to have incorrect balances
  when transactions are in different currencies than the ledger's configured currency.
  
  Example:
  - Ledger in INR receives 100 EUR transaction
  - Current: Adds 100 to balance (WRONG - mixing currencies)
  - Correct: Should convert 100 EUR → INR using exchange rates, then add to balance
  
  ## Solution
  Update the trigger function to:
  1. Get the ledger's currency
  2. Get the transaction's currency
  3. Convert transaction amount to ledger currency using exchange rates
  4. Add the converted amount to the ledger balance
  
  ## Changes
  - Updated auto_update_ledger_balance() to convert amounts before updating balances
  - Uses existing get_exchange_rate() function for conversions
  - Handles INSERT, UPDATE, and DELETE operations with proper currency conversion
  
  ## Impact
  - All new/updated transactions will update ledger balances in the correct currency
  - Existing balances remain as-is (will be fixed by backfill migration)
*/

-- Updated trigger function with currency conversion
CREATE OR REPLACE FUNCTION auto_update_ledger_balance()
RETURNS TRIGGER AS $$
DECLARE
  ledger_currency text;
  converted_amount numeric;
  exchange_rate numeric;
BEGIN
  -- Handle DELETE operation
  IF TG_OP = 'DELETE' THEN
    -- Get ledger currency
    SELECT currency_code INTO ledger_currency
    FROM ledgers
    WHERE id = OLD.ledger_id;
    
    -- Convert OLD amount from transaction currency to ledger currency
    IF OLD.currency_code IS NULL OR OLD.currency_code = ledger_currency THEN
      converted_amount := OLD.amount;
    ELSE
      exchange_rate := get_exchange_rate(OLD.currency_code, ledger_currency, OLD.transaction_date);
      converted_amount := OLD.amount * exchange_rate;
    END IF;
    
    -- Subtract the converted amount from the ledger balance
    INSERT INTO ledger_balances (ledger_id, balance, last_updated)
    VALUES (OLD.ledger_id, -converted_amount, now())
    ON CONFLICT (ledger_id)
    DO UPDATE SET
      balance = ledger_balances.balance - converted_amount,
      last_updated = now();
    
    RETURN OLD;
  END IF;

  -- Handle INSERT operation
  IF TG_OP = 'INSERT' THEN
    -- Get ledger currency
    SELECT currency_code INTO ledger_currency
    FROM ledgers
    WHERE id = NEW.ledger_id;
    
    -- Convert NEW amount from transaction currency to ledger currency
    IF NEW.currency_code IS NULL OR NEW.currency_code = ledger_currency THEN
      converted_amount := NEW.amount;
    ELSE
      exchange_rate := get_exchange_rate(NEW.currency_code, ledger_currency, NEW.transaction_date);
      converted_amount := NEW.amount * exchange_rate;
    END IF;
    
    -- Add the converted amount to the ledger balance
    INSERT INTO ledger_balances (ledger_id, balance, last_transaction_date, last_updated)
    VALUES (NEW.ledger_id, converted_amount, NEW.transaction_date, now())
    ON CONFLICT (ledger_id)
    DO UPDATE SET
      balance = ledger_balances.balance + converted_amount,
      last_transaction_date = NEW.transaction_date,
      last_updated = now();
    
    RETURN NEW;
  END IF;

  -- Handle UPDATE operation
  IF TG_OP = 'UPDATE' THEN
    DECLARE
      old_ledger_currency text;
      new_ledger_currency text;
      old_converted_amount numeric;
      new_converted_amount numeric;
      old_exchange_rate numeric;
      new_exchange_rate numeric;
    BEGIN
      -- Case 1: Ledger changed (moving transaction to different ledger)
      IF OLD.ledger_id != NEW.ledger_id THEN
        -- Get old ledger currency and convert old amount
        SELECT currency_code INTO old_ledger_currency
        FROM ledgers
        WHERE id = OLD.ledger_id;
        
        IF OLD.currency_code IS NULL OR OLD.currency_code = old_ledger_currency THEN
          old_converted_amount := OLD.amount;
        ELSE
          old_exchange_rate := get_exchange_rate(OLD.currency_code, old_ledger_currency, OLD.transaction_date);
          old_converted_amount := OLD.amount * old_exchange_rate;
        END IF;
        
        -- Subtract from old ledger
        INSERT INTO ledger_balances (ledger_id, balance, last_updated)
        VALUES (OLD.ledger_id, -old_converted_amount, now())
        ON CONFLICT (ledger_id)
        DO UPDATE SET
          balance = ledger_balances.balance - old_converted_amount,
          last_updated = now();
        
        -- Get new ledger currency and convert new amount
        SELECT currency_code INTO new_ledger_currency
        FROM ledgers
        WHERE id = NEW.ledger_id;
        
        IF NEW.currency_code IS NULL OR NEW.currency_code = new_ledger_currency THEN
          new_converted_amount := NEW.amount;
        ELSE
          new_exchange_rate := get_exchange_rate(NEW.currency_code, new_ledger_currency, NEW.transaction_date);
          new_converted_amount := NEW.amount * new_exchange_rate;
        END IF;
        
        -- Add to new ledger
        INSERT INTO ledger_balances (ledger_id, balance, last_transaction_date, last_updated)
        VALUES (NEW.ledger_id, new_converted_amount, NEW.transaction_date, now())
        ON CONFLICT (ledger_id)
        DO UPDATE SET
          balance = ledger_balances.balance + new_converted_amount,
          last_transaction_date = NEW.transaction_date,
          last_updated = now();
      
      -- Case 2: Amount or currency changed (same ledger)
      ELSIF OLD.amount != NEW.amount OR OLD.currency_code != NEW.currency_code THEN
        -- Get ledger currency
        SELECT currency_code INTO ledger_currency
        FROM ledgers
        WHERE id = NEW.ledger_id;
        
        -- Convert OLD amount
        IF OLD.currency_code IS NULL OR OLD.currency_code = ledger_currency THEN
          old_converted_amount := OLD.amount;
        ELSE
          old_exchange_rate := get_exchange_rate(OLD.currency_code, ledger_currency, OLD.transaction_date);
          old_converted_amount := OLD.amount * old_exchange_rate;
        END IF;
        
        -- Convert NEW amount
        IF NEW.currency_code IS NULL OR NEW.currency_code = ledger_currency THEN
          new_converted_amount := NEW.amount;
        ELSE
          new_exchange_rate := get_exchange_rate(NEW.currency_code, ledger_currency, NEW.transaction_date);
          new_converted_amount := NEW.amount * new_exchange_rate;
        END IF;
        
        -- Calculate the difference and adjust balance
        converted_amount := new_converted_amount - old_converted_amount;
        
        INSERT INTO ledger_balances (ledger_id, balance, last_transaction_date, last_updated)
        VALUES (NEW.ledger_id, converted_amount, NEW.transaction_date, now())
        ON CONFLICT (ledger_id)
        DO UPDATE SET
          balance = ledger_balances.balance + converted_amount,
          last_transaction_date = NEW.transaction_date,
          last_updated = now();
      END IF;
    END;
    
    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger already exists, function has been updated