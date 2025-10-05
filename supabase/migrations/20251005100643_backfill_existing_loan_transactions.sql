/*
  # Backfill Existing Loan Transactions

  ## Overview
  This migration generates transactions for existing approved loans that don't have
  associated transaction records yet.

  ## What It Does
  - Finds all approved/active loans without transaction records
  - Creates disbursement and receipt transactions for each
  - Updates ledger balances accordingly
  - Links transactions via loan_transactions table
*/

DO $$
DECLARE
  loan_record RECORD;
  v_transaction_id_lender uuid;
  v_transaction_id_borrower uuid;
  v_user_id uuid;
BEGIN
  -- Loop through all approved loans without transactions
  FOR loan_record IN 
    SELECT lr.* 
    FROM loan_requests lr
    WHERE lr.status IN ('approved', 'active')
    AND NOT EXISTS (
      SELECT 1 FROM loan_transactions lt
      WHERE lt.loan_request_id = lr.id
      AND lt.transaction_type IN ('loan_disbursement', 'loan_receipt')
    )
  LOOP
    -- Get the user who approved (or requested if not set)
    v_user_id := COALESCE(loan_record.approved_by, loan_record.requested_by);
    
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
      loan_record.from_ledger_id,
      -loan_record.amount,
      'Loan disbursed to ' || (SELECT name FROM ledgers WHERE id = loan_record.to_ledger_id),
      COALESCE(loan_record.approved_at::date, loan_record.requested_at::date, CURRENT_DATE),
      (SELECT id FROM transaction_types WHERE name = 'Transfer' LIMIT 1),
      v_user_id
    )
    RETURNING id INTO v_transaction_id_lender;
    
    -- Create double-entry records for lender transaction
    INSERT INTO transaction_entries (transaction_id, ledger_id, entry_type, amount, description)
    VALUES 
      (v_transaction_id_lender, loan_record.from_ledger_id, 'credit', loan_record.amount, 'Loan disbursement'),
      (v_transaction_id_lender, loan_record.from_ledger_id, 'debit', loan_record.amount, 'Loan disbursement offset');
    
    -- Link lender transaction to loan
    INSERT INTO loan_transactions (loan_request_id, transaction_id, ledger_id, transaction_type)
    VALUES (loan_record.id, v_transaction_id_lender, loan_record.from_ledger_id, 'loan_disbursement');
    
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
      loan_record.to_ledger_id,
      loan_record.amount,
      'Loan received from ' || (SELECT name FROM ledgers WHERE id = loan_record.from_ledger_id),
      COALESCE(loan_record.approved_at::date, loan_record.requested_at::date, CURRENT_DATE),
      (SELECT id FROM transaction_types WHERE name = 'Transfer' LIMIT 1),
      v_user_id
    )
    RETURNING id INTO v_transaction_id_borrower;
    
    -- Create double-entry records for borrower transaction
    INSERT INTO transaction_entries (transaction_id, ledger_id, entry_type, amount, description)
    VALUES 
      (v_transaction_id_borrower, loan_record.to_ledger_id, 'debit', loan_record.amount, 'Loan receipt'),
      (v_transaction_id_borrower, loan_record.to_ledger_id, 'credit', loan_record.amount, 'Loan receipt offset');
    
    -- Link borrower transaction to loan
    INSERT INTO loan_transactions (loan_request_id, transaction_id, ledger_id, transaction_type)
    VALUES (loan_record.id, v_transaction_id_borrower, loan_record.to_ledger_id, 'loan_receipt');
    
    RAISE NOTICE 'Created transactions for loan %', loan_record.id;
  END LOOP;
END $$;
