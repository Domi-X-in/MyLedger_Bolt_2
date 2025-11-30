import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import SidebarNav from '../components/Dashboard/SidebarNav';
import ImportHistoryHeader from '../components/Imports/ImportHistoryHeader';
import { Mail, CheckCircle, XCircle, AlertCircle, ExternalLink, Clock, Trash2 } from 'lucide-react';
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
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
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

  const getStatusStyles = (importRecord: EmailImport) => {
    if (importRecord.error_code === 'DUPLICATE') {
      return 'border-amber-300/60 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-500/10';
    }
    if (importRecord.success) {
      return 'border-emerald-300/60 bg-emerald-50/60 dark:border-emerald-500/30 dark:bg-emerald-500/10';
    }
    return 'border-rose-300/60 bg-rose-50/60 dark:border-rose-500/30 dark:bg-rose-500/10';
  };

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6 text-slate-900 transition-colors dark:bg-ledger-charcoal dark:text-white">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 pb-12 md:flex-row">
        <SidebarNav isOpen={isSidebarOpen} onToggle={() => setIsSidebarOpen((prev) => !prev)} />

        <div className="flex-1 space-y-6">
          <ImportHistoryHeader onToggleSidebar={() => setIsSidebarOpen(true)} />

          <div className="rounded-3xl border border-white/10 bg-white/80 px-5 py-4 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-white/5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-ledger-purple">Filter imports</p>
                <p className="text-sm text-slate-500 dark:text-white/60">
                  Focus on successes, duplicates, or failures with one tap
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: 'all', label: 'All Imports' },
                  { key: 'success', label: 'Successful' },
                  { key: 'failed', label: 'Failed' },
                ].map((item) => (
                  <button
                    key={item.key}
                    onClick={() => setFilter(item.key as typeof filter)}
                    className={`rounded-2xl px-4 py-2 text-sm font-semibold transition ${
                      filter === item.key
                        ? 'bg-ledger-accent text-white shadow-glow'
                        : 'border border-white/30 text-slate-600 hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:text-white/70'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="rounded-3xl border border-white/10 bg-white/80 px-6 py-12 text-center text-slate-500 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/80 dark:text-white/70">
              <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-2 border-ledger-purple border-t-transparent" />
              Loading imports...
            </div>
          ) : imports.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-ledger-purple/30 bg-white/90 px-6 py-12 text-center shadow-inner shadow-black/5 dark:border-white/20 dark:bg-ledger-slate/70">
              <Mail className="mx-auto mb-4 h-12 w-12 text-ledger-purple" />
              <h3 className="text-xl font-semibold text-slate-900 dark:text-white">No imports found</h3>
              <p className="mt-2 text-sm text-slate-500 dark:text-white/60">
                {filter === 'all'
                  ? 'No email imports yet. Connect your automation workflow to get started.'
                  : `No ${filter} imports found.`}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {imports.map((importRecord) => (
                <div
                  key={importRecord.id}
                  className={`rounded-3xl border px-6 py-5 shadow-inner shadow-black/5 ${getStatusStyles(importRecord)}`}
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div className="flex flex-1 items-start gap-4">
                      <div className="mt-1 rounded-2xl bg-white/50 p-2 shadow-inner shadow-black/5 dark:bg-black/10">
                        {getStatusIcon(importRecord)}
                      </div>

                      <div className="flex-1 space-y-3">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-white/60">
                          <span className="text-sm font-semibold uppercase tracking-wide text-slate-900 dark:text-white">
                            {getStatusText(importRecord)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            {format(new Date(importRecord.created_at), 'MMM dd, yyyy HH:mm')}
                          </span>
                          <span className="hidden sm:inline">•</span>
                          <span>Source: {importRecord.source}</span>
                          <span className="hidden sm:inline">•</span>
                          <span>Email: {importRecord.email_id}</span>
                        </div>

                        {importRecord.transactions ? (
                          <div className="rounded-2xl border border-white/20 bg-white/70 px-4 py-3 text-sm shadow-inner shadow-black/5 dark:border-white/10 dark:bg-white/5">
                            <p className="text-slate-900 dark:text-white">
                              <span className="font-semibold">
                                {importRecord.transactions.ledgers.currency_code}{' '}
                                {importRecord.transactions.amount.toFixed(2)}
                              </span>{' '}
                              — {importRecord.transactions.description}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-white/60">
                              Ledger: {importRecord.transactions.ledgers.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-white/60">
                              Date:{' '}
                              {format(new Date(importRecord.transactions.transaction_date), 'MMM dd, yyyy')}
                            </p>
                          </div>
                        ) : (
                          <div className="rounded-2xl border border-dashed border-white/30 bg-white/40 px-4 py-3 text-sm shadow-inner shadow-black/5 dark:border-white/10 dark:bg-white/5">
                            <p className="font-semibold">
                              {importRecord.raw_payload?.email_data?.transaction_currency}{' '}
                              {importRecord.raw_payload?.email_data?.transaction_amount}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-white/60">
                              {importRecord.raw_payload?.email_data?.transaction_description}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-white/60">
                              Ledger: {importRecord.raw_payload?.email_data?.ledger_name}
                            </p>
                          </div>
                        )}

                        {importRecord.error_message && (
                          <div className="rounded-2xl border border-rose-300/60 bg-white/80 px-4 py-3 text-sm text-rose-700 shadow-inner shadow-black/5 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
                            <p className="font-semibold">Error</p>
                            <p>{importRecord.error_message}</p>
                            {importRecord.error_code && <p className="text-xs">Code: {importRecord.error_code}</p>}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-shrink-0 flex-wrap gap-2">
                      {importRecord.transaction_id && (
                        <a
                          href="/transactions"
                          className="inline-flex items-center gap-1 rounded-2xl border border-white/20 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:bg-white/5 dark:text-white/70"
                        >
                          View Transaction <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button
                        onClick={() => setSelectedImport(importRecord)}
                        className="rounded-2xl border border-white/20 bg-white/80 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:bg-white/5 dark:text-white/70"
                      >
                        Details
                      </button>
                      <button
                        onClick={() => deleteImport(importRecord.id)}
                        className="inline-flex items-center gap-1 rounded-2xl border border-rose-200/60 bg-white/80 px-4 py-2 text-xs font-semibold text-rose-600 transition hover:border-rose-400 hover:text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {selectedImport && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur">
              <div className="w-full max-w-3xl rounded-3xl border border-white/10 bg-white/95 shadow-2xl shadow-black/40 dark:border-white/5 dark:bg-ledger-slate/95">
                <div className="flex items-center justify-between border-b border-white/10 px-6 py-4 dark:border-white/5">
                  <div>
                    <h2 className="text-xl font-semibold text-slate-900 dark:text-white">Import Details</h2>
                    <p className="text-xs text-slate-500 dark:text-white/60">
                      {format(new Date(selectedImport.created_at), 'MMM dd, yyyy HH:mm:ss')}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedImport(null)}
                    className="rounded-2xl border border-white/20 p-2 text-slate-500 transition hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:text-white/70"
                  >
                    <XCircle className="h-5 w-5" />
                  </button>
                </div>

                <div className="space-y-6 px-6 py-6">
                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-white/60">
                      Raw Payload
                    </h3>
                    <pre className="mt-2 max-h-72 overflow-y-auto rounded-2xl border border-white/10 bg-black/90 p-4 text-xs text-white">
                      {JSON.stringify(selectedImport.raw_payload, null, 2)}
                    </pre>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-white/60">
                      Metadata
                    </h3>
                    <dl className="mt-3 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                      <div className="rounded-2xl border border-white/10 bg-white/70 p-3 text-slate-600 shadow-inner shadow-black/5 dark:border-white/10 dark:bg-white/5 dark:text-white/70">
                        <dt className="text-xs uppercase tracking-wide">Import ID</dt>
                        <dd className="font-mono text-xs">{selectedImport.id}</dd>
                      </div>
                      <div className="rounded-2xl border border-white/10 bg-white/70 p-3 text-slate-600 shadow-inner shadow-black/5 dark:border-white/10 dark:bg-white/5 dark:text-white/70">
                        <dt className="text-xs uppercase tracking-wide">Transaction ID</dt>
                        <dd className="font-mono text-xs">{selectedImport.transaction_id || 'N/A'}</dd>
                      </div>
                      <div className="rounded-2xl border border-white/10 bg-white/70 p-3 text-slate-600 shadow-inner shadow-black/5 dark:border-white/10 dark:bg-white/5 dark:text-white/70">
                        <dt className="text-xs uppercase tracking-wide">Status</dt>
                        <dd className="font-semibold">{getStatusText(selectedImport)}</dd>
                      </div>
                      <div className="rounded-2xl border border-white/10 bg-white/70 p-3 text-slate-600 shadow-inner shadow-black/5 dark:border-white/10 dark:bg-white/5 dark:text-white/70">
                        <dt className="text-xs uppercase tracking-wide">Source</dt>
                        <dd>{selectedImport.source}</dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
