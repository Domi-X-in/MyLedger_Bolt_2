/*
  # Add USD to INR exchange rate

  ## Problem
  Only INR→USD rate exists in the system (0.011263).
  For cross-currency conversions like EUR→INR, we need USD→INR rate.
  
  ## Solution
  Calculate and add the inverse rate: USD→INR = 1 / (INR→USD)
  USD→INR = 1 / 0.011263 = 88.78
  
  ## Impact
  - Enables cross-currency conversions to INR
  - Ledger balances in INR can now correctly convert transactions from any currency
*/

-- Add USD to INR exchange rate (inverse of INR to USD)
INSERT INTO exchange_rates (from_currency, to_currency, rate, effective_date)
VALUES ('USD', 'INR', 88.78, '2025-10-09 09:47:30.025381+00')
ON CONFLICT DO NOTHING;