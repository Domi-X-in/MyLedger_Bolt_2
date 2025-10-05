/*
  # Fix ledger balances access for shared ledgers

  1. Changes
    - Add policy to allow viewing ledger balances for shared ledgers
    - This ensures dashboard charts work correctly for shared ledgers
    
  2. Security
    - Users can only view balances for ledgers they own or have been granted access to
*/

-- Drop existing policy if it exists and recreate
DO $$ 
BEGIN
  DROP POLICY IF EXISTS "Users can view shared ledger balances" ON ledger_balances;
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

-- Add policy for viewing shared ledger balances
CREATE POLICY "Users can view shared ledger balances"
  ON ledger_balances FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM ledger_permissions 
      WHERE ledger_permissions.ledger_id = ledger_balances.ledger_id 
      AND ledger_permissions.user_id = auth.uid()
    )
  );
