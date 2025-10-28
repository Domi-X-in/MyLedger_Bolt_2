/*
  # Backfill USD transactions with correct amount_usd

  ## Problem
  All existing USD transactions have incorrect amount_usd values because the old trigger
  was applying exchange rates to them incorrectly.
  
  Example from database:
  - Transaction: amount=-500, currency_code='USD', amount_usd=-5.63 (WRONG!)
  - Should be: amount=-500, currency_code='USD', amount_usd=-500 (CORRECT)

  ## Solution
  Update all transactions where currency_code='USD' to set amount_usd = amount

  ## Impact
  - Fixes all historical USD transactions
  - Balance calculations will be correct
  - No data loss, only correction
*/

-- Backfill all USD transactions
UPDATE transactions
SET amount_usd = amount
WHERE currency_code = 'USD';