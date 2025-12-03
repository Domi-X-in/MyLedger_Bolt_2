/*
  # Fix Security Vulnerability: Prevent Privilege Escalation

  1. Changes
    - Create a trigger function `check_users_update_permissions`
    - Create a trigger `check_users_update_permissions_trigger` on `users` table

  2. Security
    - Prevents users from changing their own `is_admin` status via RLS updates.
    - Raises an exception if `is_admin` is modified by the user who owns the record.
*/

CREATE OR REPLACE FUNCTION check_users_update_permissions()
RETURNS TRIGGER AS $$
BEGIN
  -- Check if is_admin is being changed
  IF NEW.is_admin IS DISTINCT FROM OLD.is_admin THEN
    -- If the user is trying to update their OWN record (which is what the RLS allows),
    -- they should NOT be able to change is_admin.
    -- We check if the current auth user is the same as the record owner.
    IF auth.uid() = OLD.id THEN
        RAISE EXCEPTION 'You are not authorized to change the admin status.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS check_users_update_permissions_trigger ON users;

CREATE TRIGGER check_users_update_permissions_trigger
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION check_users_update_permissions();
