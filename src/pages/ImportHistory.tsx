import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import MainLayout from '../components/Layout/MainLayout';
import { Mail, CheckCircle, XCircle, AlertCircle, ExternalLink, Clock } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

interface EmailImport {
  id: string;
  transaction_id: string | null;
  source: string;
  email_id: string;
  raw_payload: any;
  success: boolean;
  error_message: string | null;
  error_code: string | null;
  created_at: string;
  transactions?: {
    id: string;
    amount: number;
    description: string;
    transaction_date: string;
    ledgers: {
      name: string;
      currency_code: string;
    };
  };
}

export default function ImportHistory() {
  const { user } = useAuth();
  const [imports, setImports] = useState<EmailImport[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'success' | 'failed'>('all');
  const [selectedImport, setSelectedImport] = useState<EmailImport | null>(null);

  useEffect(() => {
    if (user) {
      fetchImports();
    }
  }, [user, filter]);

  const fetchImports = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('email_transaction_imports')
        .select(`
          *,
          transactions:transaction_id (
            id,
            amount,
            description,
            transaction_date,
            ledgers (name, currency_code)
          )
        `)
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false });

      if (filter === 'success') {
        query = query.eq('success', true).is('error_code', null);
      } else if (filter === 'failed') {
        query = query.eq('success', false);
      }

      const { data, error } = await query;

      if (error) throw error;
      setImports(data || []);
    } catch (error: any) {
      toast.error('Failed to load import history');
      console.error('Error fetching imports:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteImport = async (importId: string) => {
    if (!confirm('Delete this import record? This will not delete the transaction.')) return;

    try {
      const { error } = await supabase
        .from('email_transaction_imports')
        .delete()
        .eq('id', importId);

      if (error) throw error;

      toast.success('Import record deleted');
      fetchImports();
    } catch (error: any) {
      toast.error('Failed to delete import record');
      console.error('Error deleting import:', error);
    }
  };

  const getStatusIcon = (importRecord: EmailImport) => {
    if (importRecord.error_code === 'DUPLICATE') {
      return <AlertCircle className="h-5 w-5 text-yellow-500" />;
    }
    if (importRecord.success) {
      return <CheckCircle className="h-5 w-5 text-green-500" />;
    }
    return <XCircle className="h-5 w-5 text-red-500" />;
  };

  const getStatusText = (importRecord: EmailImport) => {
    if (importRecord.error_code === 'DUPLICATE') return 'Duplicate';
    if (importRecord.success) return 'Success';
    return 'Failed';
  };

  const getStatusColor = (importRecord: EmailImport) => {
    if (importRecord.error_code === 'DUPLICATE') return 'bg-yellow-50 border-yellow-200';
    if (importRecord.success) return 'bg-green-50 border-green-200';
    return 'bg-red-50 border-red-200';
  };

  return (
    <MainLayout
      pageTitle="Email Import History"
      pageSubtitle="Track all transactions imported from your email"
    >
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
          <Mail className="h-8 w-8 text-blue-600" />
          Email Import History
        </h1>

      <div className="mb-6 flex gap-4">
        <button
          onClick={() => setFilter('all')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            filter === 'all'
              ? 'bg-blue-600 text-white'
              : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
          }`}
        >
          All Imports
        </button>
        <button
          onClick={() => setFilter('success')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            filter === 'success'
              ? 'bg-green-600 text-white'
              : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
          }`}
        >
          Successful
        </button>
        <button
          onClick={() => setFilter('failed')}
          className={`px-4 py-2 rounded-lg font-medium transition-colors ${
            filter === 'failed'
              ? 'bg-red-600 text-white'
              : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
          }`}
        >
          Failed
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <p className="mt-2 text-gray-600">Loading imports...</p>
        </div>
      ) : imports.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
          <Mail className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No imports found</h3>
          <p className="text-gray-600">
            {filter === 'all'
              ? 'No email imports yet. Set up your Make.com workflow to get started.'
              : `No ${filter} imports found.`}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {imports.map((importRecord) => (
            <div
              key={importRecord.id}
              className={`border rounded-lg p-6 ${getStatusColor(importRecord)}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4 flex-1">
                  <div className="mt-1">{getStatusIcon(importRecord)}</div>

                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="font-semibold text-gray-900">
                        {getStatusText(importRecord)}
                      </span>
                      <span className="text-sm text-gray-500 flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {format(new Date(importRecord.created_at), 'MMM dd, yyyy HH:mm')}
                      </span>
                    </div>

                    {importRecord.transactions ? (
                      <div className="space-y-1 mb-3">
                        <p className="text-gray-900">
                          <span className="font-medium">
                            {importRecord.transactions.ledgers.currency_code}{' '}
                            {importRecord.transactions.amount.toFixed(2)}
                          </span>{' '}
                          - {importRecord.transactions.description}
                        </p>
                        <p className="text-sm text-gray-600">
                          Ledger: {importRecord.transactions.ledgers.name}
                        </p>
                        <p className="text-sm text-gray-600">
                          Date: {format(new Date(importRecord.transactions.transaction_date), 'MMM dd, yyyy')}
                        </p>
                      </div>
                    ) : (
                      <div className="mb-3">
                        <p className="text-gray-700">
                          {importRecord.raw_payload?.email_data?.transaction_currency}{' '}
                          {importRecord.raw_payload?.email_data?.transaction_amount}
                        </p>
                        <p className="text-sm text-gray-600">
                          {importRecord.raw_payload?.email_data?.transaction_description}
                        </p>
                        <p className="text-sm text-gray-600">
                          Ledger: {importRecord.raw_payload?.email_data?.ledger_name}
                        </p>
                      </div>
                    )}

                    {importRecord.error_message && (
                      <div className="bg-white border border-red-200 rounded p-3 mb-3">
                        <p className="text-sm font-medium text-red-800 mb-1">Error:</p>
                        <p className="text-sm text-red-700">{importRecord.error_message}</p>
                        {importRecord.error_code && (
                          <p className="text-xs text-red-600 mt-1">
                            Code: {importRecord.error_code}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <span>Source: {importRecord.source}</span>
                      <span>•</span>
                      <span>Email: {importRecord.email_id}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {importRecord.transaction_id && (
                    <a
                      href={`/transactions`}
                      className="px-3 py-1 text-sm bg-white border border-gray-300 rounded hover:bg-gray-50 transition-colors flex items-center gap-1"
                    >
                      View Transaction
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  <button
                    onClick={() => setSelectedImport(importRecord)}
                    className="px-3 py-1 text-sm bg-white border border-gray-300 rounded hover:bg-gray-50 transition-colors"
                  >
                    Details
                  </button>
                  <button
                    onClick={() => deleteImport(importRecord.id)}
                    className="px-3 py-1 text-sm text-red-600 border border-red-300 rounded hover:bg-red-50 transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedImport && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-900">Import Details</h2>
                <button
                  onClick={() => setSelectedImport(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XCircle className="h-6 w-6" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <h3 className="font-semibold text-gray-900 mb-2">Raw Payload</h3>
                  <pre className="bg-gray-50 p-4 rounded text-xs overflow-x-auto">
                    {JSON.stringify(selectedImport.raw_payload, null, 2)}
                  </pre>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-2">Metadata</h3>
                  <dl className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <dt className="text-gray-600">Import ID</dt>
                      <dd className="font-mono text-xs">{selectedImport.id}</dd>
                    </div>
                    <div>
                      <dt className="text-gray-600">Transaction ID</dt>
                      <dd className="font-mono text-xs">
                        {selectedImport.transaction_id || 'N/A'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-gray-600">Status</dt>
                      <dd>{getStatusText(selectedImport)}</dd>
                    </div>
                    <div>
                      <dt className="text-gray-600">Import Date</dt>
                      <dd>
                        {format(new Date(selectedImport.created_at), 'MMM dd, yyyy HH:mm:ss')}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
    </MainLayout>
  );
}
