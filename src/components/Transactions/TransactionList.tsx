import { useEffect, useState, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { ArrowUpCircle, ArrowDownCircle, Filter, Plus, Trash2, CreditCard as EditIcon, LayoutList, BookOpen, MoreVertical, Clock, ChevronLeft, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import DoubleEntryView from './DoubleEntryView';
import TransactionForm from './TransactionForm';
import ImportExportButtons from './ImportExportButtons';
import TransactionCard from './TransactionCard';
import ActionMenu from './ActionMenu';
import FilterModal from './FilterModal';
import MonthlyBalanceChart from './MonthlyBalanceChart';
import AuditHistoryModal from './AuditHistoryModal';
import { batchConvertCurrency } from '../../utils/currencyConverter';

type Transaction = Database['public']['Tables']['transactions']['Row'] & {
  category: Database['public']['Tables']['transaction_categories']['Row'] | null;
  transaction_type: Database['public']['Tables']['transaction_types']['Row'] | null;
  ledger: { name: string; id: string; currency_code: string } | null;
  runningBalance?: number;
  balanceCurrency?: string;
  convertedAmount?: number;
};

type Ledger = Database['public']['Tables']['ledgers']['Row'];

interface TransactionListProps {
  onNew?: () => void;
  initialLedgerId?: string | null;
  initialShowNew?: boolean;
}

export default function TransactionList({ onNew, initialLedgerId, initialShowNew = false }: TransactionListProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [ledgers, setLedgers] = useState<Ledger[]>([]);
  const [ledgerCurrency, setLedgerCurrency] = useState<string>('USD');
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [selectedLedger, setSelectedLedger] = useState<string>(initialLedgerId || 'all');
  const hasAppliedInitialLedger = useRef(false);
  const [viewMode, setViewMode] = useState<'single' | 'double'>('single');
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [showNewForm, setShowNewForm] = useState(initialShowNew);
  const [isActionMenuOpen, setIsActionMenuOpen] = useState(false);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [auditHistoryTransaction, setAuditHistoryTransaction] = useState<Transaction | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpenses, setTotalExpenses] = useState(0);
  const itemsPerPage = 50;

  useEffect(() => {
    fetchLedgers();
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    if (initialLedgerId && ledgers.length > 0 && !hasAppliedInitialLedger.current) {
      setSelectedLedger(initialLedgerId);
      hasAppliedInitialLedger.current = true;
    }
  }, [initialLedgerId, ledgers]);

  useEffect(() => {
    if (!initialLedgerId && isMobile && selectedLedger === 'all' && ledgers.length > 0) {
      setIsFilterModalOpen(true);
    }
  }, [initialLedgerId, isMobile, ledgers, selectedLedger]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filter, selectedLedger]);

  useEffect(() => {
    fetchTransactions();
    fetchTotals();
  }, [filter, selectedLedger, currentPage]);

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

  const fetchTotals = async () => {
    try {
      let countQuery = supabase
        .from('transactions')
        .select('*', { count: 'exact', head: true });

      let incomeQuery = supabase
        .from('transactions')
        .select('amount');

      let expenseQuery = supabase
        .from('transactions')
        .select('amount');

      if (filter === 'income') {
        countQuery = countQuery.gt('amount', 0);
        incomeQuery = incomeQuery.gt('amount', 0);
      } else if (filter === 'expense') {
        countQuery = countQuery.lt('amount', 0);
        expenseQuery = expenseQuery.lt('amount', 0);
      } else {
        incomeQuery = incomeQuery.gt('amount', 0);
        expenseQuery = expenseQuery.lt('amount', 0);
      }

      if (selectedLedger !== 'all') {
        countQuery = countQuery.eq('ledger_id', selectedLedger);
        incomeQuery = incomeQuery.eq('ledger_id', selectedLedger);
        expenseQuery = expenseQuery.eq('ledger_id', selectedLedger);
      }

      const [countResult, incomeResult, expenseResult] = await Promise.all([
        countQuery,
        incomeQuery,
        expenseQuery
      ]) as [any, any, any];

      if (countResult.error) throw countResult.error;

      setTotalCount(countResult.count || 0);

      const incomeTotal = (incomeResult.data || []).reduce((sum, t) => sum + Number(t.amount), 0);
      const expenseTotal = (expenseResult.data || []).reduce((sum, t) => sum + Number(t.amount), 0);

      setTotalIncome(incomeTotal);
      setTotalExpenses(expenseTotal);
    } catch (error: any) {
      console.error('Failed to fetch totals:', error);
    }
  };

  const fetchTransactions = async () => {
    try {
      setLoading(true);

      const offset = (currentPage - 1) * itemsPerPage;

      let dataQuery = supabase
        .from('transactions')
        .select(`
          *,
          category:transaction_categories(*),
          transaction_type:transaction_types(*),
          ledger:ledger_id(name, id, currency_code)
        `)
        .order('transaction_date', { ascending: false })
        .range(offset, offset + itemsPerPage - 1);

      if (filter === 'income') {
        dataQuery = dataQuery.gt('amount', 0);
      } else if (filter === 'expense') {
        dataQuery = dataQuery.lt('amount', 0);
      }

      if (selectedLedger !== 'all') {
        dataQuery = dataQuery.eq('ledger_id', selectedLedger);
      }

      const { data, error } = await dataQuery;

      if (error) throw error;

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

      // Get ALL transactions up to and including the first (newest) one on current page
      // to calculate proper running balance
      let allTransactionsQuery = supabase
        .from('transactions')
        .select('amount, amount_usd, currency_code, transaction_date, id')
        .order('transaction_date', { ascending: true });

      if (data && data.length > 0) {
        const firstTransaction = data[0]; // First in display = newest chronologically
        allTransactionsQuery = allTransactionsQuery
          .lte('transaction_date', firstTransaction.transaction_date);
      }

      if (filter === 'income') {
        allTransactionsQuery = allTransactionsQuery.gt('amount', 0);
      } else if (filter === 'expense') {
        allTransactionsQuery = allTransactionsQuery.lt('amount', 0);
      }

      if (selectedLedger !== 'all') {
        allTransactionsQuery = allTransactionsQuery.eq('ledger_id', selectedLedger);
      }

      const { data: allTransactionsUpToPage } = await allTransactionsQuery as { data: any[] | null };

      // Build a map of transaction ID to running balance
      const balanceMap = new Map<string, number>();
      let runningBalance = 0;

      if (allTransactionsUpToPage && allTransactionsUpToPage.length > 0) {
        const conversions = await batchConvertCurrency(
          allTransactionsUpToPage.map(t => ({
            amount: Number(t.amount),
            currency_code: t.currency_code,
            transaction_date: t.transaction_date
          })),
          targetCurrency
        );

        allTransactionsUpToPage.forEach((t, idx) => {
          const convertedAmount = conversions.get(idx) || 0;
          runningBalance += convertedAmount;
          balanceMap.set(t.id, runningBalance);
        });
      }

      // Calculate converted amounts for current page transactions
      const currentPageConversions = await batchConvertCurrency(
        (data || []).map((t: any) => ({
          amount: Number(t.amount),
          currency_code: t.currency_code,
          transaction_date: t.transaction_date
        })),
        targetCurrency
      );

      // Add balance and converted amount to transactions
      const transactionsWithBalance = (data || []).map((transaction: any, idx: number) => ({
        ...transaction,
        runningBalance: balanceMap.get(transaction.id) || 0,
        balanceCurrency: targetCurrency,
        convertedAmount: currentPageConversions.get(idx) || 0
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
      fetchTotals();
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete transaction');
      console.error(error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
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
            fetchTotals();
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
            fetchTotals();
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
        isMobile={isMobile}
      />

      <div className="space-y-4">
        {(filter === 'all' || totalCount > 0) && (
          <div className="bg-white rounded-lg shadow p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4">
                {filter !== 'expense' && (
                  <div className="flex items-center gap-2">
                    <ArrowUpCircle className="h-5 w-5 text-income-600" />
                    <div>
                      <p className="text-xs text-gray-500">Total Income</p>
                      <p className="text-lg font-bold text-income-600">
                        ${totalIncome.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                )}
                {filter !== 'income' && (
                  <div className="flex items-center gap-2">
                    <ArrowDownCircle className="h-5 w-5 text-expense-600" />
                    <div>
                      <p className="text-xs text-gray-500">Total Expenses</p>
                      <p className="text-lg font-bold text-expense-600">
                        ${totalExpenses.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                )}
              </div>
              <div className="text-sm text-gray-600">
                Showing {totalCount === 0 ? 0 : ((currentPage - 1) * itemsPerPage) + 1}-{Math.min(currentPage * itemsPerPage, totalCount)} of {totalCount} transactions
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsFilterModalOpen(true)}
                className="md:hidden inline-flex items-center px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold rounded-lg transition"
              >
                <Filter className="h-4 w-4" />
              </button>

              <div className="hidden md:flex items-center gap-1">
                <button
                  onClick={() => setFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                    filter === 'all'
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setFilter('income')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                    filter === 'income'
                      ? 'bg-income-600 text-white'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  Income
                </button>
                <button
                  onClick={() => setFilter('expense')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                    filter === 'expense'
                      ? 'bg-expense-600 text-white'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  Expenses
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleNewClick}
                className="inline-flex items-center px-3 py-1.5 md:px-4 md:py-2 bg-primary-600 hover:bg-primary-700 text-white text-xs md:text-sm font-semibold rounded-lg transition"
              >
                <Plus className="h-4 w-4 md:mr-2" />
                <span className="hidden md:inline">New Transaction</span>
              </button>

              <button
                onClick={() => setIsActionMenuOpen(true)}
                className="md:hidden inline-flex items-center px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-lg transition"
              >
                <MoreVertical className="h-4 w-4" />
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

          <div className="hidden md:flex flex-col sm:flex-row items-start sm:items-center gap-4 justify-between">
            <div className="flex items-center gap-2">
              <label htmlFor="ledger-filter" className="text-sm font-medium text-gray-700 whitespace-nowrap">
                Filter by Ledger:
              </label>
              <select
                id="ledger-filter"
                value={selectedLedger}
                onChange={(e) => setSelectedLedger(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white"
              >
                <option value="all">All Ledgers</option>
                {ledgers.map((ledger) => (
                  <option key={ledger.id} value={ledger.id}>
                    {ledger.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700">View:</span>
              <div className="flex rounded-lg border border-gray-300 overflow-hidden">
                <button
                  onClick={() => setViewMode('single')}
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition ${
                    viewMode === 'single'
                      ? 'bg-primary-600 text-white'
                      : 'bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                  title="Single Entry View - Amount vs Balance"
                >
                  <LayoutList className="h-4 w-4" />
                  Single Entry
                </button>
                <button
                  onClick={() => setViewMode('double')}
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-medium border-l border-gray-300 transition ${
                    viewMode === 'double'
                      ? 'bg-primary-600 text-white'
                      : 'bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                  title="Double Entry Accounting View"
                >
                  <BookOpen className="h-4 w-4" />
                  Double Entry
                </button>
              </div>
            </div>
          </div>
        </div>

        {selectedLedger !== 'all' && (
          <MonthlyBalanceChart ledgerId={selectedLedger} />
        )}
      </div>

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

      {transactions.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <div className="text-gray-400 mb-4">
            {filter === 'all' ? (
              <ArrowDownCircle className="h-16 w-16 mx-auto" />
            ) : filter === 'income' ? (
              <ArrowUpCircle className="h-16 w-16 mx-auto" />
            ) : (
              <ArrowDownCircle className="h-16 w-16 mx-auto" />
            )}
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            No {filter !== 'all' ? filter : ''} transactions yet
          </h3>
          <p className="text-gray-600 mb-6">
            Record your first transaction to start tracking your finances.
          </p>
          <button
            onClick={handleNewClick}
            className="inline-flex items-center px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition"
          >
            <Plus className="h-5 w-5 mr-2" />
            Add Transaction
          </button>
        </div>
      ) : viewMode === 'double' ? (
        <div className="hidden md:block">
          <DoubleEntryView
            filter={filter}
            selectedLedger={selectedLedger}
            onDelete={handleDelete}
          />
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
              />
            ))}
          </div>

          <div className="hidden md:block bg-white rounded-lg shadow overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Description
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ledger
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Category
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Currency
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Balance
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {transactions.map((transaction) => {
                  const isIncome = transaction.amount > 0;
                  return (
                    <tr key={transaction.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        <div className="flex flex-col">
                          <span>{format(new Date(transaction.transaction_date), 'MMM dd, yyyy')}</span>
                          <span className="text-xs text-gray-500">{format(new Date(transaction.transaction_date), 'h:mm a')}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <div className="font-medium">{transaction.description}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        <span className="font-medium">{transaction.ledger?.name || '-'}</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {transaction.category?.name || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-center">
                        <span className="inline-flex items-center px-2 py-1 rounded-md bg-gray-100 text-gray-700 text-xs font-medium">
                          {transaction.currency_code || 'USD'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right">
                        <div className="flex items-center justify-end gap-1">
                          {isIncome ? (
                            <ArrowUpCircle className="h-4 w-4 text-income-600" />
                          ) : (
                            <ArrowDownCircle className="h-4 w-4 text-expense-600" />
                          )}
                          <div className="flex flex-col items-end">
                            <span className={`font-semibold ${
                              isIncome ? 'text-income-600' : 'text-expense-600'
                            }`}>
                              {Math.abs(transaction.amount).toLocaleString('en-US', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })} {transaction.currency_code || 'USD'}
                            </span>
                            {selectedLedger !== 'all' && transaction.currency_code !== transaction.balanceCurrency && (
                              <span className="text-xs text-gray-500">
                                {Math.abs(transaction.convertedAmount || 0).toLocaleString('en-US', {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })} {transaction.balanceCurrency}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right">
                        {selectedLedger === 'all' ? (
                          <span className="text-xs text-gray-400 italic">—</span>
                        ) : (
                          <div className="flex flex-col items-end">
                            <span className="font-semibold text-gray-900">
                              {(transaction.runningBalance || 0).toLocaleString('en-US', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                            <span className="text-xs text-gray-500">{transaction.balanceCurrency || ledgerCurrency}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setAuditHistoryTransaction(transaction)}
                            className="inline-flex items-center px-3 py-1 border border-gray-300 text-gray-700 bg-white rounded hover:bg-gray-50 transition"
                            title="View transaction history"
                          >
                            <Clock className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setEditingTransaction(transaction)}
                            className="inline-flex items-center px-3 py-1 border border-blue-300 text-blue-700 bg-white rounded hover:bg-blue-50 transition"
                            title="Edit transaction"
                          >
                            <EditIcon className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(transaction.id)}
                            className="inline-flex items-center px-3 py-1 border border-red-300 text-red-700 bg-white rounded hover:bg-red-50 transition"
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
            <div className="bg-white rounded-lg shadow p-4">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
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
                          className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                            currentPage === page
                              ? 'bg-primary-600 text-white'
                              : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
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
                  className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}
