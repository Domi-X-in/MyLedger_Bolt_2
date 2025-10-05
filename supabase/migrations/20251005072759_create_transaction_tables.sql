/*
  # Create Transaction Tables - Part 2

  1. Transaction Tables
    - transactions (core transaction records)
    - transaction_entries (double-entry bookkeeping)
    - ledger_balances (real-time balance tracking)
    - transaction_history (audit trail)

  2. Security
    - Enable RLS with proper policies
    - Restrict access based on ledger ownership and permissions

  3. Indexes
    - Performance optimization for common queries
*/

-- 1. Transactions table
CREATE TABLE IF NOT EXISTS transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NOT NULL REFERENCES ledgers(id) ON DELETE CASCADE,
  amount decimal(15,2) NOT NULL,
  description text NOT NULL,
  transaction_date date NOT NULL DEFAULT CURRENT_DATE,
  category_id uuid REFERENCES transaction_categories(id) ON DELETE SET NULL,
  type_id uuid NOT NULL REFERENCES transaction_types(id),
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transactions_ledger ON transactions(ledger_id);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type_id);
CREATE INDEX IF NOT EXISTS idx_transactions_created_by ON transactions(created_by);

ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own ledger transactions"
  ON transactions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM ledgers 
      WHERE ledgers.id = transactions.ledger_id 
      AND ledgers.owner_id = auth.uid()
    )
  );

CREATE POLICY "Users can view shared ledger transactions"
  ON transactions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM ledger_permissions 
      WHERE ledger_permissions.ledger_id = transactions.ledger_id 
      AND ledger_permissions.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert transactions in own ledgers"
  ON transactions FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid() AND
    EXISTS (
      SELECT 1 FROM ledgers 
      WHERE ledgers.id = transactions.ledger_id 
      AND ledgers.owner_id = auth.uid()
    )
  );

CREATE POLICY "Editors can insert transactions in shared ledgers"
  ON transactions FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = auth.uid() AND
    EXISTS (
      SELECT 1 FROM ledger_permissions 
      WHERE ledger_permissions.ledger_id = transactions.ledger_id 
      AND ledger_permissions.user_id = auth.uid()
      AND ledger_permissions.role IN ('owner', 'editor')
    )
  );

CREATE POLICY "Users can update own transactions"
  ON transactions FOR UPDATE
  TO authenticated
  USING (created_by = auth.uid())
  WITH CHECK (created_by = auth.uid());

CREATE POLICY "Users can delete own transactions"
  ON transactions FOR DELETE
  TO authenticated
  USING (created_by = auth.uid());

-- 2. Transaction entries (double-entry bookkeeping)
CREATE TABLE IF NOT EXISTS transaction_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  ledger_id uuid NOT NULL REFERENCES ledgers(id) ON DELETE CASCADE,
  entry_type text NOT NULL CHECK (entry_type IN ('debit', 'credit')),
  amount decimal(15,2) NOT NULL,
  description text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transaction_entries_transaction ON transaction_entries(transaction_id);
CREATE INDEX IF NOT EXISTS idx_transaction_entries_ledger ON transaction_entries(ledger_id);

ALTER TABLE transaction_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view entries for accessible ledgers"
  ON transaction_entries FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM ledgers 
      WHERE ledgers.id = transaction_entries.ledger_id 
      AND (
        ledgers.owner_id = auth.uid() OR
        EXISTS (
          SELECT 1 FROM ledger_permissions 
          WHERE ledger_permissions.ledger_id = ledgers.id 
          AND ledger_permissions.user_id = auth.uid()
        )
      )
    )
  );

CREATE POLICY "Users can manage entries for own ledgers"
  ON transaction_entries FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM ledgers 
      WHERE ledgers.id = transaction_entries.ledger_id 
      AND ledgers.owner_id = auth.uid()
    )
  );

CREATE POLICY "Editors can manage entries for shared ledgers"
  ON transaction_entries FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM ledger_permissions 
      WHERE ledger_permissions.ledger_id = transaction_entries.ledger_id 
      AND ledger_permissions.user_id = auth.uid()
      AND ledger_permissions.role IN ('owner', 'editor')
    )
  );

-- 3. Ledger balances
CREATE TABLE IF NOT EXISTS ledger_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NOT NULL REFERENCES ledgers(id) ON DELETE CASCADE,
  balance decimal(15,2) NOT NULL DEFAULT 0,
  last_transaction_date date,
  last_updated timestamptz DEFAULT now(),
  UNIQUE(ledger_id)
);

CREATE INDEX IF NOT EXISTS idx_ledger_balances_ledger ON ledger_balances(ledger_id);

ALTER TABLE ledger_balances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own ledger balances"
  ON ledger_balances FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM ledgers 
      WHERE ledgers.id = ledger_balances.ledger_id 
      AND (
        ledgers.owner_id = auth.uid() OR
        EXISTS (
          SELECT 1 FROM ledger_permissions 
          WHERE ledger_permissions.ledger_id = ledgers.id 
          AND ledger_permissions.user_id = auth.uid()
        )
      )
    )
  );

CREATE POLICY "System can manage balances"
  ON ledger_balances FOR ALL
  TO authenticated
  USING (true);

-- 4. Transaction history (audit trail)
CREATE TABLE IF NOT EXISTS transaction_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  changed_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  change_type text NOT NULL CHECK (change_type IN ('created', 'updated', 'deleted')),
  old_values jsonb,
  new_values jsonb,
  changed_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transaction_history_transaction ON transaction_history(transaction_id);
CREATE INDEX IF NOT EXISTS idx_transaction_history_changed_by ON transaction_history(changed_by);
CREATE INDEX IF NOT EXISTS idx_transaction_history_changed_at ON transaction_history(changed_at);

ALTER TABLE transaction_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view history for accessible transactions"
  ON transaction_history FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM transactions 
      JOIN ledgers ON ledgers.id = transactions.ledger_id
      WHERE transactions.id = transaction_history.transaction_id 
      AND (
        ledgers.owner_id = auth.uid() OR
        EXISTS (
          SELECT 1 FROM ledger_permissions 
          WHERE ledger_permissions.ledger_id = ledgers.id 
          AND ledger_permissions.user_id = auth.uid()
        )
      )
    )
  );

CREATE POLICY "System can insert history"
  ON transaction_history FOR INSERT
  TO authenticated
  WITH CHECK (changed_by = auth.uid());

-- Create function to initialize ledger balance
CREATE OR REPLACE FUNCTION initialize_ledger_balance()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO ledger_balances (ledger_id, balance, last_updated)
  VALUES (NEW.id, NEW.initial_balance, now())
  ON CONFLICT (ledger_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_initialize_ledger_balance ON ledgers;
CREATE TRIGGER trigger_initialize_ledger_balance
  AFTER INSERT ON ledgers
  FOR EACH ROW
  EXECUTE FUNCTION initialize_ledger_balance();
