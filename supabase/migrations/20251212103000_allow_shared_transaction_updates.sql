/*
  # Allow ledger owners and editors to update existing transactions

  1. Problem
    - Only the original creator of a transaction could update it.
    - Ledger owners could not edit entries created by collaborators or automations,
      causing "Transaction ... not found" errors even though the record exists.

  2. Changes
    - Drop the strict update policy.
    - Add a new policy that lets ledger owners and editors update transactions
      in ledgers they can manage while still allowing creators to edit their own entries.
*/

DROP POLICY IF EXISTS "Users can update own transactions" ON transactions;

CREATE POLICY "Users can update accessible transactions"
  ON transactions FOR UPDATE
  TO authenticated
  USING (
    created_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM ledgers
      WHERE ledgers.id = transactions.ledger_id
        AND ledgers.owner_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM ledger_permissions
      WHERE ledger_permissions.ledger_id = transactions.ledger_id
        AND ledger_permissions.user_id = auth.uid()
        AND ledger_permissions.role IN ('owner', 'editor')
    )
  )
  WITH CHECK (
    created_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM ledgers
      WHERE ledgers.id = transactions.ledger_id
        AND ledgers.owner_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM ledger_permissions
      WHERE ledger_permissions.ledger_id = transactions.ledger_id
        AND ledger_permissions.user_id = auth.uid()
        AND ledger_permissions.role IN ('owner', 'editor')
    )
  );
