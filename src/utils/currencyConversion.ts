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
    // Try to find USD -> Target rate
    let { data, error } = await supabase
      .from('exchange_rates')
      .select('rate, from_currency, to_currency')
      .eq('from_currency', 'USD')
      .eq('to_currency', targetCurrencyCode)
      .lte('effective_date', transactionDate)
      .order('effective_date', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;

    if (data) {
      // Direct USD -> Target rate found
      return amountUsd * Number(data.rate);
    }

    // Try reverse: Target -> USD rate (need to invert)
    const { data: reverseData, error: reverseError } = await supabase
      .from('exchange_rates')
      .select('rate, from_currency, to_currency')
      .eq('from_currency', targetCurrencyCode)
      .eq('to_currency', 'USD')
      .lte('effective_date', transactionDate)
      .order('effective_date', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (reverseError) throw reverseError;

    if (reverseData) {
      // Invert the rate: if INR->USD is 0.011263, then USD->INR is 1/0.011263 = 88.79
      const invertedRate = 1 / Number(reverseData.rate);
      return amountUsd * invertedRate;
    }

    console.warn(`No exchange rate found for ${targetCurrencyCode} on ${transactionDate}, using 1:1`);
    return amountUsd;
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
  // Try USD -> Target
  let { data: rates, error } = await supabase
    .from('exchange_rates')
    .select('from_currency, to_currency, rate, effective_date')
    .eq('from_currency', 'USD')
    .eq('to_currency', targetCurrencyCode)
    .order('effective_date', { ascending: true });

  let useInverseRate = false;

  // If not found, try Target -> USD (inverse)
  if (!rates || rates.length === 0) {
    const reverseQuery = await supabase
      .from('exchange_rates')
      .select('from_currency, to_currency, rate, effective_date')
      .eq('from_currency', targetCurrencyCode)
      .eq('to_currency', 'USD')
      .order('effective_date', { ascending: true });

    rates = reverseQuery.data;
    useInverseRate = true;
    error = reverseQuery.error;
  }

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

    if (!applicableRate) return 1;

    const rate = Number(applicableRate.rate);
    // If we're using inverse rate (Target->USD), invert it to get USD->Target
    return useInverseRate ? (1 / rate) : rate;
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
