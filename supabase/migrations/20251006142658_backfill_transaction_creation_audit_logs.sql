/*
  # Backfill Transaction Creation Audit Logs

  ## Overview
  This migration creates 'created' audit log entries for all existing transactions
  that don't have any audit history yet. This ensures every transaction has at least
  a creation record showing when it was initially created.

  ## Changes
  - Insert 'created' audit log entries for all existing transactions
  - Use the transaction's created_by and created_at fields
  - Set new_values to the current transaction state
  - Only insert for transactions that don't already have audit logs
*/

-- Backfill creation audit logs for existing transactions
INSERT INTO transaction_audit_logs (
  transaction_id,
  action_type,
  changed_by,
  changed_at,
  old_values,
  new_values,
  changed_fields
)
SELECT 
  t.id,
  'created',
  t.created_by,
  t.created_at,
  NULL,
  to_jsonb(t.*),
  '{}'::text[]
FROM transactions t
WHERE NOT EXISTS (
  SELECT 1 FROM transaction_audit_logs tal
  WHERE tal.transaction_id = t.id
  AND tal.action_type = 'created'
);
