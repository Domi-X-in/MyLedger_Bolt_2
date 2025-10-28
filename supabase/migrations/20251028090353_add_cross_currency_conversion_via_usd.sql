/*
  # Add cross-currency conversion via USD

  ## Problem
  Exchange rates in the system only map currencies to/from USD (e.g., EUR→USD, INR→USD).
  When converting between non-USD currencies (e.g., EUR→INR), the get_exchange_rate() 
  function defaults to 1.0, causing incorrect conversions.
  
  Example:
  - Convert 100 EUR to INR
  - Current: No direct EUR→INR rate exists → returns 1.0 → 100 EUR = 100 INR (WRONG!)
  - Correct: EUR→USD (1.08) × USD→INR (88.78) = 95.88 → 100 EUR = 9,588 INR
  
  ## Solution
  Update get_exchange_rate() to perform two-hop conversions via USD:
  1. Check for direct rate (from_curr → to_curr)
  2. If not found, convert via USD:
     - Get rate: from_curr → USD
     - Get rate: USD → to_curr  
     - Multiply: (from→USD) × (USD→to) = from→to
  3. Only default to 1.0 if no conversion path exists
  
  ## Impact
  - Enables conversion between any two currencies in the system
  - Ledger balances will correctly convert multi-currency transactions
  - System becomes more flexible for international transactions
*/

-- Updated function with cross-currency conversion via USD
CREATE OR REPLACE FUNCTION get_exchange_rate(
  from_curr text,
  to_curr text DEFAULT 'USD',
  as_of_date timestamptz DEFAULT now()
)
RETURNS decimal(15,6) AS $$
DECLARE
  exchange_rate decimal(15,6);
  rate_to_usd decimal(15,6);
  rate_from_usd decimal(15,6);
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
  -- Step 1: Get from_curr → USD rate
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
  
  -- Step 2: Get USD → to_curr rate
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