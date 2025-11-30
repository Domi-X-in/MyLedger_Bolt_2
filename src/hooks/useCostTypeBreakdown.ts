import { useEffect, useMemo, useState } from 'react';
import { fetchTransactionsWithConversion } from '../utils/fetchTransactionsWithBalance';
import { fetchCategoryMetadata } from '../utils/categoryMeta';

interface UseCostTypeBreakdownParams {
  ledgerId: string | null;
  ledgerCurrency: string | null;
  rangeStart: Date | null;
  rangeEnd: Date | null;
}

export interface CostTypeCategory {
  categoryId: string | null;
  categoryName: string;
  costType: 'fixed' | 'non_fixed';
  amount: number;
}

export interface CostTypeBreakdown {
  fixed: CostTypeCategory[];
  nonFixed: CostTypeCategory[];
  totals: {
    fixed: number;
    nonFixed: number;
  };
}

const breakdownCache = new Map<string, CostTypeBreakdown>();

export function useCostTypeBreakdown({
  ledgerId,
  ledgerCurrency,
  rangeStart,
  rangeEnd,
}: UseCostTypeBreakdownParams) {
  const cacheKey = useMemo(() => {
    if (!ledgerId || !rangeStart || !rangeEnd) return null;
    return `${ledgerId}-${ledgerCurrency || 'USD'}-${rangeStart.toISOString()}-${rangeEnd.toISOString()}`;
  }, [ledgerCurrency, ledgerId, rangeEnd, rangeStart]);

  const [data, setData] = useState<CostTypeBreakdown | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cacheKey || !ledgerId || !rangeStart || !rangeEnd) {
      setData(null);
      setLoading(false);
      return;
    }

    let ignore = false;
    const cached = breakdownCache.get(cacheKey);
    if (cached) {
      setData(cached);
    }
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const rows = await fetchTransactionsWithConversion({
          ledgerId: ledgerId!,
          ledgerCurrency,
          rangeStart: rangeStart,
          rangeEnd: rangeEnd,
          filterType: 'expense',
          fetchAll: true,
          limit: 200,
        });

        if (!rows.length) {
          if (!ignore) {
            const emptyPayload = { fixed: [], nonFixed: [], totals: { fixed: 0, nonFixed: 0 } };
            breakdownCache.set(cacheKey, emptyPayload);
            setData(emptyPayload);
          }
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

        const aggregate: Record<string, CostTypeCategory> = {};

        rows.forEach((row: any) => {
          const categoryId = row.category_id || null;
          const key = categoryId || 'uncategorized';
          const meta = categoryId ? categoryMeta[categoryId] : null;
          const costType = (meta?.cost_type as 'fixed' | 'non_fixed') || 'non_fixed';
          if (!aggregate[key]) {
            aggregate[key] = {
              categoryId,
              categoryName: meta?.name || row.category_name || 'Uncategorized',
              costType,
              amount: 0,
            };
          }
          const value = row.converted_amount !== null ? row.converted_amount : row.amount;
          aggregate[key].amount += Math.abs(Number(value || 0));
        });

        const fixedCategories = Object.values(aggregate)
          .filter((item) => item.costType === 'fixed')
          .sort((a, b) => b.amount - a.amount);
        const nonFixedCategories = Object.values(aggregate)
          .filter((item) => item.costType === 'non_fixed')
          .sort((a, b) => b.amount - a.amount);

        const totals = {
          fixed: fixedCategories.reduce((sum, item) => sum + item.amount, 0),
          nonFixed: nonFixedCategories.reduce((sum, item) => sum + item.amount, 0),
        };

        if (!ignore) {
          const payload = { fixed: fixedCategories, nonFixed: nonFixedCategories, totals };
          breakdownCache.set(cacheKey, payload);
          setData(payload);
        }
      } catch (err: any) {
        console.error('Failed to fetch cost breakdown', err);
        if (!ignore) {
          setError('Unable to load cost breakdown');
          setData(null);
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
  }, [cacheKey, ledgerCurrency, ledgerId, rangeEnd, rangeStart]);

  return { data, loading, error };
}
