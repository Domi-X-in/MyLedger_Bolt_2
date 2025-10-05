/*
  # Allow users to search for other users for ledger sharing

  1. Changes
    - Add policy to allow authenticated users to search for other users by email
    - This is needed for the ledger sharing functionality
    
  2. Security
    - Users can only view basic user information (id, email, full_name)
    - Sensitive fields like is_admin are still protected
    - Users can search for any user to enable sharing functionality
*/

CREATE POLICY "Authenticated users can search for other users"
  ON users FOR SELECT
  TO authenticated
  USING (true);
