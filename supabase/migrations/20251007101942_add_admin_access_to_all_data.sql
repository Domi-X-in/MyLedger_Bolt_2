/*
  # Add Admin Access to All Data

  ## Overview
  Admins should be able to view all ledgers, ledger balances, and transactions
  regardless of ownership or permissions. This is essential for administrative
  oversight and system management.

  ## Changes
  1. Add admin SELECT policy for ledgers table
  2. Add admin SELECT policy for ledger_balances table
  3. Note: transactions already has admin policy

  ## Security
  - Only users with is_admin = true can access all data
  - Admin flag is stored in users table and cannot be modified by regular users
  - Policies check auth.uid() to verify the current user's admin status
*/

-- Add admin policy for ledgers
CREATE POLICY "Admins can view all ledgers"
  ON ledgers FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.is_admin = true
    )
  );

-- Add admin policy for ledger_balances
CREATE POLICY "Admins can view all ledger balances"
  ON ledger_balances FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.is_admin = true
    )
  );
