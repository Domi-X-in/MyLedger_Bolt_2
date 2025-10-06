import { useEffect, useState, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { ArrowUpCircle, ArrowDownCircle, Filter, Download, Upload, Plus, Trash2, CreditCard as EditIcon, LayoutList, BookOpen, MoreVertical, Clock } from 'lucide-react';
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

type Transaction = Database['public']['Tables']['transactions']['Row'] & {
  category: Database['public']['Tables']['transaction_categories']['Row'] | null;
  transaction_type: Database['public']['Tables']['transaction_types']['Row'] | null;
  ledger: { name: string; id: string } | null;
  runningBalance?: number;
};

type Ledger = Database['public']['Tables']['ledgers']['Row'];

interface TransactionListProps {
  onNew?: () => void;
  initialLedgerId?: string | null;
  initialShowNew?: boolean;
}

export default function TransactionList({ onNew, initialLedgerId, initialShowNew = false }: TransactionListProps) {
  console.log('[TransactionList] Component mounted/updated with:', {
    initialLedgerId,
    initialShowNew,
    timestamp: new Date().toISOString()
  });

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [ledgers, setLedgers] = useState<Ledger[]>([]);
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
  const [importFileInputRef] = useState<React.RefObject<HTMLInputElement>>({
    current: null,
  });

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
    console.log('[TransactionList] Ledger selection effect triggered:', {
      initialLedgerId,
      ledgersCount: ledgers.length,
      currentSelectedLedger: selectedLedger,
      hasAppliedInitialLedger: hasAppliedInitialLedger.current,
      willUpdate: !!(initialLedgerId && ledgers.length > 0 && !hasAppliedInitialLedger.current)
    });

    if (initialLedgerId && ledgers.length > 0 && !hasAppliedInitialLedger.current) {
      console.log('[TransactionList] Setting selected ledger to:', initialLedgerId);
      setSelectedLedger(initialLedgerId);
      hasAppliedInitialLedger.current = true;
    }
  }, [initialLedgerId, ledgers]);

  useEffect(() => {
    console.log('[TransactionList] Filter modal effect triggered:', {
      initialLedgerId,
      isMobile,
      selectedLedger,
      ledgersCount: ledgers.length,
      willOpenModal: !initialLedgerId && isMobile && selectedLedger === 'all' && ledgers.length > 0
    });

    if (!initialLedgerId && isMobile && selectedLedger === 'all' && ledgers.length > 0) {
      console.log('[TransactionList] Opening filter modal on mobile');
      setIsFilterModalOpen(true);
    }
  }, [initialLedgerId, isMobile, ledgers, selectedLedger]);

  useEffect(() => {
    console.log('[TransactionList] Fetching transactions with filters:', {
      filter,
      selectedLedger,
      timestamp: new Date().toISOString()
    });
    fetchTransactions();
  }, [filter, selectedLedger]);

  const fetchLedgers = async () => {
    try {
      console.log('[TransactionList] Fetching ledgers...');
      const { data, error } = await supabase
        .from('ledgers')
        .select('*')
        .eq('is_archived', false)
        .order('name');

      if (error) throw error;
      if (data) {
        console.log('[TransactionList] Ledgers fetched:', {
          count: data.length,
          ledgerIds: data.map(l => l.id)
        });
        setLedgers(data);
      }
    } catch (error: any) {
      console.error('[TransactionList] Failed to load ledgers:', error);
    }
  };

  const fetchTransactions = async () => {
    try {
      console.log('[TransactionList] Building query with:', { filter, selectedLedger });

      let query = supabase
        .from('transactions')
        .select(`
          *,
          category:transaction_categories(*),
          transaction_type:transaction_types(*),
          ledger:ledger_id(name, id)
        `)
        .order('transaction_date', { ascending: true })
        .limit(50);

      if (filter === 'income') {
        console.log('[TransactionList] Applying income filter');
        query = query.gt('amount', 0);
      } else if (filter === 'expense') {
        console.log('[TransactionList] Applying expense filter');
        query = query.lt('amount', 0);
      }

      if (selectedLedger !== 'all') {
        console.log('[TransactionList] Applying ledger filter:', selectedLedger);
        query = query.eq('ledger_id', selectedLedger);
      }

      const { data, error } = await query;
      console.log('[TransactionList] Query result:', {
        success: !error,
        transactionCount: data?.length || 0,
        error: error?.message
      });

      if (error) throw error;

      let runningBalance = 0;
      const transactionsWithBalance = (data || []).map((transaction) => {
        runningBalance += transaction.amount;
        return { ...transaction, runningBalance };
      });

      setTransactions(transactionsWithBalance.reverse());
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
      />

      <div className="space-y-4">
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
                  onImportSuccess={fetchTransactions}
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
                        {format(new Date(transaction.transaction_date), 'MMM dd, yyyy')}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <div className="font-medium">{transaction.description}</div>
                        {transaction.notes && (
                          <div className="text-gray-500 text-xs mt-1">{transaction.notes}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        <span className="font-medium">{transaction.ledger?.name || '-'}</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {transaction.category?.name || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right">
                        <div className="flex items-center justify-end">
                          {isIncome ? (
                            <ArrowUpCircle className="h-4 w-4 text-income-600 mr-1" />
                          ) : (
                            <ArrowDownCircle className="h-4 w-4 text-expense-600 mr-1" />
                          )}
                          <span className={`font-semibold ${
                            isIncome ? 'text-income-600' : 'text-expense-600'
                          }`}>
                            ${Math.abs(transaction.amount).toLocaleString('en-US', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right">
                        <span className="font-semibold text-gray-900">
                          ${(transaction.runningBalance || 0).toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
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
        </>
      )}
    </>
  );
}
