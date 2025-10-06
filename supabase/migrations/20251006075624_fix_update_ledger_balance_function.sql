/*
  # Fix update_ledger_balance function

  1. Changes
    - Updates the function to use ledger_balances table instead of ledgers.balance
    - Creates ledger_balance record if it doesn't exist
    - Updates existing record if it does exist
  
  2. Security
    - Function is SECURITY DEFINER to allow balance updates
    - Only authenticated users can call this function
*/

CREATE OR REPLACE FUNCTION update_ledger_balance(
  p_ledger_id uuid,
  p_amount numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO ledger_balances (ledger_id, balance, last_updated)
  VALUES (p_ledger_id, p_amount, now())
  ON CONFLICT (ledger_id)
  DO UPDATE SET
    balance = ledger_balances.balance + p_amount,
    last_updated = now();
END;
$$;

GRANT EXECUTE ON FUNCTION update_ledger_balance(uuid, numeric) TO authenticated;