/*
  # Add Additional RLS Policies

  1. Ledger Policies
    - Allow viewing shared ledgers
    - Allow editors to update shared ledgers

  2. Admin Policies
    - Admins can view all users
    - Admins can manage categories and transaction types
    - Admins can view all transactions

  3. Ledger Permission Policies
    - Ledger owners can manage permissions
*/

-- Additional ledger policies for shared access
CREATE POLICY "Users can view shared ledgers via permissions"
  ON ledgers FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM ledger_permissions 
      WHERE ledger_permissions.ledger_id = ledgers.id 
      AND ledger_permissions.user_id = auth.uid()
    )
  );

CREATE POLICY "Editors can update shared ledgers via permissions"
  ON ledgers FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM ledger_permissions 
      WHERE ledger_permissions.ledger_id = ledgers.id 
      AND ledger_permissions.user_id = auth.uid()
      AND ledger_permissions.role IN ('owner', 'editor')
    )
  );

-- Admin policy for viewing all users
CREATE POLICY "Admins can view all users"
  ON users FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users WHERE users.id = auth.uid() AND users.is_admin = true
    )
  );

-- Admin policies for transaction types
CREATE POLICY "Admins can manage transaction types"
  ON transaction_types FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users WHERE users.id = auth.uid() AND users.is_admin = true
    )
  );

-- Admin policies for categories
CREATE POLICY "Admins can manage categories"
  ON transaction_categories FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users WHERE users.id = auth.uid() AND users.is_admin = true
    )
  );

-- Admin policy for viewing all transactions
CREATE POLICY "Admins can view all transactions"
  ON transactions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users WHERE users.id = auth.uid() AND users.is_admin = true
    )
  );

-- Ledger permissions management policy
CREATE POLICY "Ledger owners can manage permissions"
  ON ledger_permissions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM ledgers 
      WHERE ledgers.id = ledger_permissions.ledger_id 
      AND ledgers.owner_id = auth.uid()
    )
  );

-- Admin policy for loan management
CREATE POLICY "Admins can manage all loans"
  ON loan_requests FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users WHERE users.id = auth.uid() AND users.is_admin = true
    )
  );
