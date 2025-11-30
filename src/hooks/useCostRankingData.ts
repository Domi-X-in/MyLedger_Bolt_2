import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { fetchTransactionsWithConversion } from '../utils/fetchTransactionsWithBalance';

export interface CostRankingPoint {
  categoryId: string | null;
  category: string;
  amount: number;
}

interface UseCostRankingDataParams {
  ledgerId: string | null;
  ledgerCurrency: string | null;
  rangeStart: Date | null;
  rangeEnd: Date | null;
}

interface UseCostRankingDataResult {
  data: CostRankingPoint[];
  loading: boolean;
  error: string | null;
}

export function useCostRankingData({
  ledgerId,
  ledgerCurrency,
  rangeStart,
  rangeEnd,
}: UseCostRankingDataParams): UseCostRankingDataResult {
  const [data, setData] = useState<CostRankingPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      if (!ledgerId || !rangeStart || !rangeEnd) {
        setData([]);
        setLoading(false);
        return;
      }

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

        if (!rows || rows.length === 0) {
          setData([]);
          return;
        }

        const categoryIds = Array.from(new Set(rows.map((tx) => tx.category_id).filter(Boolean)));

        let categoryNameMap: Record<string, string> = {};
        if (categoryIds.length) {
          const { data: categories, error: categoriesError } = await supabase
            .from('transaction_categories')
            .select('id, name')
            .in('id', categoryIds);

          if (categoriesError) throw categoriesError;

          const rows = (categories || []) as any[];

          categoryNameMap = rows.reduce<Record<string, string>>((acc, category) => {
            if (category?.id && category?.name) {
              acc[category.id] = category.name;
            }
            return acc;
          }, {});
        }

        const aggregated = rows.reduce<Record<string, { categoryId: string | null; category: string; amount: number }>>(
          (acc, tx) => {
            const key = tx.category_id || 'uncategorized';
            if (!acc[key]) {
              const name = tx.category_id
                ? categoryNameMap[tx.category_id] || tx.category_name || 'Uncategorized'
                : 'Uncategorized';
              acc[key] = {
                categoryId: tx.category_id,
                category: name,
                amount: 0,
              };
            }
            const value = tx.converted_amount !== null ? tx.converted_amount : tx.amount;
            acc[key].amount += Math.abs(Number(value || 0));
            return acc;
          },
          {}
        );

        const sorted = Object.values(aggregated)
          .sort((a, b) => b.amount - a.amount);

        setData(sorted);
      } catch (err: any) {
        console.error('Failed to load cost ranking data', err);
        setError('Unable to load spend data');
        setData([]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [ledgerCurrency, ledgerId, rangeEnd, rangeStart]);

  return { data, loading, error };
}
