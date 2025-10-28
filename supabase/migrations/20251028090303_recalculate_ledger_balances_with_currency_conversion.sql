/*
  # Recalculate all ledger balances with proper currency conversion

  ## Problem
  Existing ledger balances were calculated without currency conversion, resulting in
  incorrect balances that mix different currencies.
  
  ## Solution
  1. Clear all existing ledger balances
  2. Recalculate by summing all transactions with proper currency conversion
  3. Each transaction amount is converted from its currency to the ledger's currency
  
  ## Process
  - For each ledger, sum all transactions converted to the ledger's currency
  - Use the get_exchange_rate() function for conversions
  - Set last_transaction_date to the most recent transaction date
  
  ## Impact
  - All ledger balances will be corrected to show amounts in the ledger's currency
  - Historical data is preserved, only the balance calculation is fixed
*/

-- Delete all existing ledger balances (they will be recalculated)
DELETE FROM ledger_balances;

-- Recalculate all ledger balances with proper currency conversion
INSERT INTO ledger_balances (ledger_id, balance, last_transaction_date, last_updated)
SELECT 
  l.id as ledger_id,
  COALESCE(
    SUM(
      CASE 
        WHEN t.currency_code IS NULL OR t.currency_code = l.currency_code THEN t.amount
        ELSE t.amount * get_exchange_rate(t.currency_code, l.currency_code, t.transaction_date)
      END
    ),
    0
  ) as balance,
  MAX(t.transaction_date) as last_transaction_date,
  now() as last_updated
FROM ledgers l
LEFT JOIN transactions t ON t.ledger_id = l.id
GROUP BY l.id
ON CONFLICT (ledger_id) DO UPDATE SET
  balance = EXCLUDED.balance,
  last_transaction_date = EXCLUDED.last_transaction_date,
  last_updated = EXCLUDED.last_updated;