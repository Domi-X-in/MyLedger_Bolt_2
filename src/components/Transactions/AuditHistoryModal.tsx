import { useEffect, useState } from 'react';
import { X, Clock, User, Calendar } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { format, formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

interface AuditLog {
  id: string;
  transaction_id: string;
  action_type: 'created' | 'updated' | 'deleted';
  changed_by: string;
  changed_at: string;
  old_values: any;
  new_values: any;
  changed_fields: string[];
  user?: {
    email: string;
    full_name: string | null;
  };
}

interface AuditHistoryModalProps {
  transactionId: string;
  transactionDescription: string;
  onClose: () => void;
}

const FIELD_LABELS: Record<string, string> = {
  description: 'Description',
  amount: 'Amount',
  transaction_date: 'Date',
  category_id: 'Category',
  type_id: 'Type',
  ledger_id: 'Ledger',
};

export default function AuditHistoryModal({
  transactionId,
  transactionDescription,
  onClose,
}: AuditHistoryModalProps) {
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Record<string, string>>({});
  const [types, setTypes] = useState<Record<string, string>>({});
  const [ledgers, setLedgers] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchAuditLogs();
    fetchReferenceData();
  }, [transactionId]);

  const fetchReferenceData = async () => {
    try {
      const [categoriesRes, typesRes, ledgersRes] = await Promise.all([
        supabase.from('transaction_categories').select('id, name'),
        supabase.from('transaction_types').select('id, name'),
        supabase.from('ledgers').select('id, name'),
      ]);

      if (categoriesRes.data) {
        const catMap: Record<string, string> = {};
        categoriesRes.data.forEach((cat) => {
          catMap[cat.id] = cat.name;
        });
        setCategories(catMap);
      }

      if (typesRes.data) {
        const typeMap: Record<string, string> = {};
        typesRes.data.forEach((type) => {
          typeMap[type.id] = type.name;
        });
        setTypes(typeMap);
      }

      if (ledgersRes.data) {
        const ledgerMap: Record<string, string> = {};
        ledgersRes.data.forEach((ledger) => {
          ledgerMap[ledger.id] = ledger.name;
        });
        setLedgers(ledgerMap);
      }
    } catch (error) {
      console.error('Failed to fetch reference data:', error);
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('transaction_audit_logs')
        .select('*')
        .eq('transaction_id', transactionId)
        .order('changed_at', { ascending: false });

      if (error) throw error;

      if (data) {
        const userIds = [...new Set(data.map((log) => log.changed_by).filter(Boolean))];
        const { data: users } = await supabase
          .from('users')
          .select('id, email, full_name')
          .in('id', userIds);

        const userMap = new Map(users?.map((u) => [u.id, u]) || []);

        const logsWithUsers = data.map((log) => ({
          ...log,
          user: log.changed_by ? userMap.get(log.changed_by) : undefined,
        }));

        setAuditLogs(logsWithUsers);
      }
    } catch (error: any) {
      toast.error('Failed to load audit history');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const formatValue = (field: string, value: any): string => {
    if (value === null || value === undefined) return 'N/A';

    switch (field) {
      case 'amount':
        return `$${Number(value).toFixed(2)}`;
      case 'transaction_date':
        return format(new Date(value), 'MMM dd, yyyy');
      case 'category_id':
        return categories[value] || value;
      case 'type_id':
        return types[value] || value;
      case 'ledger_id':
        return ledgers[value] || value;
      default:
        return String(value);
    }
  };

  const getActionBadge = (actionType: string) => {
    switch (actionType) {
      case 'created':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
            Created
          </span>
        );
      case 'updated':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
            Updated
          </span>
        );
      case 'deleted':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
            Deleted
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-4 md:p-6 border-b border-gray-200">
          <div className="flex-1 min-w-0 mr-3">
            <h2 className="text-lg md:text-2xl font-bold text-gray-900">Transaction History</h2>
            <p className="mt-1 text-xs md:text-sm text-gray-600 truncate">{transactionDescription}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition flex-shrink-0"
          >
            <X className="h-5 w-5 md:h-6 md:w-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 md:p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
            </div>
          ) : auditLogs.length === 0 ? (
            <div className="text-center py-12">
              <Clock className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">No history available</h3>
              <p className="mt-1 text-sm text-gray-500">
                No audit records found for this transaction.
              </p>
            </div>
          ) : (
            <div className="space-y-4 md:space-y-6">
              {auditLogs.map((log, index) => (
                <div key={log.id} className="relative">
                  {index !== auditLogs.length - 1 && (
                    <div className="hidden md:block absolute left-5 top-12 bottom-0 w-0.5 bg-gray-200"></div>
                  )}

                  <div className="flex gap-2 md:gap-4">
                    <div className="flex-shrink-0 hidden md:block">
                      <div className="h-10 w-10 rounded-full bg-gray-100 flex items-center justify-center">
                        <Clock className="h-5 w-5 text-gray-600" />
                      </div>
                    </div>

                    <div className="flex-1 bg-gray-50 rounded-lg p-3 md:p-4">
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2 md:gap-3">
                          {getActionBadge(log.action_type)}
                          <div className="flex items-center text-xs md:text-sm text-gray-600">
                            <User className="h-3 w-3 md:h-4 md:w-4 mr-1" />
                            <span className="truncate max-w-[150px] md:max-w-none">
                              {log.user?.full_name || log.user?.email || 'Unknown User'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center text-xs md:text-sm text-gray-500">
                          <Calendar className="h-3 w-3 md:h-4 md:w-4 mr-1" />
                          <span title={format(new Date(log.changed_at), 'PPpp')}>
                            {formatDistanceToNow(new Date(log.changed_at), { addSuffix: true })}
                          </span>
                        </div>
                      </div>

                      {log.action_type === 'updated' && log.changed_fields.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs md:text-sm font-semibold text-gray-700 mb-2">Changes:</h4>
                          <div className="bg-white rounded border border-gray-200 overflow-hidden">
                            <div className="hidden md:block overflow-x-auto">
                              <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                  <tr>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                                      Field
                                    </th>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                                      Old Value
                                    </th>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                                      New Value
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                  {log.changed_fields.map((field) => (
                                    <tr key={field}>
                                      <td className="px-4 py-2 text-sm font-medium text-gray-900">
                                        {FIELD_LABELS[field] || field}
                                      </td>
                                      <td className="px-4 py-2 text-sm text-gray-600">
                                        <span className="line-through text-red-600">
                                          {formatValue(field, log.old_values?.[field])}
                                        </span>
                                      </td>
                                      <td className="px-4 py-2 text-sm text-gray-900 font-medium">
                                        <span className="text-green-600">
                                          {formatValue(field, log.new_values?.[field])}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                            <div className="md:hidden divide-y divide-gray-200">
                              {log.changed_fields.map((field) => (
                                <div key={field} className="p-2 space-y-1">
                                  <div className="text-xs font-semibold text-gray-900">
                                    {FIELD_LABELS[field] || field}
                                  </div>
                                  <div className="flex items-center gap-2 text-xs">
                                    <span className="text-red-600 line-through flex-1 truncate">
                                      {formatValue(field, log.old_values?.[field])}
                                    </span>
                                    <span className="text-gray-400">→</span>
                                    <span className="text-green-600 font-medium flex-1 truncate">
                                      {formatValue(field, log.new_values?.[field])}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}

                      {log.action_type === 'created' && log.new_values && (
                        <div className="space-y-2">
                          <h4 className="text-xs md:text-sm font-semibold text-gray-700 mb-2">Initial Values:</h4>
                          <div className="bg-white rounded border border-gray-200 p-2 md:p-3 space-y-1">
                            {Object.entries(log.new_values)
                              .filter(([key]) => FIELD_LABELS[key])
                              .map(([key, value]) => (
                                <div key={key} className="flex justify-between text-xs md:text-sm gap-2">
                                  <span className="text-gray-600 flex-shrink-0">{FIELD_LABELS[key]}:</span>
                                  <span className="font-medium text-gray-900 truncate text-right">
                                    {formatValue(key, value)}
                                  </span>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}

                      {log.action_type === 'deleted' && log.old_values && (
                        <div className="space-y-2">
                          <h4 className="text-xs md:text-sm font-semibold text-gray-700 mb-2">Deleted Values:</h4>
                          <div className="bg-white rounded border border-red-200 p-2 md:p-3 space-y-1">
                            {Object.entries(log.old_values)
                              .filter(([key]) => FIELD_LABELS[key])
                              .map(([key, value]) => (
                                <div key={key} className="flex justify-between text-xs md:text-sm gap-2">
                                  <span className="text-gray-600 flex-shrink-0">{FIELD_LABELS[key]}:</span>
                                  <span className="font-medium text-red-600 line-through truncate text-right">
                                    {formatValue(key, value)}
                                  </span>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-gray-200 p-4 bg-gray-50">
          <button
            onClick={onClose}
            className="w-full px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium rounded-lg transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
