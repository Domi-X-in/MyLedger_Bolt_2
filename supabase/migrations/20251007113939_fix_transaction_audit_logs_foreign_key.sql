/*
  # Fix Transaction Audit Logs Foreign Key Constraint

  1. Problem
    - The foreign key constraint on transaction_audit_logs.transaction_id prevents
      audit logs from being created when transactions are deleted
    - This defeats the purpose of audit logs, which should persist historical records
  
  2. Solution
    - Remove the foreign key constraint
    - Audit logs should maintain historical transaction IDs even after deletion
    - This allows us to keep a complete audit trail
  
  3. Security
    - No security impact - audit logs remain immutable
    - Historical data is preserved for compliance and auditing
*/

-- Remove the foreign key constraint that prevents audit log creation on delete
ALTER TABLE transaction_audit_logs 
DROP CONSTRAINT IF EXISTS transaction_audit_logs_transaction_id_fkey;

-- Add an index on transaction_id for query performance
CREATE INDEX IF NOT EXISTS idx_transaction_audit_logs_transaction_id 
ON transaction_audit_logs(transaction_id);
