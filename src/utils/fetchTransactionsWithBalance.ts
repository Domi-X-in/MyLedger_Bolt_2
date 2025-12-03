import { supabase } from '../lib/supabase';

export type TransactionFilterType = 'all' | 'income' | 'expense';

export interface TransactionWithConversion {
  id: string;
  transaction_date: string;
  description?: string | null;
  amount: number;
  converted_amount: number | null;
  currency_code: string | null;
  ledger_currency: string | null;
  category_id: string | null;
  category_name: string | null;
  ledger_id?: string | null;
}

export interface FetchTransactionsOptions {
  ledgerId: string;
  ledgerCurrency?: string | null;
  rangeStart: Date;
  rangeEnd: Date;
  categoryId?: string | null;
  includeUncategorized?: boolean;
  filterType?: TransactionFilterType;
  offset?: number;
  limit?: number;
  fetchAll?: boolean;
}

const RPC_FUNCTION = 'get_transactions_with_balance';

const isMissingRpcError = (error: any) => {
  if (!error) return false;
  return (
    error.code === 'PGRST202' ||
    error.status === 404 ||
    (typeof error.message === 'string' && error.message.includes(RPC_FUNCTION))
  );
};

const normalizeRow = (
  row: any,
  targetCurrency: string | null | undefined
): TransactionWithConversion => ({
  id: row.id,
  ledger_id: row.ledger_id ?? null,
  transaction_date: row.transaction_date,
  description: row.description ?? null,
  amount: Number(row.amount || 0),
  converted_amount:
    row.converted_amount !== null && row.converted_amount !== undefined ? Number(row.converted_amount) : null,
  currency_code: row.currency_code || null,
  ledger_currency: targetCurrency || row.ledger_currency || row.currency_code || null,
  category_id: row.category_id || null,
  category_name: row.category_name || row.transaction_categories?.name || null,
});

const applyFilterType = (query: any, filterType: TransactionFilterType) => {
  if (filterType === 'income') {
    return query.gt('amount', 0);
  }
  if (filterType === 'expense') {
    return query.lt('amount', 0);
  }
  return query;
};

interface NormalizedOptions {
  ledgerId: string;
  ledgerCurrency: string | null | undefined;
  rangeStart: Date;
  rangeEnd: Date;
  categoryId: string | null;
  includeUncategorized: boolean;
  filterType: TransactionFilterType;
  offset: number;
  limit: number;
}

const fetchFallbackPage = async ({
  ledgerId,
  ledgerCurrency,
  rangeStart,
  rangeEnd,
  categoryId,
  includeUncategorized,
  filterType,
  offset,
  limit,
}: NormalizedOptions) => {
  let query = supabase
    .from('transactions')
    .select(
      `
        id,
        ledger_id,
        transaction_date,
        description,
        amount,
        currency_code,
        category_id,
        transaction_categories(name, cost_type)
      `
    )
    .eq('ledger_id', ledgerId)
    .gte('transaction_date', rangeStart.toISOString())
    .lte('transaction_date', rangeEnd.toISOString())
    .order('transaction_date', { ascending: false })
    .range(offset, offset + limit - 1);

  query = applyFilterType(query, filterType);

  if (categoryId) {
    query = query.eq('category_id', categoryId);
  } else if (includeUncategorized) {
    query = query.is('category_id', null);
  }

  const { data, error } = await query;
  if (error) throw error;
  const rows = (data || []) as any[];
  return rows.map((row) => normalizeRow(row, ledgerCurrency || row.currency_code || null));
};

const fetchRpcPage = async ({
  ledgerId,
  ledgerCurrency,
  rangeStart,
  rangeEnd,
  categoryId,
  includeUncategorized,
  filterType,
  offset,
  limit,
}: NormalizedOptions) => {
  const { data, error } = await supabase.rpc(
    RPC_FUNCTION,
    {
      p_ledger_id: ledgerId,
      p_filter_type: filterType,
      p_offset: offset,
      p_limit: limit,
      p_target_currency: ledgerCurrency || 'USD',
      p_start_date: rangeStart.toISOString(),
      p_end_date: rangeEnd.toISOString(),
      p_category_id: categoryId ?? null,
      p_category_is_null: includeUncategorized,
    } as any
  );

  if (error) {
    if (isMissingRpcError(error)) {
      return fetchFallbackPage({
        ledgerId,
        ledgerCurrency,
        rangeStart,
        rangeEnd,
        categoryId,
        includeUncategorized,
        filterType,
        offset,
        limit,
      });
    }
    throw error;
  }

  const rows = (data || []) as any[];
  return rows.map((row) => normalizeRow(row, ledgerCurrency || 'USD'));
};

export async function fetchTransactionsWithConversion(options: FetchTransactionsOptions) {
  const {
    ledgerId,
    ledgerCurrency = 'USD',
    rangeStart,
    rangeEnd,
    categoryId = null,
    includeUncategorized = false,
    filterType = 'all',
    offset = 0,
    limit = 50,
    fetchAll = false,
  } = options;

  const finalRows: TransactionWithConversion[] = [];
  let currentOffset = offset;

  do {
    const rows = await fetchRpcPage({
      ledgerId,
      ledgerCurrency,
      rangeStart,
      rangeEnd,
      categoryId,
      includeUncategorized,
      filterType,
      offset: currentOffset,
      limit,
    });

    finalRows.push(...rows);

    if (!fetchAll || rows.length < limit) {
      break;
    }

    currentOffset += limit;
  } while (true);

  return finalRows;
}

export async function fetchTransactionsCount(options: Omit<FetchTransactionsOptions, 'offset' | 'limit' | 'fetchAll'>) {
  const {
    ledgerId,
    rangeStart,
    rangeEnd,
    categoryId = null,
    includeUncategorized = false,
    filterType = 'all',
  } = options;

  let query = supabase
    .from('transactions')
    .select('id', { count: 'exact', head: true })
    .eq('ledger_id', ledgerId)
    .gte('transaction_date', rangeStart.toISOString())
    .lte('transaction_date', rangeEnd.toISOString());

  query = applyFilterType(query, filterType);

  if (categoryId) {
    query = query.eq('category_id', categoryId);
  } else if (includeUncategorized) {
    query = query.is('category_id', null);
  }

  const { count, error } = await query;
  if (error) throw error;
  return count || 0;
}

