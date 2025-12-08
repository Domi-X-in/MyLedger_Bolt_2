import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import DashboardCard from './DashboardCard';
import { useDashboardFilters } from '../../context/DashboardFiltersContext';
import { useTransactionsFeed } from '../../hooks/useTransactionsFeed';
import type { CostRankingPoint } from '../../hooks/useCostRankingData';
import { getCryptoUsdSpotPrice, SupportedCryptoSymbol } from '../../utils/currencyConverter';
import { formatUsd, getCurrencyDisplayLabel, isCryptoCurrency, normalizeCurrencyCode } from '../../utils/currencyDisplay';

interface TransactionsCardProps {
  selectedCategory: CostRankingPoint | null;
  onClearCategory: () => void;
}

export default function TransactionsCard({ selectedCategory, onClearCategory }: TransactionsCardProps) {
  const { ledgerId, ledgerCurrency, rangeStart, rangeEnd } = useDashboardFilters();
  const [page, setPage] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [cryptoPrices, setCryptoPrices] = useState<Partial<Record<SupportedCryptoSymbol, number>>>({});

  useEffect(() => {
    setPage(0);
  }, [ledgerId, rangeStart?.toISOString(), rangeEnd?.toISOString(), selectedCategory, itemsPerPage]);

  const { data, loading, error, hasMore, totalCount } = useTransactionsFeed({
    ledgerId,
    ledgerCurrency: ledgerCurrency || null,
    rangeStart,
    rangeEnd,
    categoryId: selectedCategory ? selectedCategory.categoryId ?? null : undefined,
    page,
    pageSize: itemsPerPage,
  });

  const defaultFormatter = useMemo(
    () =>
      new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: ledgerCurrency || 'USD',
        maximumFractionDigits: 2,
      }),
    [ledgerCurrency]
  );

  useEffect(() => {
    const symbols = new Set<SupportedCryptoSymbol>();
    const normalizedLedgerCurrency = normalizeCurrencyCode(ledgerCurrency);
    if (isCryptoCurrency(normalizedLedgerCurrency)) {
      symbols.add(normalizedLedgerCurrency as SupportedCryptoSymbol);
    }

    data.forEach((transaction) => {
      const amountCurrency = normalizeCurrencyCode(transaction.currency_code);
      if (isCryptoCurrency(amountCurrency)) {
        symbols.add(amountCurrency as SupportedCryptoSymbol);
      }
      const balanceCurrency = normalizeCurrencyCode(transaction.balance_currency);
      if (isCryptoCurrency(balanceCurrency)) {
        symbols.add(balanceCurrency as SupportedCryptoSymbol);
      }
    });

    if (symbols.size === 0) {
      return;
    }

    let isMounted = true;
    (async () => {
      try {
        const entries = await Promise.all(
          Array.from(symbols).map(async (symbol) => {
            const price = await getCryptoUsdSpotPrice(symbol);
            return [symbol, price] as const;
          })
        );

        if (!isMounted) return;

        setCryptoPrices((prev) => {
          const next = { ...prev };
          entries.forEach(([symbol, price]) => {
            next[symbol] = price;
          });
          return next;
        });
      } catch (fetchError) {
        console.error('Failed to fetch crypto prices for dashboard transactions', fetchError);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [data, ledgerCurrency]);

  const formatAmount = (value: number, currencyCode?: string | null) => {
    const normalized = normalizeCurrencyCode(currencyCode || ledgerCurrency || 'USD');
    if (isCryptoCurrency(normalized)) {
      const label = getCurrencyDisplayLabel(currencyCode || normalized);
      const formatted = Math.abs(value).toLocaleString('en-US', {
        minimumFractionDigits: 8,
        maximumFractionDigits: 8,
      });
      const suffix = label !== (currencyCode || normalized) ? ` ${currencyCode || normalized}` : '';
      const sign = value < 0 ? '-' : '';
      return `${sign}${label}${suffix ? suffix : ''} ${formatted}`;
    }

    if (!currencyCode || currencyCode === ledgerCurrency) {
      return defaultFormatter.format(value);
    }
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currencyCode,
      maximumFractionDigits: 2,
    }).format(value);
  };

  const getUsdEquivalent = (value: number, currencyCode?: string | null) => {
    const normalized = normalizeCurrencyCode(currencyCode);
    if (isCryptoCurrency(normalized) && cryptoPrices[normalized as SupportedCryptoSymbol] !== undefined) {
      return value * (cryptoPrices[normalized as SupportedCryptoSymbol] as number);
    }
    return null;
  };

  const totalAmount = useMemo(() => {
    if (!data.length) return 0;
    return data.reduce((sum, transaction) => {
      const amountValue = transaction.converted_amount ?? transaction.amount;
      return sum + amountValue;
    }, 0);
  }, [data]);

  const totalPages = Math.ceil(totalCount / itemsPerPage);

  const handlePrev = () => setPage((prev) => Math.max(0, prev - 1));
  const handleNext = () => setPage((prev) => prev + 1);
  const handlePageChange = (newPage: number) => setPage(newPage);
  const handleItemsPerPageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setItemsPerPage(Number(e.target.value));
    setPage(0);
  };

  return (
    <DashboardCard
      title="Transactions"
      subtitle={
        ledgerId
          ? `${rangeStart?.toLocaleDateString()} - ${rangeEnd?.toLocaleDateString()}`
          : 'Select a ledger to view transactions'
      }
      action={
        selectedCategory ? (
          <button
            className="flex items-center gap-2 rounded-full bg-ledger-accent/20 px-3 py-1 text-xs font-semibold text-ledger-accent"
            onClick={onClearCategory}
          >
            {selectedCategory.category}
            <span className="text-white">×</span>
          </button>
        ) : null
      }
    >
      {!ledgerId ? (
        <div className="flex h-32 items-center justify-center text-sm text-slate-500 dark:text-white/60">
          Choose a ledger to load transactions.
        </div>
      ) : error ? (
        <div className="flex h-32 items-center justify-center text-sm text-red-400">{error}</div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wide text-slate-500 dark:text-white/60">
                  <th className="pb-2">Date</th>
                  <th className="pb-2">Description</th>
                  <th className="pb-2">Category</th>
                  <th className="pb-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500 dark:text-white/60">
                      Loading...
                    </td>
                  </tr>
                ) : data.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500 dark:text-white/60">
                      No transactions for this selection.
                    </td>
                  </tr>
                ) : (
                  data.map((transaction) => {
                    const amountToDisplay = transaction.converted_amount ?? transaction.amount;
                    const currencyToUse = transaction.balance_currency || ledgerCurrency || transaction.currency_code || 'USD';
                    const usdEquivalent = getUsdEquivalent(amountToDisplay, currencyToUse);
                    return (
                      <tr key={transaction.id} className="border-t border-white/5 text-slate-800 dark:text-white">
                        <td className="py-3 text-sm text-slate-600 dark:text-white/70">
                          {format(new Date(transaction.transaction_date), 'MMM d, yyyy')}
                        </td>
                        <td className="py-3 font-medium">
                          {transaction.description || '—'}
                        </td>
                        <td className="py-3 text-sm text-slate-600 dark:text-white/70">
                          {transaction.category_name || 'Uncategorized'}
                        </td>
                        <td className="py-3 text-right font-semibold text-ledger-purple">
                          <div className="flex flex-col items-end">
                            <span>{formatAmount(amountToDisplay, currencyToUse)}</span>
                            {usdEquivalent !== null && (
                              <span className="text-xs font-medium text-slate-500 dark:text-white/70">
                                ≈ {formatUsd(usdEquivalent)} USD
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {data.length > 0 &&
            (() => {
              const totalCurrency = ledgerCurrency || data[0]?.balance_currency || data[0]?.currency_code || 'USD';
              const totalUsd = getUsdEquivalent(totalAmount, totalCurrency);
              return (
                <div className="flex items-center justify-end text-sm font-semibold text-ledger-purple">
                  <span className="text-slate-500 dark:text-white/70 mr-2">Total</span>
                  <div className="flex flex-col items-end">
                    <span>{formatAmount(totalAmount, totalCurrency)}</span>
                    {totalUsd !== null && (
                      <span className="text-xs font-medium text-slate-500 dark:text-white/70">
                        ≈ {formatUsd(totalUsd)} USD
                      </span>
                    )}
                  </div>
                </div>
              );
            })()}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs">
            {/* Left side: Items per page selector */}
            <div className="flex items-center gap-2 text-slate-500 dark:text-white/60">
              <label htmlFor="items-per-page" className="whitespace-nowrap">
                Items per page:
              </label>
              <select
                id="items-per-page"
                value={itemsPerPage}
                onChange={handleItemsPerPageChange}
                disabled={loading}
                className="rounded-lg border border-black/10 bg-white px-2 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:bg-slate-800 dark:text-white/70 dark:hover:bg-slate-700"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
              {selectedCategory && (
                <span className="ml-2 text-ledger-accent">
                  · {selectedCategory.category}
                </span>
              )}
            </div>

            {/* Right side: Page navigation */}
            <div className="flex items-center gap-2">
              <button
                className="rounded-2xl border border-black/10 px-3 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-white/70 dark:hover:bg-white/10"
                onClick={handlePrev}
                disabled={page === 0 || loading}
              >
                ◀ Previous
              </button>

              {/* Page selector */}
              <div className="flex items-center gap-2">
                <span className="text-slate-500 dark:text-white/60">Page</span>
                <select
                  value={page}
                  onChange={(e) => handlePageChange(Number(e.target.value))}
                  disabled={loading || totalPages === 0}
                  className="rounded-lg border border-black/10 bg-white px-2 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:bg-slate-800 dark:text-white/70 dark:hover:bg-slate-700"
                >
                  {Array.from({ length: totalPages || 1 }, (_, i) => (
                    <option key={i} value={i}>
                      {i + 1}
                    </option>
                  ))}
                </select>
                <span className="text-slate-500 dark:text-white/60">
                  of {totalPages || 1}
                </span>
              </div>

              <button
                className="rounded-2xl border border-black/10 px-3 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-white/70 dark:hover:bg-white/10"
                onClick={handleNext}
                disabled={!hasMore || loading}
              >
                Next ▶
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardCard>
  );
}
