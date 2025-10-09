/*
  # Create currency conversion functions and triggers

  1. New Functions
    - `get_exchange_rate(from_curr, to_curr, as_of_date)` - Get exchange rate for conversion
    - `calculate_amount_usd(transaction_id)` - Calculate USD equivalent for a transaction
    - `auto_calculate_transaction_usd()` - Trigger function to auto-calculate on insert/update
    
  2. New Triggers
    - Trigger on transactions table to auto-calculate amount_usd
    
  3. Notes
    - Exchange rate lookup uses most recent rate as of transaction date
    - If no rate found, defaults to 1.0 (assumes USD)
    - Trigger runs on INSERT and UPDATE of amount or transaction_date
*/

-- Function to get exchange rate between two currencies
CREATE OR REPLACE FUNCTION get_exchange_rate(
  from_curr text,
  to_curr text DEFAULT 'USD',
  as_of_date timestamptz DEFAULT now()
)
RETURNS decimal(15,6) AS $$
DECLARE
  exchange_rate decimal(15,6);
BEGIN
  -- If same currency, rate is 1.0
  IF from_curr = to_curr THEN
    RETURN 1.0;
  END IF;
  
  -- Get most recent rate as of the given date
  SELECT rate INTO exchange_rate
  FROM exchange_rates
  WHERE from_currency = from_curr
    AND to_currency = to_curr
    AND effective_date <= as_of_date
  ORDER BY effective_date DESC
  LIMIT 1;
  
  -- If no rate found, default to 1.0
  IF exchange_rate IS NULL THEN
    exchange_rate := 1.0;
  END IF;
  
  RETURN exchange_rate;
END;
$$ LANGUAGE plpgsql STABLE;

-- Function to calculate USD amount for a transaction
CREATE OR REPLACE FUNCTION calculate_amount_usd(txn_id uuid)
RETURNS decimal(15,2) AS $$
DECLARE
  txn_amount decimal(15,2);
  txn_date timestamptz;
  ledger_currency text;
  rate decimal(15,6);
  usd_amount decimal(15,2);
BEGIN
  -- Get transaction details
  SELECT t.amount, t.transaction_date, l.currency_code
  INTO txn_amount, txn_date, ledger_currency
  FROM transactions t
  JOIN ledgers l ON t.ledger_id = l.id
  WHERE t.id = txn_id;
  
  -- If not found, return NULL
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  
  -- Get exchange rate
  rate := get_exchange_rate(ledger_currency, 'USD', txn_date);
  
  -- Calculate USD amount
  usd_amount := txn_amount * rate;
  
  RETURN usd_amount;
END;
$$ LANGUAGE plpgsql STABLE;

-- Trigger function to auto-calculate amount_usd
CREATE OR REPLACE FUNCTION auto_calculate_transaction_usd()
RETURNS TRIGGER AS $$
BEGIN
  -- Calculate and set amount_usd
  NEW.amount_usd := calculate_amount_usd(NEW.id);
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS trigger_auto_calculate_transaction_usd ON transactions;

-- Create trigger on transactions
CREATE TRIGGER trigger_auto_calculate_transaction_usd
  BEFORE INSERT OR UPDATE OF amount, transaction_date, ledger_id
  ON transactions
  FOR EACH ROW
  EXECUTE FUNCTION auto_calculate_transaction_usd();