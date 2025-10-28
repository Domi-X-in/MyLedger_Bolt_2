import { supabase } from '../lib/supabase';

interface ExchangeRate {
  rate: number;
  from_currency: string;
  to_currency: string;
  effective_date: string;
}

export async function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  date: string
): Promise<number> {
  if (amount === 0) return 0;
  if (fromCurrency === toCurrency) return amount;

  if (fromCurrency === 'USD') {
    const rate = await getExchangeRate('USD', toCurrency, date);
    return amount * rate;
  }

  if (toCurrency === 'USD') {
    const rate = await getExchangeRate(fromCurrency, 'USD', date);
    return amount * rate;
  }

  const amountInUSD = await convertCurrency(amount, fromCurrency, 'USD', date);
  return convertCurrency(amountInUSD, 'USD', toCurrency, date);
}

async function getExchangeRate(
  fromCurrency: string,
  toCurrency: string,
  date: string
): Promise<number> {
  let { data, error } = await supabase
    .from('exchange_rates')
    .select('rate')
    .eq('from_currency', fromCurrency)
    .eq('to_currency', toCurrency)
    .lte('effective_date', date)
    .order('effective_date', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;

  if (data) {
    return Number(data.rate);
  }

  const { data: reverseData, error: reverseError } = await supabase
    .from('exchange_rates')
    .select('rate')
    .eq('from_currency', toCurrency)
    .eq('to_currency', fromCurrency)
    .lte('effective_date', date)
    .order('effective_date', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (reverseError) throw reverseError;

  if (reverseData) {
    return 1 / Number(reverseData.rate);
  }

  console.warn(`No exchange rate found for ${fromCurrency} → ${toCurrency} on ${date}, using 1:1`);
  return 1;
}

export async function batchConvertCurrency(
  transactions: Array<{ amount: number; currency_code: string; transaction_date: string }>,
  targetCurrency: string
): Promise<Map<number, number>> {
  const result = new Map<number, number>();

  const sameAsCurrency = transactions.filter(t => t.currency_code === targetCurrency);
  const needsConversion = transactions.filter(t => t.currency_code !== targetCurrency);

  sameAsCurrency.forEach((t, originalIdx) => {
    const idx = transactions.indexOf(t);
    result.set(idx, t.amount);
  });

  if (needsConversion.length === 0) {
    return result;
  }

  const uniqueDates = [...new Set(needsConversion.map(t => t.transaction_date))].sort();

  const rateCache = new Map<string, number>();

  for (const transaction of needsConversion) {
    const cacheKey = `${transaction.currency_code}-${targetCurrency}-${transaction.transaction_date}`;

    let rate: number;
    if (rateCache.has(cacheKey)) {
      rate = rateCache.get(cacheKey)!;
    } else {
      rate = await getConversionRate(transaction.currency_code, targetCurrency, transaction.transaction_date);
      rateCache.set(cacheKey, rate);
    }

    const idx = transactions.indexOf(transaction);
    result.set(idx, transaction.amount * rate);
  }

  return result;
}

async function getConversionRate(
  fromCurrency: string,
  toCurrency: string,
  date: string
): Promise<number> {
  if (fromCurrency === toCurrency) return 1;

  if (fromCurrency === 'USD') {
    return await getExchangeRate('USD', toCurrency, date);
  }

  if (toCurrency === 'USD') {
    return await getExchangeRate(fromCurrency, 'USD', date);
  }

  const toUSDRate = await getExchangeRate(fromCurrency, 'USD', date);
  const usdToTargetRate = await getExchangeRate('USD', toCurrency, date);
  return toUSDRate * usdToTargetRate;
}
