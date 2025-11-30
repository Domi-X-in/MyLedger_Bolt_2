import { useEffect, useMemo, useState } from 'react';
import { fetchTransactionsWithConversion } from '../utils/fetchTransactionsWithBalance';
import { fetchCategoryMetadata } from '../utils/categoryMeta';

interface BudgetUsageParams {
  ledgerId: string | null;
  ledgerCurrency: string | null;
  rangeStart: Date | null;
  rangeEnd: Date | null;
}

export interface BudgetUsagePoint {
  date: string;
  label: string;
  fixed: number;
  nonFixed: number;
}

interface BudgetUsageResult {
  data: BudgetUsagePoint[];
  totals: { fixed: number; nonFixed: number };
  loading: boolean;
  error: string | null;
}

export function useBudgetUsageData({
  ledgerId,
  ledgerCurrency,
  rangeStart,
  rangeEnd,
}: BudgetUsageParams): BudgetUsageResult {
  const [data, setData] = useState<BudgetUsagePoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ledgerId || !rangeStart || !rangeEnd) {
      setData([]);
      setLoading(false);
      return;
    }

    let ignore = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const rows = await fetchTransactionsWithConversion({
          ledgerId,
          ledgerCurrency,
          rangeStart,
          rangeEnd,
          filterType: 'expense',
          fetchAll: true,
          limit: 200,
        });

        if (!rows.length) {
          if (!ignore) setData([]);
          return;
        }

        const categoryIds = Array.from(
          new Set(
            rows
              .map((row) => row.category_id)
              .filter((id): id is string => Boolean(id))
          )
        );
        const categoryMeta = await fetchCategoryMetadata(categoryIds);

        const grouped = rows.reduce<Record<string, { fixed: number; nonFixed: number }>>((acc, row) => {
          const dateKey = row.transaction_date?.split('T')[0] || row.transaction_date;
          const meta = row.category_id ? categoryMeta[row.category_id] : null;
          const costType = (meta?.cost_type as 'fixed' | 'non_fixed') || 'non_fixed';
          const value = Math.abs(Number((row.converted_amount ?? row.amount) || 0));

          if (!acc[dateKey]) {
            acc[dateKey] = { fixed: 0, nonFixed: 0 };
          }

          if (costType === 'fixed') {
            acc[dateKey].fixed += value;
          } else {
            acc[dateKey].nonFixed += value;
          }

          return acc;
        }, {});

        const points: BudgetUsagePoint[] = Object.entries(grouped)
          .sort(([a], [b]) => new Date(a).getTime() - new Date(b).getTime())
          .map(([date, values]) => ({
            date,
            label: new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
            fixed: values.fixed,
            nonFixed: values.nonFixed,
          }));

        if (!ignore) {
          setData(points);
        }
      } catch (err: any) {
        console.error('Failed to load budget usage data', err);
        if (!ignore) {
          setError('Unable to load budget usage');
          setData([]);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    })();

    return () => {
      ignore = true;
    };
  }, [ledgerCurrency, ledgerId, rangeEnd, rangeStart]);

  const totals = useMemo(
    () =>
      data.reduce(
        (acc, item) => {
          acc.fixed += item.fixed;
          acc.nonFixed += item.nonFixed;
          return acc;
        },
        { fixed: 0, nonFixed: 0 }
      ),
    [data]
  );

  return { data, totals, loading, error };
}
