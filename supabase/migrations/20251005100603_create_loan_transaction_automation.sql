/*
  # Loan Transaction Automation

  ## Overview
  This migration creates automated transaction generation for loans to ensure all loan activities
  are properly recorded in the transactions system.

  ## Changes

  ### 1. Functions Created
  - `generate_loan_disbursement_transactions()` - Creates transactions when loan is approved
  - `generate_loan_repayment_transactions()` - Creates transactions when repayment is recorded

  ### 2. Triggers Created
  - Trigger on `loan_requests` status change to 'approved' or 'active'
  - Trigger on `loan_repayments` insert

  ### 3. Transaction Types
  **Loan Disbursement (when approved):**
  - Lender side: Debit transaction (money out) in from_ledger
  - Borrower side: Credit transaction (money in) in to_ledger
  - Links created in loan_transactions table

  **Loan Repayment (when payment recorded):**
  - Borrower side: Credit transaction (money out) in from_ledger
  - Lender side: Debit transaction (money in) in to_ledger
  - Handles principal and interest separately
  - Links created in loan_transactions table

  ## Important Notes
  - All transactions use double-entry accounting
  - Each transaction creates 2 entries (debit + credit)
  - Balances are automatically updated via existing logic
  - Idempotent: won't create duplicate transactions if already exists
*/

-- Function to generate transactions when loan is approved
CREATE OR REPLACE FUNCTION generate_loan_disbursement_transactions()
RETURNS TRIGGER AS $$
DECLARE
  v_transaction_id_lender uuid;
  v_transaction_id_borrower uuid;
  v_user_id uuid;
BEGIN
  -- Only proceed if status changed to 'approved' or 'active' and transactions don't already exist
  IF (NEW.status IN ('approved', 'active')) AND 
     (OLD.status IS NULL OR OLD.status NOT IN ('approved', 'active')) AND
     NOT EXISTS (
       SELECT 1 FROM loan_transactions 
       WHERE loan_request_id = NEW.id 
       AND transaction_type IN ('loan_disbursement', 'loan_receipt')
     ) THEN
    
    -- Get the user who approved (or requested if not set)
    v_user_id := COALESCE(NEW.approved_by, NEW.requested_by);
    
    -- Create transaction for LENDER (from_ledger) - money going out
    INSERT INTO transactions (
      ledger_id,
      amount,
      description,
      transaction_date,
      type_id,
      created_by
    )
    VALUES (
      NEW.from_ledger_id,
      -NEW.amount,  -- Negative because money is leaving
      'Loan disbursed to ' || (SELECT name FROM ledgers WHERE id = NEW.to_ledger_id),
      CURRENT_DATE,
      (SELECT id FROM transaction_types WHERE name = 'Transfer' LIMIT 1),
      v_user_id
    )
    RETURNING id INTO v_transaction_id_lender;
    
    -- Create double-entry records for lender transaction
    INSERT INTO transaction_entries (transaction_id, ledger_id, entry_type, amount, description)
    VALUES 
      (v_transaction_id_lender, NEW.from_ledger_id, 'credit', NEW.amount, 'Loan disbursement'),
      (v_transaction_id_lender, NEW.from_ledger_id, 'debit', NEW.amount, 'Loan disbursement offset');
    
    -- Link lender transaction to loan
    INSERT INTO loan_transactions (loan_request_id, transaction_id, ledger_id, transaction_type)
    VALUES (NEW.id, v_transaction_id_lender, NEW.from_ledger_id, 'loan_disbursement');
    
    -- Update lender ledger balance
    UPDATE ledger_balances
    SET 
      balance = balance - NEW.amount,
      last_transaction_date = CURRENT_DATE,
      last_updated = now()
    WHERE ledger_id = NEW.from_ledger_id;
    
    -- Create transaction for BORROWER (to_ledger) - money coming in
    INSERT INTO transactions (
      ledger_id,
      amount,
      description,
      transaction_date,
      type_id,
      created_by
    )
    VALUES (
      NEW.to_ledger_id,
      NEW.amount,  -- Positive because money is coming in
      'Loan received from ' || (SELECT name FROM ledgers WHERE id = NEW.from_ledger_id),
      CURRENT_DATE,
      (SELECT id FROM transaction_types WHERE name = 'Transfer' LIMIT 1),
      v_user_id
    )
    RETURNING id INTO v_transaction_id_borrower;
    
    -- Create double-entry records for borrower transaction
    INSERT INTO transaction_entries (transaction_id, ledger_id, entry_type, amount, description)
    VALUES 
      (v_transaction_id_borrower, NEW.to_ledger_id, 'debit', NEW.amount, 'Loan receipt'),
      (v_transaction_id_borrower, NEW.to_ledger_id, 'credit', NEW.amount, 'Loan receipt offset');
    
    -- Link borrower transaction to loan
    INSERT INTO loan_transactions (loan_request_id, transaction_id, ledger_id, transaction_type)
    VALUES (NEW.id, v_transaction_id_borrower, NEW.to_ledger_id, 'loan_receipt');
    
    -- Update borrower ledger balance
    UPDATE ledger_balances
    SET 
      balance = balance + NEW.amount,
      last_transaction_date = CURRENT_DATE,
      last_updated = now()
    WHERE ledger_id = NEW.to_ledger_id;
    
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to generate transactions when loan repayment is recorded
CREATE OR REPLACE FUNCTION generate_loan_repayment_transactions()
RETURNS TRIGGER AS $$
DECLARE
  v_loan_record RECORD;
  v_transaction_id_borrower uuid;
  v_transaction_id_lender uuid;
BEGIN
  -- Get loan details
  SELECT * INTO v_loan_record
  FROM loan_requests
  WHERE id = NEW.loan_request_id;
  
  -- Create transaction for BORROWER (from_ledger) - money going out
  INSERT INTO transactions (
    ledger_id,
    amount,
    description,
    transaction_date,
    type_id,
    created_by
  )
  VALUES (
    v_loan_record.from_ledger_id,
    -NEW.payment_amount,  -- Negative because money is leaving
    'Loan repayment to ' || (SELECT name FROM ledgers WHERE id = v_loan_record.to_ledger_id) || 
    CASE 
      WHEN NEW.principal_amount > 0 AND NEW.interest_amount > 0 
      THEN ' (Principal: $' || NEW.principal_amount || ', Interest: $' || NEW.interest_amount || ')'
      ELSE ''
    END,
    NEW.payment_date,
    (SELECT id FROM transaction_types WHERE name = 'Transfer' LIMIT 1),
    NEW.paid_by
  )
  RETURNING id INTO v_transaction_id_borrower;
  
  -- Create double-entry records for borrower transaction
  INSERT INTO transaction_entries (transaction_id, ledger_id, entry_type, amount, description)
  VALUES 
    (v_transaction_id_borrower, v_loan_record.from_ledger_id, 'credit', NEW.payment_amount, 'Loan repayment'),
    (v_transaction_id_borrower, v_loan_record.from_ledger_id, 'debit', NEW.payment_amount, 'Loan repayment offset');
  
  -- Link borrower transaction to loan
  INSERT INTO loan_transactions (loan_request_id, transaction_id, ledger_id, transaction_type)
  VALUES (NEW.loan_request_id, v_transaction_id_borrower, v_loan_record.from_ledger_id, 'loan_payment');
  
  -- Update borrower ledger balance
  UPDATE ledger_balances
  SET 
    balance = balance - NEW.payment_amount,
    last_transaction_date = NEW.payment_date,
    last_updated = now()
  WHERE ledger_id = v_loan_record.from_ledger_id;
  
  -- Create transaction for LENDER (to_ledger) - money coming in
  INSERT INTO transactions (
    ledger_id,
    amount,
    description,
    transaction_date,
    type_id,
    created_by
  )
  VALUES (
    v_loan_record.to_ledger_id,
    NEW.payment_amount,  -- Positive because money is coming in
    'Loan repayment from ' || (SELECT name FROM ledgers WHERE id = v_loan_record.from_ledger_id) ||
    CASE 
      WHEN NEW.principal_amount > 0 AND NEW.interest_amount > 0 
      THEN ' (Principal: $' || NEW.principal_amount || ', Interest: $' || NEW.interest_amount || ')'
      ELSE ''
    END,
    NEW.payment_date,
    (SELECT id FROM transaction_types WHERE name = 'Transfer' LIMIT 1),
    NEW.paid_by
  )
  RETURNING id INTO v_transaction_id_lender;
  
  -- Create double-entry records for lender transaction
  INSERT INTO transaction_entries (transaction_id, ledger_id, entry_type, amount, description)
  VALUES 
    (v_transaction_id_lender, v_loan_record.to_ledger_id, 'debit', NEW.payment_amount, 'Loan repayment received'),
    (v_transaction_id_lender, v_loan_record.to_ledger_id, 'credit', NEW.payment_amount, 'Loan repayment received offset');
  
  -- Link lender transaction to loan
  INSERT INTO loan_transactions (loan_request_id, transaction_id, ledger_id, transaction_type)
  VALUES (NEW.loan_request_id, v_transaction_id_lender, v_loan_record.to_ledger_id, 'loan_receipt');
  
  -- Update lender ledger balance
  UPDATE ledger_balances
  SET 
    balance = balance + NEW.payment_amount,
    last_transaction_date = NEW.payment_date,
    last_updated = now()
  WHERE ledger_id = v_loan_record.to_ledger_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for loan approval
DROP TRIGGER IF EXISTS trigger_generate_loan_disbursement ON loan_requests;
CREATE TRIGGER trigger_generate_loan_disbursement
  AFTER INSERT OR UPDATE ON loan_requests
  FOR EACH ROW
  EXECUTE FUNCTION generate_loan_disbursement_transactions();

-- Create trigger for loan repayment
DROP TRIGGER IF EXISTS trigger_generate_loan_repayment ON loan_repayments;
CREATE TRIGGER trigger_generate_loan_repayment
  AFTER INSERT ON loan_repayments
  FOR EACH ROW
  EXECUTE FUNCTION generate_loan_repayment_transactions();
