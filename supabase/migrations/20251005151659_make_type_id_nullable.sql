/*
  # Make type_id nullable in transactions table

  1. Changes
    - Alter transactions table to make type_id column nullable
    - This allows transactions to be created without specifying a transaction type
    
  2. Reason
    - Transaction type is optional metadata and should not be required
    - Users should be able to create transactions with just the essential fields
*/

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'transactions' AND column_name = 'type_id'
  ) THEN
    ALTER TABLE transactions ALTER COLUMN type_id DROP NOT NULL;
  END IF;
END $$;
