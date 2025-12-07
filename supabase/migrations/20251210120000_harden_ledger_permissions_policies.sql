/*
  # Harden ledger_permissions policies

  1. Security
    - Reintroduce owner validation for managing ledger permissions
    - Allow owners to view and manage every permission on their ledgers
    - Keep ability for individual users to view entries that pertain to them

  2. Implementation
    - Create a SECURITY DEFINER helper function to check ledger ownership
    - Drop the overly-permissive policies introduced earlier
    - Add new SELECT/INSERT/UPDATE/DELETE policies that require ownership
      and ensure granted_by always matches the acting owner
*/

CREATE OR REPLACE FUNCTION public.is_ledger_owner(p_ledger_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_ledger_id IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM ledgers
    WHERE id = p_ledger_id
      AND owner_id = auth.uid()
  );
END;
$$;

COMMENT ON FUNCTION public.is_ledger_owner IS
  'Returns true when the currently authenticated user owns the supplied ledger id';

-- Drop existing simplified policies
DROP POLICY IF EXISTS "Users can view own permissions" ON ledger_permissions;
DROP POLICY IF EXISTS "Ledger owners can insert permissions" ON ledger_permissions;
DROP POLICY IF EXISTS "Ledger owners can update permissions" ON ledger_permissions;
DROP POLICY IF EXISTS "Ledger owners can delete permissions" ON ledger_permissions;

-- Recreate secure policies
CREATE POLICY "Users can view own permissions"
  ON ledger_permissions
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Ledger owners can view permissions"
  ON ledger_permissions
  FOR SELECT
  TO authenticated
  USING (is_ledger_owner(ledger_id));

CREATE POLICY "Ledger owners can insert permissions"
  ON ledger_permissions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    is_ledger_owner(ledger_id)
    AND granted_by = auth.uid()
  );

CREATE POLICY "Ledger owners can update permissions"
  ON ledger_permissions
  FOR UPDATE
  TO authenticated
  USING (is_ledger_owner(ledger_id))
  WITH CHECK (
    is_ledger_owner(ledger_id)
    AND granted_by = auth.uid()
  );

CREATE POLICY "Ledger owners can delete permissions"
  ON ledger_permissions
  FOR DELETE
  TO authenticated
  USING (is_ledger_owner(ledger_id));
