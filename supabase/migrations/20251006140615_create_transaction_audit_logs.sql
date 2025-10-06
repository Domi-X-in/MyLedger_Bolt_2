/*
  # Create Transaction Audit Logs System

  ## Overview
  This migration creates a comprehensive audit logging system for tracking all changes
  to transactions. It captures creates, updates, and deletes with full historical data.

  ## 1. New Tables
    - `transaction_audit_logs`
      - `id` (uuid, primary key) - Unique identifier for each audit entry
      - `transaction_id` (uuid, foreign key) - Links to the transaction being tracked
      - `action_type` (text) - Type of action: 'created', 'updated', or 'deleted'
      - `changed_by` (uuid, foreign key) - User who made the change
      - `changed_at` (timestamptz) - When the change occurred
      - `old_values` (jsonb) - Complete state before the change (null for creates)
      - `new_values` (jsonb) - Complete state after the change (null for deletes)
      - `changed_fields` (text[]) - Array of field names that were modified

  ## 2. Trigger Function
    - `audit_transaction_changes()` - Automatically logs all transaction modifications
    - Captures INSERT, UPDATE, and DELETE operations
    - Extracts changed fields by comparing old and new values
    - Stores complete snapshots of transaction state

  ## 3. Security
    - Enable RLS on `transaction_audit_logs` table
    - Users can only view audit logs for transactions in ledgers they have access to
    - Policies check against ledger_permissions for shared access

  ## 4. Indexes
    - Index on `transaction_id` for fast lookup of transaction history
    - Index on `changed_at` for chronological queries
    - Index on `changed_by` for user-based filtering
*/

-- Create the audit logs table
CREATE TABLE IF NOT EXISTS transaction_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  action_type text NOT NULL CHECK (action_type IN ('created', 'updated', 'deleted')),
  changed_by uuid REFERENCES auth.users(id),
  changed_at timestamptz DEFAULT now() NOT NULL,
  old_values jsonb,
  new_values jsonb,
  changed_fields text[] DEFAULT '{}'
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_audit_logs_transaction_id ON transaction_audit_logs(transaction_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_changed_at ON transaction_audit_logs(changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_changed_by ON transaction_audit_logs(changed_by);

-- Enable RLS
ALTER TABLE transaction_audit_logs ENABLE ROW LEVEL SECURITY;

-- Create policy: Users can view audit logs for transactions they have access to
CREATE POLICY "Users can view audit logs for accessible transactions"
  ON transaction_audit_logs
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM transactions t
      INNER JOIN ledgers l ON t.ledger_id = l.id
      WHERE t.id = transaction_audit_logs.transaction_id
      AND (
        l.owner_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM ledger_permissions lp
          WHERE lp.ledger_id = l.id
          AND lp.user_id = auth.uid()
        )
      )
    )
  );

-- Create trigger function to automatically log transaction changes
CREATE OR REPLACE FUNCTION audit_transaction_changes()
RETURNS TRIGGER AS $$
DECLARE
  changed_fields_array text[] := '{}';
  old_json jsonb;
  new_json jsonb;
BEGIN
  -- Convert rows to JSON for storage
  IF TG_OP = 'DELETE' THEN
    old_json := to_jsonb(OLD);
    new_json := NULL;
  ELSIF TG_OP = 'INSERT' THEN
    old_json := NULL;
    new_json := to_jsonb(NEW);
  ELSE -- UPDATE
    old_json := to_jsonb(OLD);
    new_json := to_jsonb(NEW);
    
    -- Identify which fields changed
    IF OLD.description IS DISTINCT FROM NEW.description THEN
      changed_fields_array := array_append(changed_fields_array, 'description');
    END IF;
    IF OLD.amount IS DISTINCT FROM NEW.amount THEN
      changed_fields_array := array_append(changed_fields_array, 'amount');
    END IF;
    IF OLD.transaction_date IS DISTINCT FROM NEW.transaction_date THEN
      changed_fields_array := array_append(changed_fields_array, 'transaction_date');
    END IF;
    IF OLD.category_id IS DISTINCT FROM NEW.category_id THEN
      changed_fields_array := array_append(changed_fields_array, 'category_id');
    END IF;
    IF OLD.type_id IS DISTINCT FROM NEW.type_id THEN
      changed_fields_array := array_append(changed_fields_array, 'type_id');
    END IF;
    IF OLD.ledger_id IS DISTINCT FROM NEW.ledger_id THEN
      changed_fields_array := array_append(changed_fields_array, 'ledger_id');
    END IF;
  END IF;

  -- Insert audit log entry
  INSERT INTO transaction_audit_logs (
    transaction_id,
    action_type,
    changed_by,
    changed_at,
    old_values,
    new_values,
    changed_fields
  ) VALUES (
    COALESCE(NEW.id, OLD.id),
    LOWER(TG_OP),
    auth.uid(),
    now(),
    old_json,
    new_json,
    changed_fields_array
  );

  -- Return appropriate value based on operation
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  ELSE
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on transactions table
DROP TRIGGER IF EXISTS audit_transaction_changes_trigger ON transactions;
CREATE TRIGGER audit_transaction_changes_trigger
  AFTER INSERT OR UPDATE OR DELETE ON transactions
  FOR EACH ROW
  EXECUTE FUNCTION audit_transaction_changes();
