/*
  # Create Email Transaction Imports Tracking Table

  1. New Tables
    - `email_transaction_imports`
      - `id` (uuid, primary key) - Unique import record ID
      - `user_id` (uuid, foreign key) - User who owns this import
      - `transaction_id` (uuid, foreign key, nullable) - Created transaction (null if failed)
      - `source` (text) - Import source (e.g., "make", "gmail_api")
      - `email_id` (text) - Email address from the import payload
      - `raw_payload` (jsonb) - Complete JSON payload received
      - `success` (boolean) - Whether import succeeded
      - `error_message` (text, nullable) - Error details if failed
      - `error_code` (text, nullable) - Machine-readable error code
      - `created_at` (timestamptz) - When import was processed

  2. Security
    - Enable RLS on `email_transaction_imports` table
    - Add policy for users to read their own import history
    - Add policy for service role to insert records
    - Add policy for admins to view all imports

  3. Indexes
    - Index on user_id for fast user lookups
    - Index on email_id for duplicate checking
    - Index on created_at for chronological queries
    - Index on transaction_id for linking back to transactions
*/

-- Create the email transaction imports table
CREATE TABLE IF NOT EXISTS email_transaction_imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  transaction_id UUID REFERENCES transactions(id) ON DELETE SET NULL,
  source TEXT DEFAULT 'make',
  email_id TEXT,
  raw_payload JSONB,
  success BOOLEAN DEFAULT true,
  error_message TEXT,
  error_code TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_email_imports_user_id 
  ON email_transaction_imports(user_id);

CREATE INDEX IF NOT EXISTS idx_email_imports_email_id 
  ON email_transaction_imports(email_id);

CREATE INDEX IF NOT EXISTS idx_email_imports_created_at 
  ON email_transaction_imports(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_imports_transaction_id 
  ON email_transaction_imports(transaction_id);

CREATE INDEX IF NOT EXISTS idx_email_imports_success 
  ON email_transaction_imports(success);

-- Enable Row Level Security
ALTER TABLE email_transaction_imports ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own import history
CREATE POLICY "Users can view own import history"
  ON email_transaction_imports
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Admins can view all import history
CREATE POLICY "Admins can view all import history"
  ON email_transaction_imports
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.is_admin = true
    )
  );

-- Policy: Service role can insert import records (for Edge Function)
CREATE POLICY "Service role can insert import records"
  ON email_transaction_imports
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Policy: Users can delete their own import history
CREATE POLICY "Users can delete own import history"
  ON email_transaction_imports
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);