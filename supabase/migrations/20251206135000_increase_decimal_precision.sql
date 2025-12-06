/*
  # Increase decimal precision for amounts

  1. Changes
    - Drop dependent triggers
    - Increase precision from DECIMAL(15,2) to DECIMAL(24,8)
    - Recreate triggers
    - Update functions to support higher precision
*/

-- 1. Drop trigger relying on the column
DROP TRIGGER IF EXISTS trigger_auto_calculate_transaction_usd ON transactions;

-- 2. Alter tables
ALTER TABLE transactions ALTER COLUMN amount TYPE decimal(24,8);
ALTER TABLE transactions ALTER COLUMN amount_usd TYPE decimal(24,8);
ALTER TABLE transaction_entries ALTER COLUMN amount TYPE decimal(24,8);
ALTER TABLE ledgers ALTER COLUMN initial_balance TYPE decimal(24,8);
ALTER TABLE ledger_balances ALTER COLUMN balance TYPE decimal(24,8);

-- 3. Update get_exchange_rate function
CREATE OR REPLACE FUNCTION get_exchange_rate(
  from_curr text,
  to_curr text DEFAULT 'USD',
  as_of_date timestamptz DEFAULT now()
)
RETURNS decimal(24,12) AS $$
DECLARE
  exchange_rate decimal(24,12);
  rate_to_usd decimal(24,12);
  rate_from_usd decimal(24,12);
BEGIN
  -- If same currency, rate is 1.0
  IF from_curr = to_curr THEN
    RETURN 1.0;
  END IF;
  
  -- First, try to get direct rate (look backward for historical rate)
  SELECT rate INTO exchange_rate
  FROM exchange_rates
  WHERE from_currency = from_curr
    AND to_currency = to_curr
    AND effective_date <= as_of_date
  ORDER BY effective_date DESC
  LIMIT 1;
  
  -- If no historical rate found, look forward for the nearest future rate
  IF exchange_rate IS NULL THEN
    SELECT rate INTO exchange_rate
    FROM exchange_rates
    WHERE from_currency = from_curr
      AND to_currency = to_curr
      AND effective_date > as_of_date
    ORDER BY effective_date ASC
    LIMIT 1;
  END IF;
  
  -- If direct rate found, return it
  IF exchange_rate IS NOT NULL THEN
    RETURN exchange_rate;
  END IF;
  
  -- No direct rate found - try cross-currency conversion via USD
  -- Step 1: Get from_curr -> USD rate
  IF from_curr = 'USD' THEN
    rate_to_usd := 1.0;
  ELSE
    -- Look backward first
    SELECT rate INTO rate_to_usd
    FROM exchange_rates
    WHERE from_currency = from_curr
      AND to_currency = 'USD'
      AND effective_date <= as_of_date
    ORDER BY effective_date DESC
    LIMIT 1;
    
    -- If not found, look forward
    IF rate_to_usd IS NULL THEN
      SELECT rate INTO rate_to_usd
      FROM exchange_rates
      WHERE from_currency = from_curr
        AND to_currency = 'USD'
        AND effective_date > as_of_date
      ORDER BY effective_date ASC
      LIMIT 1;
    END IF;
  END IF;
  
  -- Step 2: Get USD -> to_curr rate
  IF to_curr = 'USD' THEN
    rate_from_usd := 1.0;
  ELSE
    -- Look backward first
    SELECT rate INTO rate_from_usd
    FROM exchange_rates
    WHERE from_currency = 'USD'
      AND to_currency = to_curr
      AND effective_date <= as_of_date
    ORDER BY effective_date DESC
    LIMIT 1;
    
    -- If not found, look forward
    IF rate_from_usd IS NULL THEN
      SELECT rate INTO rate_from_usd
      FROM exchange_rates
      WHERE from_currency = 'USD'
        AND to_currency = to_curr
        AND effective_date > as_of_date
      ORDER BY effective_date ASC
      LIMIT 1;
    END IF;
  END IF;
  
  -- If we found both rates, calculate cross-currency rate
  IF rate_to_usd IS NOT NULL AND rate_from_usd IS NOT NULL THEN
    RETURN rate_to_usd * rate_from_usd;
  END IF;
  
  -- Only default to 1.0 if no conversion path exists at all
  RETURN 1.0;
END;
$$ LANGUAGE plpgsql STABLE;

-- 4. Update calculate_amount_usd function
CREATE OR REPLACE FUNCTION calculate_amount_usd(txn_id uuid)
RETURNS decimal(24,8) AS $$
DECLARE
  txn_amount decimal(24,8);
  txn_date timestamptz;
  ledger_currency text;
  rate decimal(24,12);
  usd_amount decimal(24,8);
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

-- 5. Recreate triggered function (must be updated to match new type if needed, or just function signature)
CREATE OR REPLACE FUNCTION auto_calculate_transaction_usd()
RETURNS TRIGGER AS $$
BEGIN
  -- Calculate and set amount_usd
  NEW.amount_usd := calculate_amount_usd(NEW.id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 6. Recreate trigger
CREATE TRIGGER trigger_auto_calculate_transaction_usd
  BEFORE INSERT OR UPDATE OF amount, transaction_date, ledger_id
  ON transactions
  FOR EACH ROW
  EXECUTE FUNCTION auto_calculate_transaction_usd();
