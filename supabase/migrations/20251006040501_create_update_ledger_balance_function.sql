/*
  # Create update_ledger_balance function

  1. Changes
    - Creates a function to update ledger balances
    - This function takes a ledger_id and amount to update the balance
    - Used by transaction import/create operations
  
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
  UPDATE ledgers
  SET 
    balance = balance + p_amount,
    updated_at = now()
  WHERE id = p_ledger_id;
END;
$$;

GRANT EXECUTE ON FUNCTION update_ledger_balance(uuid, numeric) TO authenticated;