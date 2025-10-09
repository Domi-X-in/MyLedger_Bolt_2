/*
  # Backfill amount_usd for existing transactions

  1. Purpose
    - Calculate and populate amount_usd for all existing transactions that have NULL values
    - Uses existing calculate_amount_usd() function which handles currency conversion
    - This enables accurate multi-currency aggregations in dashboard

  2. Process
    - Updates all transactions where amount_usd is NULL
    - Uses the calculate_amount_usd() function which:
      * Joins with ledgers to get currency_code
      * Looks up exchange rate as of transaction_date
      * Converts amount to USD equivalent
    
  3. Notes
    - This is a one-time backfill for existing data
    - New transactions automatically get amount_usd via trigger
    - If no exchange rate exists, function defaults to 1.0 (treats as USD)
*/

-- Backfill amount_usd for all existing transactions
UPDATE transactions
SET amount_usd = calculate_amount_usd(id)
WHERE amount_usd IS NULL;