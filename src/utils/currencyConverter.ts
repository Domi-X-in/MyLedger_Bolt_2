import { supabase } from '../lib/supabase';

interface ExchangeRate {
  rate: number;
  from_currency: string;
  to_currency: string;
  effective_date: string;
}

export type SupportedCryptoSymbol = 'BTC' | 'ETH';

const CRYPTO_CACHE_TTL_MS = 60_000; // refresh every minute
const cryptoPriceCache = new Map<SupportedCryptoSymbol, { price: number; fetchedAt: number }>();

function isSupportedCryptoSymbol(symbol: string): symbol is SupportedCryptoSymbol {
  return symbol === 'BTC' || symbol === 'ETH';
}

async function fetchCryptoUsdPrice(symbol: SupportedCryptoSymbol): Promise<number> {
  const cached = cryptoPriceCache.get(symbol);
  const now = Date.now();

  if (cached && now - cached.fetchedAt < CRYPTO_CACHE_TTL_MS) {
    return cached.price;
  }

  const response = await fetch(`https://api.coinbase.com/v2/prices/${symbol}-USD/spot`);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${symbol} price from Coinbase: ${response.status}`);
  }

  const payload = await response.json();
  const amount = Number(payload?.data?.amount);

  if (!Number.isFinite(amount)) {
    throw new Error(`Invalid ${symbol} price response from Coinbase`);
  }

  cryptoPriceCache.set(symbol, { price: amount, fetchedAt: now });
  return amount;
}

export async function getCryptoUsdSpotPrice(symbol: SupportedCryptoSymbol): Promise<number> {
  return fetchCryptoUsdPrice(symbol);
}

async function getCryptoExchangeRate(
  fromCurrency: string,
  toCurrency: string
): Promise<number | null> {
  const normalizedFrom = fromCurrency.toUpperCase();
  const normalizedTo = toCurrency.toUpperCase();
  const fromIsCrypto = isSupportedCryptoSymbol(normalizedFrom);
  const toIsCrypto = isSupportedCryptoSymbol(normalizedTo);

  if (fromIsCrypto && normalizedTo === 'USD') {
    return fetchCryptoUsdPrice(normalizedFrom);
  }

  if (normalizedFrom === 'USD' && toIsCrypto) {
    const spotPrice = await fetchCryptoUsdPrice(normalizedTo);
    return 1 / spotPrice;
  }

  return null;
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
  const cryptoRate = await getCryptoExchangeRate(fromCurrency, toCurrency);
  if (cryptoRate !== null) {
    return cryptoRate;
  }

  // First, try to get direct rate (look backward for historical rate)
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

  // If no historical rate found, look forward for the nearest future rate
  const { data: forwardData, error: forwardError } = await supabase
    .from('exchange_rates')
    .select('rate')
    .eq('from_currency', fromCurrency)
    .eq('to_currency', toCurrency)
    .gt('effective_date', date)
    .order('effective_date', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (forwardError) throw forwardError;

  if (forwardData) {
    return Number(forwardData.rate);
  }

  // No direct rate found - try cross-currency conversion via USD
  // Step 1: Get from_curr → USD rate
  let rateToUsd: number | null = fromCurrency === 'USD' ? 1 : null;
  if (fromCurrency !== 'USD') {
    const { data: toUsdData, error: toUsdError } = await supabase
      .from('exchange_rates')
      .select('rate')
      .eq('from_currency', fromCurrency)
      .eq('to_currency', 'USD')
      .lte('effective_date', date)
      .order('effective_date', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (toUsdError) throw toUsdError;

    if (toUsdData) {
      rateToUsd = Number(toUsdData.rate);
    } else {
      // Look forward
      const { data: toUsdForwardData, error: toUsdForwardError } = await supabase
        .from('exchange_rates')
        .select('rate')
        .eq('from_currency', fromCurrency)
        .eq('to_currency', 'USD')
        .gt('effective_date', date)
        .order('effective_date', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (toUsdForwardError) throw toUsdForwardError;

      if (toUsdForwardData) {
        rateToUsd = Number(toUsdForwardData.rate);
      }
    }
  }

  // Step 2: Get USD → to_curr rate
  let rateFromUsd: number | null = toCurrency === 'USD' ? 1 : null;
  if (toCurrency !== 'USD') {
    const { data: fromUsdData, error: fromUsdError } = await supabase
      .from('exchange_rates')
      .select('rate')
      .eq('from_currency', 'USD')
      .eq('to_currency', toCurrency)
      .lte('effective_date', date)
      .order('effective_date', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fromUsdError) throw fromUsdError;

    if (fromUsdData) {
      rateFromUsd = Number(fromUsdData.rate);
    } else {
      // Look forward
      const { data: fromUsdForwardData, error: fromUsdForwardError } = await supabase
        .from('exchange_rates')
        .select('rate')
        .eq('from_currency', 'USD')
        .eq('to_currency', toCurrency)
        .gt('effective_date', date)
        .order('effective_date', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (fromUsdForwardError) throw fromUsdForwardError;

      if (fromUsdForwardData) {
        rateFromUsd = Number(fromUsdForwardData.rate);
      }
    }
  }

  if (rateToUsd === null || rateFromUsd === null) {
    throw new Error(
      `No exchange rate path found for ${fromCurrency} → ${toCurrency} on ${date}`
    );
  }

  return rateToUsd * rateFromUsd;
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
