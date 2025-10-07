/*
  # Add admin delete policy for transactions

  1. Changes
    - Drop existing restrictive delete policy
    - Add new delete policy that allows:
      - Users to delete their own transactions
      - Admins to delete any transaction
  
  2. Security
    - Maintains user data protection
    - Grants admins necessary permissions for system management
*/

-- Drop the existing delete policy
DROP POLICY IF EXISTS "Users can delete own transactions" ON transactions;

-- Create new delete policy that allows admins to delete any transaction
CREATE POLICY "Users and admins can delete transactions"
  ON transactions
  FOR DELETE
  TO authenticated
  USING (
    created_by = auth.uid() 
    OR 
    EXISTS (
      SELECT 1 FROM users 
      WHERE users.id = auth.uid() 
      AND users.is_admin = true
    )
  );
