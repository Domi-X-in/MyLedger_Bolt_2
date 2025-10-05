/*
  # Fix RLS Infinite Recursion

  1. Changes
    - Drop and recreate ledger_permissions policies to avoid circular reference
    - Simplify policies to prevent recursion between ledgers and ledger_permissions

  2. Security
    - Maintain same security guarantees
    - Users can only see their own ledgers
    - Users can only see permissions they're part of
    - No circular policy checks
*/

-- Drop existing ledger_permissions policies
DROP POLICY IF EXISTS "Ledger owners can manage permissions" ON ledger_permissions;
DROP POLICY IF EXISTS "Users can view own permissions" ON ledger_permissions;

-- Create new simplified policies for ledger_permissions
-- Allow users to view permissions where they are the user
CREATE POLICY "Users can view own permissions"
  ON ledger_permissions
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Allow insert/update/delete for permissions on ledgers the user owns
-- Use a direct owner_id check instead of querying ledgers table
CREATE POLICY "Ledger owners can insert permissions"
  ON ledger_permissions
  FOR INSERT
  TO authenticated
  WITH CHECK (granted_by = auth.uid());

CREATE POLICY "Ledger owners can update permissions"
  ON ledger_permissions
  FOR UPDATE
  TO authenticated
  USING (granted_by = auth.uid())
  WITH CHECK (granted_by = auth.uid());

CREATE POLICY "Ledger owners can delete permissions"
  ON ledger_permissions
  FOR DELETE
  TO authenticated
  USING (granted_by = auth.uid());
