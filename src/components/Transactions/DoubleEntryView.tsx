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
        .limit(100);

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

  const groupedEntries = entries.reduce((acc, entry) => {
    if (!entry.transaction) return acc;

    const txId = entry.transaction.id;
    if (!acc[txId]) {
      acc[txId] = {
        transaction: entry.transaction,
        entries: []
      };
    }
    acc[txId].entries.push(entry);
    return acc;
  }, {} as Record<string, { transaction: any; entries: TransactionEntry[] }>);

  return (
    <div className="space-y-4">
      {Object.entries(groupedEntries).map(([txId, group]) => (
        <div key={txId} className="bg-white rounded-lg shadow overflow-hidden">
          <div className="bg-gray-50 px-6 py-3 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <span className="text-sm font-semibold text-gray-900">
                  {format(new Date(group.transaction.transaction_date), 'MMM dd, yyyy')}
                </span>
                <span className="text-sm text-gray-600">•</span>
                <span className="text-sm font-medium text-gray-700">
                  {group.transaction.description}
                </span>
                {group.transaction.category && (
                  <>
                    <span className="text-sm text-gray-600">•</span>
                    <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded">
                      {group.transaction.category.name}
                    </span>
                  </>
                )}
              </div>
              <button
                onClick={() => onDelete(txId)}
                className="inline-flex items-center px-3 py-1 border border-red-300 text-red-700 bg-white rounded hover:bg-red-50 transition"
                title="Delete transaction"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                    Account (Ledger)
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                    Description
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-600 uppercase tracking-wider">
                    Debit
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-600 uppercase tracking-wider">
                    Credit
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {group.entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {entry.ledger?.name || '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {entry.description || group.transaction.description}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right">
                      {entry.entry_type === 'debit' ? (
                        <span className="font-semibold text-gray-900">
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
                        <span className="font-semibold text-gray-900">
                          ${entry.amount.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
                <tr className="bg-gray-50 font-semibold">
                  <td colSpan={2} className="px-6 py-3 text-sm text-gray-700 text-right">
                    Total:
                  </td>
                  <td className="px-6 py-3 whitespace-nowrap text-sm text-right text-gray-900">
                    ${group.entries
                      .filter(e => e.entry_type === 'debit')
                      .reduce((sum, e) => sum + Number(e.amount), 0)
                      .toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                  </td>
                  <td className="px-6 py-3 whitespace-nowrap text-sm text-right text-gray-900">
                    ${group.entries
                      .filter(e => e.entry_type === 'credit')
                      .reduce((sum, e) => sum + Number(e.amount), 0)
                      .toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}
