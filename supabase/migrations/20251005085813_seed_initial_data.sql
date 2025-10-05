/*
  # Seed Initial Categories and Transaction Types

  1. New Data
    - Insert default transaction categories (Food, Transport, Housing, etc.)
    - Insert default transaction types (Cash, Card, Bank Transfer, etc.)
  
  2. Notes
    - Only inserts if tables are empty to avoid duplicates
    - Categories are essential for transaction organization
    - Transaction types help track payment methods
*/

-- Insert default transaction categories (only if table is empty)
INSERT INTO transaction_categories (name, description, color)
SELECT * FROM (VALUES
  ('Food & Dining', 'Groceries, restaurants, and food delivery', '#EF4444'),
  ('Transportation', 'Gas, public transit, car maintenance', '#F59E0B'),
  ('Housing', 'Rent, mortgage, utilities, maintenance', '#8B5CF6'),
  ('Shopping', 'Clothing, electronics, and general shopping', '#EC4899'),
  ('Entertainment', 'Movies, events, subscriptions', '#06B6D4'),
  ('Healthcare', 'Medical expenses, insurance, pharmacy', '#10B981'),
  ('Education', 'Tuition, books, courses', '#3B82F6'),
  ('Personal Care', 'Haircuts, gym, beauty', '#F97316'),
  ('Bills & Utilities', 'Phone, internet, electricity', '#6366F1'),
  ('Insurance', 'Life, health, car insurance', '#8B5CF6'),
  ('Debt Payment', 'Loan payments, credit card payments', '#EF4444'),
  ('Savings', 'Transfers to savings accounts', '#10B981'),
  ('Income', 'Salary, freelance, business income', '#10B981'),
  ('Investment', 'Investment returns and dividends', '#059669'),
  ('Other', 'Miscellaneous transactions', '#6B7280')
) AS v(name, description, color)
WHERE NOT EXISTS (SELECT 1 FROM transaction_categories LIMIT 1);

-- Insert default transaction types (only if table is empty)
INSERT INTO transaction_types (name, description, balance_effect)
SELECT * FROM (VALUES
  ('Cash', 'Cash payment or receipt', 'subtract'),
  ('Debit Card', 'Debit card transaction', 'subtract'),
  ('Credit Card', 'Credit card transaction', 'subtract'),
  ('Bank Transfer', 'Direct bank transfer or ACH', 'subtract'),
  ('Check', 'Check payment', 'subtract'),
  ('Digital Wallet', 'PayPal, Venmo, Apple Pay, etc.', 'subtract'),
  ('Direct Deposit', 'Automatic deposit', 'add'),
  ('Wire Transfer', 'Wire transfer', 'subtract'),
  ('Other', 'Other payment method', 'neutral')
) AS v(name, description, balance_effect)
WHERE NOT EXISTS (SELECT 1 FROM transaction_types LIMIT 1);
