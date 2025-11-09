/*
  # Ensure transaction creation and updates are atomic

  This migration introduces helper functions that wrap transaction inserts and
  updates together with their associated ledger entries so the operations happen
  within a single database transaction.
*/

CREATE OR REPLACE FUNCTION create_transaction_with_entries(
  transaction_input jsonb,
  entry_inputs jsonb
)
RETURNS public.transactions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  new_transaction public.transactions;
BEGIN
  IF transaction_input IS NULL THEN
    RAISE EXCEPTION 'transaction_input cannot be null';
  END IF;

  IF entry_inputs IS NULL OR jsonb_typeof(entry_inputs) <> 'array' THEN
    RAISE EXCEPTION 'entry_inputs must be a JSON array';
  END IF;

  IF jsonb_array_length(entry_inputs) = 0 THEN
    RAISE EXCEPTION 'entry_inputs must contain at least one entry';
  END IF;

  INSERT INTO public.transactions (
    ledger_id,
    amount,
    currency_code,
    description,
    transaction_date,
    category_id,
    type_id,
    created_by,
    amount_usd
  )
  VALUES (
    (transaction_input->>'ledger_id')::uuid,
    (transaction_input->>'amount')::numeric,
    transaction_input->>'currency_code',
    COALESCE(transaction_input->>'description', ''),
    (transaction_input->>'transaction_date')::timestamptz,
    CASE
      WHEN transaction_input ? 'category_id' THEN (transaction_input->>'category_id')::uuid
      ELSE NULL
    END,
    CASE
      WHEN transaction_input ? 'type_id' THEN (transaction_input->>'type_id')::uuid
      ELSE NULL
    END,
    (transaction_input->>'created_by')::uuid,
    CASE
      WHEN transaction_input ? 'amount_usd' THEN (transaction_input->>'amount_usd')::numeric
      ELSE NULL
    END
  )
  RETURNING * INTO new_transaction;

  INSERT INTO public.transaction_entries (
    transaction_id,
    ledger_id,
    entry_type,
    amount,
    description
  )
  SELECT
    new_transaction.id,
    (entry->>'ledger_id')::uuid,
    entry->>'entry_type',
    (entry->>'amount')::numeric,
    NULLIF(entry->>'description', '')
  FROM jsonb_array_elements(entry_inputs) AS entry;

  RETURN new_transaction;
END;
$$;

CREATE OR REPLACE FUNCTION update_transaction_with_entries(
  p_transaction_id uuid,
  transaction_input jsonb,
  entry_inputs jsonb
)
RETURNS public.transactions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  updated_transaction public.transactions;
BEGIN
  IF p_transaction_id IS NULL THEN
    RAISE EXCEPTION 'transaction_id cannot be null';
  END IF;

  IF entry_inputs IS NULL OR jsonb_typeof(entry_inputs) <> 'array' THEN
    RAISE EXCEPTION 'entry_inputs must be a JSON array';
  END IF;

  IF jsonb_array_length(entry_inputs) = 0 THEN
    RAISE EXCEPTION 'entry_inputs must contain at least one entry';
  END IF;

  UPDATE public.transactions
  SET
    description = COALESCE(transaction_input->>'description', description),
    amount = COALESCE((transaction_input->>'amount')::numeric, amount),
    transaction_date = COALESCE((transaction_input->>'transaction_date')::timestamptz, transaction_date),
    ledger_id = COALESCE((transaction_input->>'ledger_id')::uuid, ledger_id),
    currency_code = COALESCE(transaction_input->>'currency_code', currency_code),
    category_id = CASE
      WHEN transaction_input ? 'category_id' THEN (transaction_input->>'category_id')::uuid
      ELSE category_id
    END,
    type_id = CASE
      WHEN transaction_input ? 'type_id' THEN (transaction_input->>'type_id')::uuid
      ELSE type_id
    END,
    amount_usd = CASE
      WHEN transaction_input ? 'amount_usd' THEN (transaction_input->>'amount_usd')::numeric
      ELSE amount_usd
    END
  WHERE id = p_transaction_id
  RETURNING * INTO updated_transaction;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaction % not found', p_transaction_id;
  END IF;

  DELETE FROM public.transaction_entries
  WHERE transaction_id = p_transaction_id;

  INSERT INTO public.transaction_entries (
    transaction_id,
    ledger_id,
    entry_type,
    amount,
    description
  )
  SELECT
    p_transaction_id,
    (entry->>'ledger_id')::uuid,
    entry->>'entry_type',
    (entry->>'amount')::numeric,
    NULLIF(entry->>'description', '')
  FROM jsonb_array_elements(entry_inputs) AS entry;

  RETURN updated_transaction;
END;
$$;

GRANT EXECUTE ON FUNCTION create_transaction_with_entries(jsonb, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION update_transaction_with_entries(uuid, jsonb, jsonb) TO authenticated;
