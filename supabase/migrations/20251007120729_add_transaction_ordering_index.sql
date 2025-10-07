/*
  # Add index for transaction ordering performance

  1. Performance Optimization
    - Add composite index on `transactions` table for `(transaction_date, created_at)`
    - This index will significantly improve query performance for:
      - Ordering transactions chronologically
      - Pagination queries
      - Running balance calculations
      - Date range queries
  
  2. Notes
    - Uses IF NOT EXISTS to prevent errors on re-run
    - Index is created on both columns to support ORDER BY clause efficiently
*/

-- Create index for efficient transaction ordering
CREATE INDEX IF NOT EXISTS idx_transactions_date_ordering 
ON transactions(transaction_date ASC, created_at ASC);
