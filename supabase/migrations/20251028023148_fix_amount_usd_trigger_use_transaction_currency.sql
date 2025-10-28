/*
  # Fix amount_usd trigger to use transaction currency instead of ledger currency

  ## Problem
  The current trigger uses ledger_currency to calculate amount_usd, which is incorrect.
  It should use the transaction's currency_code field.
  
  Example of bug:
  - Transaction: 500 USD in INR ledger
  - Current behavior: Uses INR→USD rate (0.011263) → 500 * 0.011263 = 5.63 (WRONG!)
  - Correct behavior: Transaction is already USD → 500 * 1.0 = 500

  ## Solution
  1. Use NEW.currency_code instead of ledger_currency
  2. If transaction currency is USD, set amount_usd = amount directly (no conversion)
  3. Otherwise, get exchange rate from transaction_currency → USD

  ## Impact
  - New transactions will calculate amount_usd correctly
  - USD transactions will store their amount directly
  - Non-USD transactions will convert properly
*/

-- Updated trigger function to use transaction currency
CREATE OR REPLACE FUNCTION auto_calculate_transaction_usd()
RETURNS TRIGGER AS $$
DECLARE
  exchange_rate decimal(15,6);
BEGIN
  -- If transaction currency is NULL, default to ledger currency
  IF NEW.currency_code IS NULL THEN
    SELECT currency_code INTO NEW.currency_code
    FROM ledgers
    WHERE id = NEW.ledger_id;
  END IF;
  
  -- If transaction is already in USD, no conversion needed
  IF NEW.currency_code = 'USD' THEN
    NEW.amount_usd := NEW.amount;
    RETURN NEW;
  END IF;
  
  -- Get the exchange rate from transaction currency to USD
  exchange_rate := get_exchange_rate(NEW.currency_code, 'USD', NEW.transaction_date);
  
  -- Calculate and set amount_usd
  NEW.amount_usd := NEW.amount * exchange_rate;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger already exists, no need to recreate