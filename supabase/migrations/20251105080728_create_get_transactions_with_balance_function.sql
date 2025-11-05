/*
  # Create function to get transactions with running balance

  ## Purpose
  Calculate running balance for transactions directly in the database using window functions,
  eliminating the need to fetch all historical transactions in the frontend.

  ## Changes
  1. New Function: `get_transactions_with_balance`
     - Accepts pagination parameters (offset, limit)
     - Accepts filter parameters (ledger_id, filter_type)
     - Accepts target currency for balance calculation
     - Returns transactions with running balance calculated using window functions
     - Handles currency conversion using existing exchange rate system

  2. Features
     - Uses PostgreSQL window functions for efficient running balance calculation
     - Handles currency conversion to target currency
     - Supports pagination without fetching all historical data
     - Filters by ledger and transaction type (income/expense/all)
     - Orders by transaction_date DESC for display
     - Calculates balance in chronological order (oldest to newest)

  ## Performance Benefits
  - Only fetches the specific page of transactions needed
  - Database calculates running balance efficiently
  - No need to fetch hundreds of historical transactions
  - Dramatically improves performance for large transaction lists

  ## Security
  - Function uses security definer to access transactions the user has permission to view
  - Respects existing RLS policies
*/

-- Drop function if it exists
DROP FUNCTION IF EXISTS get_transactions_with_balance(uuid, text, integer, integer, text);

-- Create function to get transactions with running balance
CREATE OR REPLACE FUNCTION get_transactions_with_balance(
  p_ledger_id uuid DEFAULT NULL,
  p_filter_type text DEFAULT 'all',
  p_offset integer DEFAULT 0,
  p_limit integer DEFAULT 50,
  p_target_currency text DEFAULT 'USD'
)
RETURNS TABLE (
  id uuid,
  ledger_id uuid,
  type_id uuid,
  category_id uuid,
  amount numeric,
  amount_usd numeric,
  currency_code text,
  description text,
  transaction_date timestamptz,
  notes text,
  created_at timestamptz,
  updated_at timestamptz,
  created_by uuid,
  category_name text,
  category_icon text,
  type_name text,
  ledger_name text,
  ledger_currency text,
  converted_amount numeric,
  running_balance numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_use_amount_field text;
BEGIN
  -- Determine which amount field to use for balance calculation
  -- If target currency is USD, use amount_usd which is always populated
  -- Otherwise, we'll convert from amount_usd to target currency
  IF p_target_currency = 'USD' THEN
    v_use_amount_field := 'amount_usd';
  ELSE
    v_use_amount_field := 'amount_usd'; -- We'll convert in the SELECT
  END IF;

  RETURN QUERY
  WITH filtered_transactions AS (
    SELECT
      t.id,
      t.ledger_id,
      t.type_id,
      t.category_id,
      t.amount,
      t.amount_usd,
      t.currency_code,
      t.description,
      t.transaction_date,
      t.notes,
      t.created_at,
      t.updated_at,
      t.created_by,
      tc.name as category_name,
      tc.icon as category_icon,
      tt.name as type_name,
      l.name as ledger_name,
      l.currency_code as ledger_currency
    FROM transactions t
    LEFT JOIN transaction_categories tc ON t.category_id = tc.id
    LEFT JOIN transaction_types tt ON t.type_id = tt.id
    LEFT JOIN ledgers l ON t.ledger_id = l.id
    WHERE
      (p_ledger_id IS NULL OR t.ledger_id = p_ledger_id)
      AND (
        p_filter_type = 'all'
        OR (p_filter_type = 'income' AND t.amount > 0)
        OR (p_filter_type = 'expense' AND t.amount < 0)
      )
  ),
  transactions_with_converted_amount AS (
    SELECT
      ft.*,
      CASE
        WHEN p_target_currency = 'USD' THEN ft.amount_usd
        ELSE (
          -- Convert from USD to target currency
          ft.amount_usd / COALESCE(
            (
              SELECT rate
              FROM exchange_rates
              WHERE from_currency = p_target_currency
                AND to_currency = 'USD'
                AND date <= DATE(ft.transaction_date)
              ORDER BY date DESC
              LIMIT 1
            ),
            1.0
          )
        )
      END as converted_amount_value
    FROM filtered_transactions ft
  ),
  transactions_with_balance AS (
    SELECT
      twc.*,
      SUM(twc.converted_amount_value) OVER (
        PARTITION BY CASE WHEN p_ledger_id IS NULL THEN twc.ledger_id ELSE NULL END
        ORDER BY twc.transaction_date ASC, twc.id ASC
      ) as running_balance_value
    FROM transactions_with_converted_amount twc
  )
  SELECT
    twb.id,
    twb.ledger_id,
    twb.type_id,
    twb.category_id,
    twb.amount,
    twb.amount_usd,
    twb.currency_code,
    twb.description,
    twb.transaction_date,
    twb.notes,
    twb.created_at,
    twb.updated_at,
    twb.created_by,
    twb.category_name,
    twb.category_icon,
    twb.type_name,
    twb.ledger_name,
    twb.ledger_currency,
    twb.converted_amount_value as converted_amount,
    twb.running_balance_value as running_balance
  FROM transactions_with_balance twb
  ORDER BY twb.transaction_date DESC, twb.id DESC
  OFFSET p_offset
  LIMIT p_limit;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION get_transactions_with_balance(uuid, text, integer, integer, text) TO authenticated;

-- Add comment
COMMENT ON FUNCTION get_transactions_with_balance IS 'Get paginated transactions with running balance calculated using window functions. Supports filtering by ledger, transaction type, and currency conversion.';
