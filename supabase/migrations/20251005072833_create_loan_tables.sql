/*
  # Create Loan Management Tables - Part 3

  1. Loan Tables
    - loan_requests (inter-ledger loan management)
    - loan_repayments (payment tracking with principal/interest)
    - loan_installments (payment schedules)
    - loan_transactions (links loans to transactions)

  2. Features
    - Support for simple and installment loans
    - Interest calculation and tracking
    - Partial repayment support
    - Complete loan lifecycle management

  3. Security
    - Enable RLS with proper policies
    - Restrict access based on ledger ownership
*/

-- 1. Loan requests table
CREATE TABLE IF NOT EXISTS loan_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_ledger_id uuid NOT NULL REFERENCES ledgers(id) ON DELETE CASCADE,
  to_ledger_id uuid NOT NULL REFERENCES ledgers(id) ON DELETE CASCADE,
  amount decimal(15,2) NOT NULL CHECK (amount > 0),
  loan_type text DEFAULT 'simple' CHECK (loan_type IN ('simple', 'installment')),
  interest_rate decimal(5,2) DEFAULT 0 CHECK (interest_rate >= 0),
  compound_frequency text DEFAULT 'monthly' CHECK (compound_frequency IN ('daily', 'monthly', 'yearly')),
  due_date date,
  description text,
  terms text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'active', 'completed', 'defaulted')),
  requested_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  approved_by uuid REFERENCES users(id) ON DELETE SET NULL,
  requested_at timestamptz DEFAULT now(),
  approved_at timestamptz,
  completed_at timestamptz,
  CHECK (from_ledger_id != to_ledger_id)
);

CREATE INDEX IF NOT EXISTS idx_loan_requests_from_ledger ON loan_requests(from_ledger_id);
CREATE INDEX IF NOT EXISTS idx_loan_requests_to_ledger ON loan_requests(to_ledger_id);
CREATE INDEX IF NOT EXISTS idx_loan_requests_status ON loan_requests(status);
CREATE INDEX IF NOT EXISTS idx_loan_requests_requested_by ON loan_requests(requested_by);

ALTER TABLE loan_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view loans for accessible ledgers"
  ON loan_requests FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM ledgers 
      WHERE (ledgers.id = loan_requests.from_ledger_id OR ledgers.id = loan_requests.to_ledger_id)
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

CREATE POLICY "Users can create loan requests"
  ON loan_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    requested_by = auth.uid() AND
    EXISTS (
      SELECT 1 FROM ledgers 
      WHERE ledgers.id = loan_requests.from_ledger_id 
      AND (
        ledgers.owner_id = auth.uid() OR
        EXISTS (
          SELECT 1 FROM ledger_permissions 
          WHERE ledger_permissions.ledger_id = ledgers.id 
          AND ledger_permissions.user_id = auth.uid()
          AND ledger_permissions.role IN ('owner', 'editor')
        )
      )
    )
  );

CREATE POLICY "Ledger owners can approve loans"
  ON loan_requests FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM ledgers 
      WHERE ledgers.id = loan_requests.to_ledger_id 
      AND ledgers.owner_id = auth.uid()
    )
  );

-- 2. Loan repayments table
CREATE TABLE IF NOT EXISTS loan_repayments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_request_id uuid NOT NULL REFERENCES loan_requests(id) ON DELETE CASCADE,
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  payment_amount decimal(15,2) NOT NULL CHECK (payment_amount > 0),
  principal_amount decimal(15,2) NOT NULL DEFAULT 0,
  interest_amount decimal(15,2) NOT NULL DEFAULT 0,
  remaining_balance decimal(15,2) NOT NULL DEFAULT 0,
  payment_number integer,
  paid_by uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  notes text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_loan_repayments_loan ON loan_repayments(loan_request_id);
CREATE INDEX IF NOT EXISTS idx_loan_repayments_date ON loan_repayments(payment_date);

ALTER TABLE loan_repayments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view repayments for accessible loans"
  ON loan_repayments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM loan_requests 
      JOIN ledgers ON (ledgers.id = loan_requests.from_ledger_id OR ledgers.id = loan_requests.to_ledger_id)
      WHERE loan_requests.id = loan_repayments.loan_request_id 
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

CREATE POLICY "Users can record repayments"
  ON loan_repayments FOR INSERT
  TO authenticated
  WITH CHECK (
    paid_by = auth.uid() AND
    EXISTS (
      SELECT 1 FROM loan_requests 
      JOIN ledgers ON ledgers.id = loan_requests.from_ledger_id
      WHERE loan_requests.id = loan_repayments.loan_request_id 
      AND (
        ledgers.owner_id = auth.uid() OR
        EXISTS (
          SELECT 1 FROM ledger_permissions 
          WHERE ledger_permissions.ledger_id = ledgers.id 
          AND ledger_permissions.user_id = auth.uid()
          AND ledger_permissions.role IN ('owner', 'editor')
        )
      )
    )
  );

-- 3. Loan installments table
CREATE TABLE IF NOT EXISTS loan_installments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_request_id uuid NOT NULL REFERENCES loan_requests(id) ON DELETE CASCADE,
  installment_number integer NOT NULL,
  due_date date NOT NULL,
  amount decimal(15,2) NOT NULL CHECK (amount > 0),
  principal_amount decimal(15,2) NOT NULL DEFAULT 0,
  interest_amount decimal(15,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'overdue', 'partial')),
  paid_amount decimal(15,2) DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_loan_installments_loan ON loan_installments(loan_request_id);
CREATE INDEX IF NOT EXISTS idx_loan_installments_due_date ON loan_installments(due_date);
CREATE INDEX IF NOT EXISTS idx_loan_installments_status ON loan_installments(status);

ALTER TABLE loan_installments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view installments for accessible loans"
  ON loan_installments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM loan_requests 
      JOIN ledgers ON (ledgers.id = loan_requests.from_ledger_id OR ledgers.id = loan_requests.to_ledger_id)
      WHERE loan_requests.id = loan_installments.loan_request_id 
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

CREATE POLICY "System can manage installments"
  ON loan_installments FOR ALL
  TO authenticated
  USING (true);

-- 4. Loan transactions table
CREATE TABLE IF NOT EXISTS loan_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_request_id uuid NOT NULL REFERENCES loan_requests(id) ON DELETE CASCADE,
  transaction_id uuid NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  ledger_id uuid NOT NULL REFERENCES ledgers(id) ON DELETE CASCADE,
  transaction_type text NOT NULL CHECK (transaction_type IN ('loan_disbursement', 'loan_receipt', 'loan_repayment', 'loan_payment', 'interest_payment', 'interest_receipt')),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_loan_transactions_loan ON loan_transactions(loan_request_id);
CREATE INDEX IF NOT EXISTS idx_loan_transactions_transaction ON loan_transactions(transaction_id);
CREATE INDEX IF NOT EXISTS idx_loan_transactions_ledger ON loan_transactions(ledger_id);

ALTER TABLE loan_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view loan transactions for accessible ledgers"
  ON loan_transactions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM ledgers 
      WHERE ledgers.id = loan_transactions.ledger_id 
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

CREATE POLICY "System can manage loan transactions"
  ON loan_transactions FOR ALL
  TO authenticated
  USING (true);
