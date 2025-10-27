import { supabase } from '../lib/supabase';

interface ExchangeRate {
  rate: number;
}

/**
 * Converts an amount from one currency to another using exchange rates via USD as intermediate
 * @param amountUsd - The amount in USD (from amount_usd field)
 * @param targetCurrencyCode - The target currency code (e.g., 'INR', 'EUR')
 * @param transactionDate - The date of the transaction for historical rates
 * @returns The converted amount in target currency
 */
export async function convertToTargetCurrency(
  amountUsd: number | null,
  targetCurrencyCode: string,
  transactionDate: string
): Promise<number> {
  // If no USD amount or target is USD, return as-is
  if (amountUsd === null) return 0;
  if (targetCurrencyCode === 'USD') return amountUsd;

  try {
    // Get exchange rate for target currency on transaction date
    const { data, error } = await supabase
      .from('exchange_rates')
      .select('rate')
      .eq('currency_code', targetCurrencyCode)
      .lte('effective_date', transactionDate)
      .order('effective_date', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      console.warn(`No exchange rate found for ${targetCurrencyCode} on ${transactionDate}, using 1:1`);
      return amountUsd;
    }

    // Convert USD to target currency
    return amountUsd * data.rate;
  } catch (error) {
    console.error('Error converting currency:', error);
    return amountUsd; // Fallback to USD amount
  }
}

/**
 * Batch converts multiple amounts to target currency
 * More efficient than individual conversions when dealing with multiple transactions
 */
export async function batchConvertToTargetCurrency(
  transactions: Array<{ amount_usd: number | null; transaction_date: string; currency_code: string }>,
  targetCurrencyCode: string
): Promise<Map<string, number>> {
  if (targetCurrencyCode === 'USD') {
    // No conversion needed, return USD amounts
    return new Map(
      transactions.map((t, idx) => [
        `${idx}`,
        t.amount_usd || 0
      ])
    );
  }

  // Get unique dates to minimize queries
  const uniqueDates = [...new Set(transactions.map(t => t.transaction_date))].sort();

  // Fetch all relevant exchange rates in one query
  const { data: rates, error } = await supabase
    .from('exchange_rates')
    .select('currency_code, rate, effective_date')
    .eq('currency_code', targetCurrencyCode)
    .order('effective_date', { ascending: true });

  if (error) {
    console.error('Error fetching exchange rates:', error);
    // Fallback: return USD amounts
    return new Map(
      transactions.map((t, idx) => [
        `${idx}`,
        t.amount_usd || 0
      ])
    );
  }

  // Build a date -> rate lookup
  const getRateForDate = (date: string): number => {
    if (!rates || rates.length === 0) return 1;

    // Find the most recent rate before or on the transaction date
    const applicableRate = rates
      .filter(r => r.effective_date <= date)
      .pop();

    return applicableRate?.rate || 1;
  };

  // Convert each transaction
  const conversions = new Map<string, number>();
  transactions.forEach((transaction, idx) => {
    const amountUsd = transaction.amount_usd || 0;
    const rate = getRateForDate(transaction.transaction_date);
    conversions.set(`${idx}`, amountUsd * rate);
  });

  return conversions;
}
