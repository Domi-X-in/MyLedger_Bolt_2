/*
  # Fix Audit Trigger Action Type

  ## Overview
  Fixes the trigger function to use the correct action type values that match
  the check constraint ('created', 'updated', 'deleted' instead of 'insert', 'update', 'delete').

  ## Changes
  - Update the audit_transaction_changes() function to map TG_OP correctly:
    - INSERT -> 'created'
    - UPDATE -> 'updated'
    - DELETE -> 'deleted'
*/

-- Drop and recreate the trigger function with correct action type mapping
CREATE OR REPLACE FUNCTION audit_transaction_changes()
RETURNS TRIGGER AS $$
DECLARE
  changed_fields_array text[] := '{}';
  old_json jsonb;
  new_json jsonb;
  action_type_value text;
BEGIN
  -- Map trigger operation to action type
  IF TG_OP = 'DELETE' THEN
    action_type_value := 'deleted';
    old_json := to_jsonb(OLD);
    new_json := NULL;
  ELSIF TG_OP = 'INSERT' THEN
    action_type_value := 'created';
    old_json := NULL;
    new_json := to_jsonb(NEW);
  ELSE -- UPDATE
    action_type_value := 'updated';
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
    action_type_value,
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
