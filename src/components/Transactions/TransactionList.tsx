import { useEffect, useState, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { ArrowUpCircle, ArrowDownCircle, Filter, Plus, Trash2, CreditCard as EditIcon, MoreVertical, Clock, ChevronLeft, ChevronRight, Wallet, Tag, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import TransactionForm from './TransactionForm';
import ImportExportButtons from './ImportExportButtons';
import TransactionCard from './TransactionCard';
import ActionMenu from './ActionMenu';
import FilterModal from './FilterModal';
import MonthlyBalanceChart from './MonthlyBalanceChart';
import AuditHistoryModal from './AuditHistoryModal';
import { getCryptoUsdSpotPrice, SupportedCryptoSymbol } from '../../utils/currencyConverter';
import { formatUsd, getCurrencyDisplayLabel, isCryptoCurrency, normalizeCurrencyCode } from '../../utils/currencyDisplay';

type Transaction = Database['public']['Tables']['transactions']['Row'] & {
  category: Database['public']['Tables']['transaction_categories']['Row'] | null;
  transaction_type: Database['public']['Tables']['transaction_types']['Row'] | null;
  ledger: { name: string; id: string; currency_code: string; is_crypto?: boolean } | null;
  runningBalance?: number;
  balanceCurrency?: string;
  convertedAmount?: number;
};

type Ledger = Database['public']['Tables']['ledgers']['Row'];
type Category = Database['public']['Tables']['transaction_categories']['Row'];

const toISODateBoundary = (value: string, endOfDay = false) => {
  if (!value) return null;
  const parts = value.split('-').map((part) => Number(part));
  if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) {
    return null;
  }
  const [year, month, day] = parts;
  const date = new Date(year, month - 1, day, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0);
  return date.toISOString();
};

interface TransactionListProps {
  onNew?: () => void;
  initialLedgerId?: string | null;
  initialShowNew?: boolean;
}

export default function TransactionList({ onNew, initialLedgerId, initialShowNew = false }: TransactionListProps) {
  const [searchParams, setSearchParams] = useSearchParams();

  // Initialize state from URL params or defaults
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [ledgers, setLedgers] = useState<Ledger[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [ledgerCurrency, setLedgerCurrency] = useState<string>('USD');
  const [loading, setLoading] = useState(true);
  const [cryptoPrices, setCryptoPrices] = useState<Partial<Record<SupportedCryptoSymbol, number>>>({});

  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>(
    (searchParams.get('type') as 'all' | 'income' | 'expense') || 'all'
  );
  const [selectedLedger, setSelectedLedger] = useState<string>(
    searchParams.get('ledger') || initialLedgerId || 'all'
  );
  const [selectedCategory, setSelectedCategory] = useState<string>(
    searchParams.get('category') || 'all'
  );
  const [startDate, setStartDate] = useState<string>(
    searchParams.get('startDate') || ''
  );
  const [endDate, setEndDate] = useState<string>(
    searchParams.get('endDate') || ''
  );
  // Pending state for date inputs - only applied when user clicks Apply
  const [pendingStartDate, setPendingStartDate] = useState<string>(
    searchParams.get('startDate') || ''
  );
  const [pendingEndDate, setPendingEndDate] = useState<string>(
    searchParams.get('endDate') || ''
  );

  const hasAppliedInitialLedger = useRef(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [showNewForm, setShowNewForm] = useState(initialShowNew);
  const [isActionMenuOpen, setIsActionMenuOpen] = useState(false);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [auditHistoryTransaction, setAuditHistoryTransaction] = useState<Transaction | null>(null);


  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const itemsPerPage = 50;

  useEffect(() => {
    fetchLedgers();
    fetchCategories();
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Update URL params when filters change
  useEffect(() => {
    const params = new URLSearchParams(searchParams);

    if (filter !== 'all') params.set('type', filter);
    else params.delete('type');

    if (selectedLedger !== 'all') params.set('ledger', selectedLedger);
    else params.delete('ledger');

    if (selectedCategory !== 'all') params.set('category', selectedCategory);
    else params.delete('category');

    if (startDate) params.set('startDate', startDate);
    else params.delete('startDate');

    if (endDate) params.set('endDate', endDate);
    else params.delete('endDate');

    setSearchParams(params, { replace: true });
  }, [filter, selectedLedger, selectedCategory, startDate, endDate]);

  useEffect(() => {
    if (initialLedgerId && ledgers.length > 0 && !hasAppliedInitialLedger.current && !searchParams.get('ledger')) {
      setSelectedLedger(initialLedgerId);
      hasAppliedInitialLedger.current = true;
    }
  }, [initialLedgerId, ledgers, searchParams]);

  useEffect(() => {
    if (!initialLedgerId && isMobile && selectedLedger === 'all' && ledgers.length > 0 && !searchParams.toString()) {
      setIsFilterModalOpen(true);
    }
  }, [initialLedgerId, isMobile, ledgers, selectedLedger, searchParams]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filter, selectedLedger, selectedCategory, startDate, endDate]);

  useEffect(() => {
    fetchTransactions();
    fetchTotals();
  }, [filter, selectedLedger, selectedCategory, startDate, endDate, currentPage]);

  useEffect(() => {
    const symbols = new Set<SupportedCryptoSymbol>();

    transactions.forEach((transaction) => {
      const transactionCurrency = normalizeCurrencyCode(transaction.currency_code);
      if (isCryptoCurrency(transactionCurrency)) {
        symbols.add(transactionCurrency);
      }

      const balanceCurrency = normalizeCurrencyCode(transaction.balanceCurrency || ledgerCurrency);
      if (isCryptoCurrency(balanceCurrency)) {
        symbols.add(balanceCurrency);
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
      } catch (error) {
        console.error('Failed to fetch crypto prices:', error);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [transactions, ledgerCurrency]);

  const fetchLedgers = async () => {
    try {
      const { data, error } = await supabase
        .from('ledgers')
        .select('*')
        .eq('is_archived', false)
        .order('name');

      if (error) throw error;
      if (data) setLedgers(data);
    } catch (error: any) {
      console.error('Failed to load ledgers:', error);
    }
  };

  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('transaction_categories')
        .select('*')
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      if (data) setCategories(data);
    } catch (error: any) {
      console.error('Failed to load categories:', error);
    }
  };

  const fetchTotals = async () => {
    try {
      let countQuery = supabase
        .from('transactions')
        .select('*', { count: 'exact', head: true });

      const startDateIso = toISODateBoundary(startDate);
      const endDateIso = toISODateBoundary(endDate, true);

      if (filter === 'income') {
        countQuery = countQuery.gt('amount', 0);
      } else if (filter === 'expense') {
        countQuery = countQuery.lt('amount', 0);
      }

      if (selectedLedger !== 'all') {
        countQuery = countQuery.eq('ledger_id', selectedLedger);
      }

      if (selectedCategory !== 'all') {
        if (selectedCategory === 'uncategorized') {
          countQuery = countQuery.is('category_id', null);
        } else {
          countQuery = countQuery.eq('category_id', selectedCategory);
        }
      }

      if (startDateIso) {
        countQuery = countQuery.gte('transaction_date', startDateIso);
      }

      if (endDateIso) {
        countQuery = countQuery.lte('transaction_date', endDateIso);
      }

      const countResult = await countQuery;

      if (countResult.error) throw countResult.error;

      setTotalCount(countResult.count || 0);
    } catch (error: any) {
      console.error('Failed to fetch totals:', error);
    }
  };

  const fetchTransactions = async () => {
    try {
      setLoading(true);

      const offset = (currentPage - 1) * itemsPerPage;

      // Get ledger currency if a specific ledger is selected
      let targetCurrency = 'USD';
      if (selectedLedger !== 'all') {
        const { data: ledgerData } = await supabase
          .from('ledgers')
          .select('currency_code')
          .eq('id', selectedLedger)
          .maybeSingle();

        if (ledgerData) {
          targetCurrency = ledgerData.currency_code;
          setLedgerCurrency(targetCurrency);
        }
      }

      // Use database function to get transactions with running balance
      const wantsUncategorized = selectedCategory === 'uncategorized';
      const resolvedCategoryId = selectedCategory !== 'all' && !wantsUncategorized ? selectedCategory : null;
      const startDateIso = toISODateBoundary(startDate);
      const endDateIso = toISODateBoundary(endDate, true);

      const { data, error } = await supabase.rpc('get_transactions_with_balance', {
        p_ledger_id: selectedLedger !== 'all' ? selectedLedger : null,
        p_filter_type: filter,
        p_offset: offset,
        p_limit: itemsPerPage,
        p_target_currency: targetCurrency,
        p_category_id: resolvedCategoryId,
        p_category_is_null: wantsUncategorized,
        p_start_date: startDateIso,
        p_end_date: endDateIso
      });

      if (error) throw error;

      // Map database function results to expected format
      const transactionsWithBalance = (data || []).map((transaction: any) => ({
        id: transaction.id,
        ledger_id: transaction.ledger_id,
        type_id: transaction.type_id,
        category_id: transaction.category_id,
        amount: transaction.amount,
        amount_usd: transaction.amount_usd,
        currency_code: transaction.currency_code,
        description: transaction.description,
        transaction_date: transaction.transaction_date,
        created_at: transaction.created_at,
        updated_at: transaction.updated_at,
        created_by: transaction.created_by,
        category: transaction.category_name ? {
          name: transaction.category_name,
          icon: transaction.category_icon
        } : null,
        transaction_type: transaction.type_name ? {
          name: transaction.type_name
        } : null,
        ledger: transaction.ledger_name ? {
          name: transaction.ledger_name,
          id: transaction.ledger_id,
          currency_code: transaction.ledger_currency,
          is_crypto: transaction.ledger_is_crypto
        } : null,
        runningBalance: transaction.running_balance,
        balanceCurrency: targetCurrency,
        convertedAmount: transaction.converted_amount
      }));

      setTransactions(transactionsWithBalance);
    } catch (error: any) {
      toast.error('Failed to load transactions');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (transactionId: string) => {
    if (!confirm('Are you sure you want to delete this transaction?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('transactions')
        .delete()
        .eq('id', transactionId);

      if (error) throw error;

      toast.success('Transaction deleted successfully');
      fetchTransactions();
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete transaction');
      console.error(error);
    }
  };

  if (loading) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/80 px-6 py-12 text-center text-slate-500 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/80 dark:text-white/70">
        <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-2 border-ledger-purple border-t-transparent" />
        Syncing transactions...
      </div>
    );
  }

  const handleNewClick = () => {
    if (onNew) {
      onNew();
    } else {
      setShowNewForm(true);
    }
  };

  return (
    <>
      {showNewForm && (
        <TransactionForm
          defaultLedgerId={selectedLedger !== 'all' ? selectedLedger : undefined}
          onClose={() => setShowNewForm(false)}
          onSuccess={() => {
            setShowNewForm(false);
            fetchTransactions();
          }}
        />
      )}

      {editingTransaction && (
        <TransactionForm
          transaction={editingTransaction}
          onClose={() => setEditingTransaction(null)}
          onSuccess={() => {
            setEditingTransaction(null);
            fetchTransactions();
          }}
        />
      )}

      {auditHistoryTransaction && (
        <AuditHistoryModal
          transactionId={auditHistoryTransaction.id}
          transactionDescription={auditHistoryTransaction.description}
          onClose={() => setAuditHistoryTransaction(null)}
        />
      )}

      <FilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        ledgers={ledgers}
        selectedLedger={selectedLedger}
        onLedgerChange={setSelectedLedger}
        filter={filter}
        onFilterChange={setFilter}
        categories={categories}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
        isMobile={isMobile}
      />

      <div className="space-y-5">
        <div className="rounded-3xl border border-white/10 bg-white/90 px-5 py-4 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/70">
          <div className="flex flex-col gap-4">

            {/* Desktop Header Controls (Hidden on Mobile) */}
            <div className="hidden md:flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { key: 'all', label: 'All' },
                    { key: 'income', label: 'Income' },
                    { key: 'expense', label: 'Expenses' },
                  ].map((item) => (
                    <button
                      key={item.key}
                      onClick={() => setFilter(item.key as typeof filter)}
                      className={`rounded-2xl px-4 py-2 text-sm font-semibold transition ${filter === item.key
                        ? 'bg-gradient-to-r from-ledger-accent to-ledger-purple text-white shadow-glow'
                        : 'border border-white/30 text-slate-600 hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:text-white/70'
                        }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleNewClick}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-ledger-accent to-ledger-purple px-4 py-2 text-sm font-semibold text-white shadow-glow transition hover:opacity-90 md:text-base"
                >
                  <Plus className="h-4 w-4" />
                  <span className="hidden md:inline">New Transaction</span>
                </button>

                <div className="hidden md:flex">
                  <ImportExportButtons
                    onImportSuccess={() => {
                      fetchTransactions();
                      fetchTotals();
                    }}
                    selectedLedgerId={selectedLedger !== 'all' ? selectedLedger : undefined}
                  />
                </div>
              </div>
            </div>

            {/* Mobile Single Row Controls */}
            <div className="flex md:hidden items-center justify-between gap-3 px-1">
              {/* New Transaction Button */}
              <button
                onClick={handleNewClick}
                className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-slate-600 transition active:scale-95 hover:bg-white/10 dark:text-white/70"
              >
                <Plus className="h-5 w-5" />
              </button>

              {/* Filter Icons Group */}
              <div className="flex flex-1 items-center justify-center gap-3">
                <button
                  onClick={() => setIsFilterModalOpen(true)}
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition active:scale-95 ${selectedLedger !== 'all'
                    ? 'border-ledger-purple bg-white/5 text-white shadow-glow'
                    : 'border-white/10 bg-white/5 text-slate-600 dark:text-white/70 hover:bg-white/10'
                    }`}
                >
                  <Wallet className="h-5 w-5" />
                </button>
                <button
                  onClick={() => setIsFilterModalOpen(true)}
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition active:scale-95 ${selectedCategory !== 'all'
                    ? 'border-ledger-purple bg-white/5 text-white shadow-glow'
                    : 'border-white/10 bg-white/5 text-slate-600 dark:text-white/70 hover:bg-white/10'
                    }`}
                >
                  <Tag className="h-5 w-5" />
                </button>
                <button
                  onClick={() => setIsFilterModalOpen(true)}
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl border transition active:scale-95 ${startDate || endDate
                    ? 'border-ledger-purple bg-white/5 text-white shadow-glow'
                    : 'border-white/10 bg-white/5 text-slate-600 dark:text-white/70 hover:bg-white/10'
                    }`}
                >
                  <Calendar className="h-5 w-5" />
                </button>
              </div>

              {/* Action Menu Button */}
              <button
                onClick={() => setIsActionMenuOpen(true)}
                className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-slate-600 transition active:scale-95 hover:bg-white/10 dark:text-white/70"
              >
                <MoreVertical className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        <div className="hidden md:block rounded-3xl border border-white/10 bg-white/90 px-5 py-4 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/70">

          {/* Desktop Filter Inputs */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <span className="text-sm font-semibold uppercase tracking-[0.15em] text-slate-600 dark:text-white/70 md:text-xs md:tracking-[0.3em]">Ledger scope</span>
              <select
                id="ledger-filter"
                value={selectedLedger}
                onChange={(e) => setSelectedLedger(e.target.value)}
                className="rounded-2xl border border-white/30 bg-white/70 px-4 py-2 text-base text-slate-700 shadow-inner shadow-black/5 focus:border-ledger-purple focus:outline-none focus:ring-2 focus:ring-ledger-purple/30 dark:border-white/10 dark:bg-white/10 dark:text-white md:text-sm"
              >
                <option value="all">All Ledgers</option>
                {ledgers.map((ledger) => (
                  <option key={ledger.id} value={ledger.id}>
                    {ledger.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <span className="text-sm font-semibold uppercase tracking-[0.15em] text-slate-600 dark:text-white/70 md:text-xs md:tracking-[0.3em]">Category</span>
              <select
                id="category-filter"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="min-w-[180px] rounded-2xl border border-white/30 bg-white/70 px-4 py-2 text-base text-slate-700 shadow-inner shadow-black/5 focus:border-ledger-purple focus:outline-none focus:ring-2 focus:ring-ledger-purple/30 dark:border-white/10 dark:bg-white/10 dark:text-white md:text-sm"
              >
                <option value="all">All Categories</option>
                <option value="uncategorized">Uncategorized</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <span className="text-sm font-semibold uppercase tracking-[0.15em] text-slate-600 dark:text-white/70 md:text-xs md:tracking-[0.3em]">Date range</span>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="date"
                  value={pendingStartDate}
                  max={pendingEndDate || undefined}
                  onChange={(e) => {
                    setPendingStartDate(e.target.value);
                  }}
                  className="rounded-2xl border border-white/30 bg-white/70 px-4 py-2 text-base text-slate-700 shadow-inner shadow-black/5 focus:border-ledger-purple focus:outline-none focus:ring-2 focus:ring-ledger-purple/30 dark:border-white/10 dark:bg-white/10 dark:text-white md:text-sm"
                />
                <span className="text-center text-sm font-semibold uppercase tracking-[0.2em] text-slate-500 sm:px-2 md:text-xs md:tracking-[0.3em]">to</span>
                <input
                  type="date"
                  value={pendingEndDate}
                  min={pendingStartDate || undefined}
                  onChange={(e) => {
                    setPendingEndDate(e.target.value);
                  }}
                  className="rounded-2xl border border-white/30 bg-white/70 px-4 py-2 text-base text-slate-700 shadow-inner shadow-black/5 focus:border-ledger-purple focus:outline-none focus:ring-2 focus:ring-ledger-purple/30 dark:border-white/10 dark:bg-white/10 dark:text-white md:text-sm"
                />
                {(pendingStartDate || pendingEndDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStartDate(pendingStartDate);
                      setEndDate(pendingEndDate);
                    }}
                    className="rounded-2xl bg-gradient-to-r from-ledger-accent to-ledger-purple px-4 py-2 text-sm font-semibold text-white shadow-glow transition hover:opacity-90"
                  >
                    Apply
                  </button>
                )}
                {(startDate || endDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStartDate('');
                      setEndDate('');
                      setPendingStartDate('');
                      setPendingEndDate('');
                    }}
                    className="rounded-2xl border border-white/30 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:text-white/70"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>

        {selectedLedger !== 'all' && (
          <div className="rounded-3xl border border-white/10 bg-white/95 px-4 py-3 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/80">
            <MonthlyBalanceChart ledgerId={selectedLedger} />
          </div>
        )}
      </div >

      <ActionMenu
        isOpen={isActionMenuOpen}
        onClose={() => setIsActionMenuOpen(false)}
        onDownloadTemplate={() => {
          const link = document.createElement('a');
          link.href = 'data:text/csv;charset=utf-8,Date,Description,Amount,Category,Ledger,Notes\n2024-01-01,Sample Transaction,100.00,Income,Cash,Optional notes';
          link.download = 'transaction_template.csv';
          link.click();
        }}
        onImport={() => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = '.csv';
          input.click();
        }}
        onExport={() => {
          toast.success('Export feature coming soon');
        }}
      />

      {
        transactions.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-ledger-purple/30 bg-white/90 px-6 py-12 text-center shadow-inner shadow-black/5 dark:border-white/20 dark:bg-ledger-slate/70">
            <div className="mb-4 text-ledger-purple">
              {filter === 'income' ? (
                <ArrowUpCircle className="mx-auto h-16 w-16" />
              ) : (
                <ArrowDownCircle className="mx-auto h-16 w-16" />
              )}
            </div>
            <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
              No {filter !== 'all' ? filter : ''} transactions yet
            </h3>
            <p className="mt-2 text-sm text-slate-500 dark:text-white/60">
              Record your first transaction to start tracking your finances.
            </p>
            <button
              onClick={handleNewClick}
              className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-ledger-accent px-4 py-2 text-sm font-semibold text-white shadow-glow transition hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              Add Transaction
            </button>
          </div>
        ) : (
          <>
            <div className="md:hidden space-y-2">
              {transactions.map((transaction) => (
                <TransactionCard
                  key={transaction.id}
                  transaction={transaction}
                  onEdit={() => setEditingTransaction(transaction)}
                  onDelete={() => handleDelete(transaction.id)}
                  onViewHistory={() => setAuditHistoryTransaction(transaction)}
                  showBalance={selectedLedger !== 'all'}
                  ledgerCurrency={ledgerCurrency}
                  cryptoPrices={cryptoPrices}
                />
              ))}
            </div>

            <div className="hidden md:block rounded-3xl border border-white/10 bg-white/95 text-slate-900 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/80">
              <div className="overflow-x-auto rounded-3xl">
                <table className="min-w-full divide-y divide-white/10 dark:divide-white/5">
                  <thead className="bg-white/80 text-xs uppercase tracking-wide text-slate-500 dark:bg-white/5 dark:text-white/70">
                    <tr>
                      <th className="px-6 py-3 text-left font-semibold">
                        Date
                      </th>
                      <th className="px-6 py-3 text-left font-semibold">
                        Description
                      </th>
                      <th className="px-6 py-3 text-left font-semibold">
                        Ledger
                      </th>
                      <th className="px-6 py-3 text-left font-semibold">
                        Category
                      </th>
                      <th className="px-6 py-3 text-right font-semibold">
                        Amount
                      </th>
                      <th className="px-6 py-3 text-right font-semibold">
                        Balance
                      </th>
                      <th className="px-6 py-3 text-right font-semibold">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 dark:divide-white/5">
                    {transactions.map((transaction) => {
                      const isIncome = transaction.amount > 0;
                      const transactionCurrency = normalizeCurrencyCode(transaction.currency_code);
                      const amountCurrencyLabel = getCurrencyDisplayLabel(transaction.currency_code);
                      const amountFractionDigits =
                        transaction.ledger?.is_crypto || isCryptoCurrency(transactionCurrency) ? 8 : 2;
                      let amountUsdValue: number | null = null;
                      if (isCryptoCurrency(transactionCurrency)) {
                        const usdRate = cryptoPrices[transactionCurrency];
                        if (usdRate !== undefined) {
                          amountUsdValue = transaction.amount * usdRate;
                        }
                      }

                      const balanceCurrencyRaw = transaction.balanceCurrency || ledgerCurrency;
                      const balanceCurrencyCode = normalizeCurrencyCode(balanceCurrencyRaw);
                      const balanceCurrencyLabel = getCurrencyDisplayLabel(balanceCurrencyRaw);
                      const balanceFractionDigits =
                        transaction.ledger?.is_crypto || isCryptoCurrency(balanceCurrencyCode) ? 8 : 2;
                      let balanceUsdValue: number | null = null;
                      if (
                        selectedLedger !== 'all' &&
                        isCryptoCurrency(balanceCurrencyCode) &&
                        cryptoPrices[balanceCurrencyCode] !== undefined &&
                        transaction.runningBalance !== undefined &&
                        transaction.runningBalance !== null
                      ) {
                        balanceUsdValue = transaction.runningBalance * (cryptoPrices[balanceCurrencyCode] as number);
                      }

                      const convertedCurrencyCode = normalizeCurrencyCode(transaction.balanceCurrency || ledgerCurrency);
                      const convertedCurrencyLabel = getCurrencyDisplayLabel(transaction.balanceCurrency || ledgerCurrency);
                      const convertedFractionDigits = isCryptoCurrency(convertedCurrencyCode) ? 8 : 2;

                      return (
                        <tr key={transaction.id} className="transition hover:bg-black/5 dark:hover:bg-white/5">
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900 dark:text-white">
                            <div className="flex flex-col">
                              <span>{format(new Date(transaction.transaction_date), 'MMM dd, yyyy')}</span>
                              <span className="text-xs text-slate-500 dark:text-white/70">
                                {format(new Date(transaction.transaction_date), 'h:mm a')}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-900 dark:text-white">
                            <div className="font-medium">{transaction.description}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 dark:text-white/70">
                            <span className="font-medium">{transaction.ledger?.name || '-'}</span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 dark:text-white/70">
                            {transaction.category?.name || '-'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-900 dark:text-white">
                            <div className="flex items-center justify-end gap-1">
                              {isIncome ? (
                                <ArrowUpCircle className="h-4 w-4 text-income-500" />
                              ) : (
                                <ArrowDownCircle className="h-4 w-4 text-expense-500" />
                              )}
                              <div className="flex flex-col items-end">
                                <span className={`font-semibold ${isIncome ? 'text-income-600' : 'text-expense-600'
                                  }`}>
                                  {Math.abs(transaction.amount).toLocaleString('en-US', {
                                    minimumFractionDigits: amountFractionDigits,
                                    maximumFractionDigits: amountFractionDigits,
                                  })} {amountCurrencyLabel}
                                </span>
                                {selectedLedger !== 'all' && transaction.currency_code !== transaction.balanceCurrency && (
                                  <span className="text-xs text-slate-500 dark:text-white/70">
                                    {Math.abs(transaction.convertedAmount || 0).toLocaleString('en-US', {
                                      minimumFractionDigits: convertedFractionDigits,
                                      maximumFractionDigits: convertedFractionDigits,
                                    })}{' '}
                                    {convertedCurrencyLabel}
                                  </span>
                                )}
                                {amountUsdValue !== null && (
                                  <span className="text-xs text-slate-400 dark:text-white/60">
                                    ≈ {formatUsd(amountUsdValue)} USD
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-right">
                            {selectedLedger === 'all' ? (
                              <span className="text-xs text-slate-400 dark:text-white/60 italic">—</span>
                            ) : (
                              <div className="flex flex-col items-end">
                                <span className="font-semibold text-slate-900 dark:text-white">
                                  {(transaction.runningBalance || 0).toLocaleString('en-US', {
                                    minimumFractionDigits: balanceFractionDigits,
                                    maximumFractionDigits: balanceFractionDigits,
                                  })}{' '}
                                  <span className="text-sm font-medium text-slate-500 dark:text-white/70">
                                    {balanceCurrencyLabel}
                                  </span>
                                </span>
                                {balanceUsdValue !== null && (
                                  <span className="text-xs text-slate-400 dark:text-white/60">
                                    ≈ {formatUsd(balanceUsdValue)} USD
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => setAuditHistoryTransaction(transaction)}
                                className="inline-flex items-center rounded-2xl border border-white/20 px-3 py-1 text-slate-600 transition hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:text-white/70"
                                title="View transaction history"
                              >
                                <Clock className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => setEditingTransaction(transaction)}
                                className="inline-flex items-center rounded-2xl border border-blue-200 px-3 py-1 text-blue-600 transition hover:border-blue-400 hover:text-blue-700 dark:border-blue-500/50 dark:text-blue-200"
                                title="Edit transaction"
                              >
                                <EditIcon className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(transaction.id)}
                                className="inline-flex items-center rounded-2xl border border-rose-200 px-3 py-1 text-rose-600 transition hover:border-rose-400 hover:text-rose-700 dark:border-rose-500/60 dark:text-rose-200"
                                title="Delete transaction"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {totalCount > itemsPerPage && (
              <div className="rounded-3xl border border-white/10 bg-white/90 px-4 py-4 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/80">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="inline-flex items-center gap-2 rounded-2xl border border-white/20 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-ledger-purple hover:text-ledger-purple disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-white/70"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </button>

                  <div className="flex items-center gap-2">
                    {Array.from({ length: Math.ceil(totalCount / itemsPerPage) }, (_, i) => i + 1)
                      .filter(page => {
                        const totalPages = Math.ceil(totalCount / itemsPerPage);
                        return page === 1 ||
                          page === totalPages ||
                          (page >= currentPage - 1 && page <= currentPage + 1);
                      })
                      .map((page, index, array) => (
                        <div key={page} className="flex items-center">
                          {index > 0 && array[index - 1] !== page - 1 && (
                            <span className="px-2 text-gray-400">...</span>
                          )}
                          <button
                            onClick={() => setCurrentPage(page)}
                            className={`rounded-2xl px-4 py-2 text-sm font-semibold transition ${currentPage === page
                              ? 'bg-ledger-accent text-white shadow-glow'
                              : 'border border-white/30 text-slate-600 hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:text-white/70'
                              }`}
                          >
                            {page}
                          </button>
                        </div>
                      ))}
                  </div>

                  <button
                    onClick={() => setCurrentPage(p => Math.min(Math.ceil(totalCount / itemsPerPage), p + 1))}
                    disabled={currentPage >= Math.ceil(totalCount / itemsPerPage)}
                    className="inline-flex items-center gap-2 rounded-2xl border border-white/20 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-ledger-purple hover:text-ledger-purple disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:text-white/70"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )
      }
    </>
  );
}
