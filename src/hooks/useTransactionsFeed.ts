import { useEffect, useState } from 'react';
import { fetchTransactionsWithConversion, fetchTransactionsCount } from '../utils/fetchTransactionsWithBalance';

interface UseTransactionsFeedParams {
  ledgerId: string | null;
  ledgerCurrency: string | null;
  rangeStart: Date | null;
  rangeEnd: Date | null;
  categoryId?: string | null;
  page: number;
  pageSize?: number;
}

export interface TransactionRow {
  id: string;
  transaction_date: string;
  description: string | null;
  amount: number;
  converted_amount: number | null;
  currency_code: string | null;
  balance_currency: string | null;
  category_name: string | null;
}

interface UseTransactionsFeedResult {
  data: TransactionRow[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  totalCount: number;
}

export function useTransactionsFeed({
  ledgerId,
  ledgerCurrency,
  rangeStart,
  rangeEnd,
  categoryId,
  page,
  pageSize = 10,
}: UseTransactionsFeedParams): UseTransactionsFeedResult {
  const [data, setData] = useState<TransactionRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    const fetchTransactions = async () => {
      const startDate = rangeStart;
      const endDate = rangeEnd;

      if (!ledgerId || !startDate || !endDate) {
        setData([]);
        setHasMore(false);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const offset = page * pageSize;
        const limit = pageSize + 1;
        const wantsUncategorized = categoryId === null;
        const resolvedCategoryId = typeof categoryId === 'string' ? categoryId : null;

        // Fetch transactions and count in parallel
        const [rows, count] = await Promise.all([
          fetchTransactionsWithConversion({
            ledgerId,
            ledgerCurrency,
            rangeStart: startDate,
            rangeEnd: endDate,
            categoryId: resolvedCategoryId ?? undefined,
            includeUncategorized: wantsUncategorized,
            offset,
            limit,
          }),
          fetchTransactionsCount({
            ledgerId,
            ledgerCurrency,
            rangeStart: startDate,
            rangeEnd: endDate,
            categoryId: resolvedCategoryId ?? undefined,
            includeUncategorized: wantsUncategorized,
          }),
        ]);

        const normalized: TransactionRow[] = rows.map((row: any) => ({
          id: row.id,
          transaction_date: row.transaction_date,
          description: row.description,
          amount: Number(row.amount || 0),
          converted_amount: row.converted_amount !== null ? Number(row.converted_amount) : null,
          currency_code: row.currency_code || null,
          balance_currency: ledgerCurrency || row.ledger_currency || row.currency_code || 'USD',
          category_name: row.category_name || null,
        }));

        setData(normalized.slice(0, pageSize));
        setHasMore(rows.length > pageSize);
        setTotalCount(count);
      } catch (err: any) {
        console.error('Failed to load transactions feed', err);
        setError('Unable to load transactions');
        setData([]);
        setHasMore(false);
        setTotalCount(0);
      } finally {
        setLoading(false);
      }
    };

    fetchTransactions();
  }, [ledgerCurrency, ledgerId, rangeEnd, rangeStart, categoryId, page, pageSize]);

  return { data, loading, error, hasMore, totalCount };
}
