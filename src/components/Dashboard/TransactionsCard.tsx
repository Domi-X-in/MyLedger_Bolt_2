import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import DashboardCard from './DashboardCard';
import { useDashboardFilters } from '../../context/DashboardFiltersContext';
import { useTransactionsFeed } from '../../hooks/useTransactionsFeed';
import type { CostRankingPoint } from '../../hooks/useCostRankingData';

interface TransactionsCardProps {
  selectedCategory: CostRankingPoint | null;
  onClearCategory: () => void;
}

export default function TransactionsCard({ selectedCategory, onClearCategory }: TransactionsCardProps) {
  const { ledgerId, ledgerCurrency, rangeStart, rangeEnd } = useDashboardFilters();
  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [ledgerId, rangeStart?.toISOString(), rangeEnd?.toISOString(), selectedCategory]);

  const { data, loading, error, hasMore } = useTransactionsFeed({
    ledgerId,
    ledgerCurrency: ledgerCurrency || null,
    rangeStart,
    rangeEnd,
    categoryId: selectedCategory ? selectedCategory.categoryId ?? null : undefined,
    page,
    pageSize: 10,
  });

  const defaultFormatter = useMemo(() => new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: ledgerCurrency || 'USD',
    maximumFractionDigits: 2,
  }), [ledgerCurrency]);

  const formatAmount = (value: number, currencyCode?: string | null) => {
    if (!currencyCode || currencyCode === ledgerCurrency) {
      return defaultFormatter.format(value);
    }
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currencyCode,
      maximumFractionDigits: 2,
    }).format(value);
  };

  const totalAmount = useMemo(() => {
    if (!data.length) return 0;
    return data.reduce((sum, transaction) => {
      const amountValue = transaction.converted_amount ?? transaction.amount;
      return sum + amountValue;
    }, 0);
  }, [data]);

  const handlePrev = () => setPage((prev) => Math.max(0, prev - 1));
  const handleNext = () => setPage((prev) => prev + 1);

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
                          {formatAmount(amountToDisplay, currencyToUse)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {data.length > 0 && (
            <div className="flex items-center justify-end text-sm font-semibold text-ledger-purple">
              <span className="text-slate-500 dark:text-white/70 mr-2">Total</span>
              <span>{formatAmount(totalAmount, ledgerCurrency || data[0]?.balance_currency || data[0]?.currency_code || 'USD')}</span>
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-white/60">
            <span>
              Page {page + 1}
              {selectedCategory ? ` · ${selectedCategory.category}` : ''}
            </span>
            <div className="flex gap-2">
              <button
                className="rounded-2xl border border-black/10 px-3 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-white/70 dark:hover:bg-white/10"
                onClick={handlePrev}
                disabled={page === 0 || loading}
              >
                Previous
              </button>
              <button
                className="rounded-2xl border border-black/10 px-3 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-white/70 dark:hover:bg-white/10"
                onClick={handleNext}
                disabled={!hasMore || loading}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardCard>
  );
}
