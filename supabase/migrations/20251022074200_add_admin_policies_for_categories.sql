/*
  # Add admin policies for transaction categories management

  1. Changes
    - Add admin SELECT policy to view all categories (including inactive)
    - Add admin INSERT policy to create new categories
    - Add admin UPDATE policy to edit categories
    - Add admin DELETE policy to remove categories

  2. Security
    - All policies check for admin role using auth.jwt()->>'role' = 'admin'
    - Regular users maintain existing SELECT policy for active categories only
*/

-- Admin can view all categories (active and inactive)
CREATE POLICY "Admins can view all categories"
  ON transaction_categories FOR SELECT
  TO authenticated
  USING (
    (auth.jwt()->>'role')::text = 'admin'
  );

-- Admin can create new categories
CREATE POLICY "Admins can create categories"
  ON transaction_categories FOR INSERT
  TO authenticated
  WITH CHECK (
    (auth.jwt()->>'role')::text = 'admin'
  );

-- Admin can update categories
CREATE POLICY "Admins can update categories"
  ON transaction_categories FOR UPDATE
  TO authenticated
  USING (
    (auth.jwt()->>'role')::text = 'admin'
  )
  WITH CHECK (
    (auth.jwt()->>'role')::text = 'admin'
  );

-- Admin can delete categories
CREATE POLICY "Admins can delete categories"
  ON transaction_categories FOR DELETE
  TO authenticated
  USING (
    (auth.jwt()->>'role')::text = 'admin'
  );
