/*
  # Fix exchange rate lookup to handle missing historical rates

  ## Problem
  When transactions are created for dates before exchange rates exist in the system,
  the get_exchange_rate() function returns 1.0 (default), causing incorrect conversions.
  
  ## Solution
  Update get_exchange_rate() to look FORWARD for the nearest available rate when no
  historical rate exists for the transaction date. This ensures:
  - Historical transactions get converted using the first available rate
  - Future transactions still work correctly
  - Only defaults to 1.0 if NO rate exists at all
  
  ## Changes
  1. Modified get_exchange_rate() function logic:
     - First: Look backward (historical rates) - existing behavior
     - If not found: Look forward (future rates) - NEW behavior
     - Only default to 1.0 if no rate exists in either direction
  
  ## Impact
  - Existing transactions will be recalculated with correct rates
  - Dashboard Income/Expenses will show accurate USD amounts
  - System becomes more resilient to missing historical data
*/

-- Updated function to get exchange rate with forward lookup fallback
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
  
  -- First, try to get most recent rate as of the given date (look backward)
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
  
  -- Only default to 1.0 if no rate exists at all
  IF exchange_rate IS NULL THEN
    exchange_rate := 1.0;
  END IF;
  
  RETURN exchange_rate;
END;
$$ LANGUAGE plpgsql STABLE;
