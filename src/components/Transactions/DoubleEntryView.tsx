import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { format } from 'date-fns';
import { Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

type TransactionEntry = Database['public']['Tables']['transaction_entries']['Row'] & {
  transaction: {
    id: string;
    description: string;
    transaction_date: string;
    category: { name: string } | null;
    transaction_type: { name: string } | null;
  } | null;
  ledger: {
    name: string;
  } | null;
};

interface DoubleEntryViewProps {
  filter: 'all' | 'income' | 'expense';
  selectedLedger: string;
  onDelete: (transactionId: string) => void;
}

export default function DoubleEntryView({ filter, selectedLedger, onDelete }: DoubleEntryViewProps) {
  const [entries, setEntries] = useState<TransactionEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchEntries();
  }, [filter, selectedLedger]);

  const fetchEntries = async () => {
    try {
      let query = supabase
        .from('transaction_entries')
        .select(`
          *,
          transaction:transaction_id(
            id,
            description,
            transaction_date,
            amount,
            category:transaction_categories(name),
            transaction_type:transaction_types(name)
          ),
          ledger:ledger_id(name)
        `)
        .order('created_at', { ascending: false })
        .limit(500);

      if (selectedLedger !== 'all') {
        query = query.eq('ledger_id', selectedLedger);
      }

      const { data, error } = await query;

      if (error) throw error;

      let filteredEntries = data || [];

      if (filter === 'income') {
        filteredEntries = filteredEntries.filter(entry => entry.entry_type === 'debit');
      } else if (filter === 'expense') {
        filteredEntries = filteredEntries.filter(entry => entry.entry_type === 'credit');
      }

      setEntries(filteredEntries);
    } catch (error: any) {
      toast.error('Failed to load transaction entries');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-12 text-center">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          No transaction entries found
        </h3>
        <p className="text-gray-600">
          Transaction entries will appear here in double-entry accounting format.
        </p>
      </div>
    );
  }

  const calculateRunningBalance = (entries: TransactionEntry[]) => {
    let balance = 0;
    return entries.map(entry => {
      if (entry.entry_type === 'debit') {
        balance += Number(entry.amount);
      } else {
        balance -= Number(entry.amount);
      }
      return { ...entry, balance };
    });
  };

  const entriesWithBalance = calculateRunningBalance(entries);

  return (
    <div className="bg-white rounded-lg shadow overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Date
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Account Ledger
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Description
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Category
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Debit
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Credit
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
            {entriesWithBalance.map((entry) => (
              <tr key={entry.id} className="hover:bg-gray-50 transition">
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {entry.transaction ? (
                    <div className="flex flex-col">
                      <span>{format(new Date(entry.transaction.transaction_date), 'MMM dd, yyyy')}</span>
                      <span className="text-xs text-gray-500">{format(new Date(entry.transaction.transaction_date), 'h:mm a')}</span>
                    </div>
                  ) : '-'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                  {entry.ledger?.name || '-'}
                </td>
                <td className="px-6 py-4 text-sm text-gray-600 max-w-xs truncate">
                  {entry.description || entry.transaction?.description || '-'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  {entry.transaction?.category ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      {entry.transaction.category.name}
                    </span>
                  ) : (
                    <span className="text-gray-400">-</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-right">
                  {entry.entry_type === 'debit' ? (
                    <span className="font-semibold text-income-600">
                      ${entry.amount.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  ) : (
                    <span className="text-gray-400">-</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-right">
                  {entry.entry_type === 'credit' ? (
                    <span className="font-semibold text-expense-600">
                      ${entry.amount.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  ) : (
                    <span className="text-gray-400">-</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-right">
                  <span className={`font-semibold ${entry.balance >= 0 ? 'text-gray-900' : 'text-red-600'}`}>
                    ${Math.abs(entry.balance).toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                  {entry.transaction && (
                    <button
                      onClick={() => onDelete(entry.transaction!.id)}
                      className="text-red-600 hover:text-red-900 transition"
                      title="Delete transaction"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
