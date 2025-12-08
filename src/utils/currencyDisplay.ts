import { SupportedCryptoSymbol } from './currencyConverter';

const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const formatUsd = (value: number) => usdFormatter.format(value);

export const normalizeCurrencyCode = (value?: string | null) => (value || '').toUpperCase();

export const isCryptoCurrency = (currency?: string | null): currency is SupportedCryptoSymbol => {
  if (!currency) return false;
  const normalized = currency.toUpperCase();
  return normalized === 'BTC' || normalized === 'ETH';
};

export const getCurrencyDisplayLabel = (currency?: string | null) => {
  const normalized = normalizeCurrencyCode(currency);
  if (normalized === 'BTC') return '₿';
  if (normalized === 'ETH') return 'Ξ';
  return currency || 'USD';
};
