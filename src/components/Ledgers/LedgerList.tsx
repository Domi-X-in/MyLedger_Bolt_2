import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { Wallet, Plus, CreditCard as Edit, Archive, Users, Trash2, Share2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';

type Ledger = Database['public']['Tables']['ledgers']['Row'];
type LedgerBalance = Database['public']['Tables']['ledger_balances']['Row'];

interface LedgerWithBalance extends Ledger {
  balance: number;
}

interface LedgerListProps {
  onEdit: (ledger: Ledger) => void;
  onNew: () => void;
  onShare: (ledger: Ledger) => void;
}

export default function LedgerList({ onEdit, onNew, onShare }: LedgerListProps) {
  const [ledgers, setLedgers] = useState<LedgerWithBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => {
    fetchLedgers();
  }, [showArchived]);

  const fetchLedgers = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        setLedgers([]);
        setLoading(false);
        return;
      }

      const { data: ownedLedgers, error: ownedError } = await supabase
        .from('ledgers')
        .select('*')
        .eq('owner_id', user.id)
        .eq('is_archived', showArchived);

      if (ownedError) throw ownedError;

      const { data: sharedPermissions, error: sharedError } = await supabase
        .from('ledger_permissions')
        .select('ledger_id')
        .eq('user_id', user.id);

      if (sharedError) throw sharedError;

      const sharedLedgerIds = sharedPermissions?.map(p => p.ledger_id) || [];
      let sharedLedgers: any[] = [];

      if (sharedLedgerIds.length > 0) {
        const { data: sharedLedgersData, error: sharedLedgersError } = await supabase
          .from('ledgers')
          .select('*')
          .in('id', sharedLedgerIds)
          .eq('is_archived', showArchived);

        if (sharedLedgersError) throw sharedLedgersError;
        sharedLedgers = sharedLedgersData || [];
      }

      const allLedgers = [...(ownedLedgers || []), ...sharedLedgers];
      const uniqueLedgers = allLedgers.filter((ledger, index, self) =>
        index === self.findIndex((l) => l.id === ledger.id)
      );

      const ledgersData = uniqueLedgers;

      const ledgerIds = ledgersData?.map(l => l.id) || [];
      const { data: balancesData } = await supabase
        .from('ledger_balances')
        .select('*')
        .in('ledger_id', ledgerIds);

      const ledgersWithBalances = ledgersData?.map(ledger => {
        const balance = balancesData?.find(b => b.ledger_id === ledger.id);
        return {
          ...ledger,
          balance: Number(balance?.balance || 0),
        };
      }) || [];

      setLedgers(ledgersWithBalances);
    } catch (error: any) {
      toast.error('Failed to load ledgers');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleArchive = async (ledger: Ledger) => {
    if (!confirm(`Are you sure you want to ${ledger.is_archived ? 'restore' : 'archive'} "${ledger.name}"?`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('ledgers')
        .update({ is_archived: !ledger.is_archived })
        .eq('id', ledger.id);

      if (error) throw error;

      toast.success(`Ledger ${ledger.is_archived ? 'restored' : 'archived'} successfully`);
      fetchLedgers();
    } catch (error: any) {
      toast.error('Failed to update ledger');
      console.error(error);
    }
  };

  const handleDelete = async (ledger: Ledger) => {
    if (!confirm(`Are you sure you want to permanently delete "${ledger.name}"? This cannot be undone.`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('ledgers')
        .delete()
        .eq('id', ledger.id);

      if (error) throw error;

      toast.success('Ledger deleted successfully');
      fetchLedgers();
    } catch (error: any) {
      toast.error('Failed to delete ledger. It may have associated transactions.');
      console.error(error);
    }
  };

  if (loading) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/80 px-6 py-12 text-center text-slate-500 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/80 dark:text-white/70">
        Syncing ledgers...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-white/10 bg-white/75 px-5 py-4 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-white/5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-ledger-purple">Ledger visibility</p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {showArchived ? 'Viewing archived ledgers' : 'Viewing active ledgers'}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
            <button
              onClick={() => setShowArchived(!showArchived)}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/70 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:bg-white/5 dark:text-white/80 dark:hover:text-ledger-purple"
            >
              {showArchived ? 'Show active ledgers' : 'Show archived ledgers'}
            </button>
            <button
              onClick={onNew}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-ledger-accent px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:opacity-90"
            >
              <Plus size={16} />
              New Ledger
            </button>
          </div>
        </div>
      </div>

      {ledgers.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-ledger-purple/40 bg-white/90 p-10 text-center text-slate-600 shadow-inner shadow-black/5 dark:border-white/20 dark:bg-ledger-slate/70 dark:text-white/70">
          <Wallet className="mx-auto mb-4 h-16 w-16 text-ledger-purple" />
          <h3 className="mb-2 text-xl font-semibold text-slate-900 dark:text-white">
            {showArchived ? 'No archived ledgers' : 'No ledgers yet'}
          </h3>
          <p className="mb-6 text-sm">
            {showArchived
              ? 'You have no archived ledgers.'
              : 'Create your first ledger to start tracking your finances.'}
          </p>
          {!showArchived && (
            <button
              onClick={onNew}
              className="inline-flex items-center gap-2 rounded-2xl bg-ledger-accent px-5 py-3 text-sm font-semibold text-white shadow-glow transition hover:opacity-90"
            >
              <Plus className="h-5 w-5" />
              Create Ledger
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {ledgers.map((ledger) => (
            <div
              key={ledger.id}
              className={`rounded-3xl border border-white/10 bg-white/95 p-6 text-slate-900 shadow-inner shadow-black/5 transition hover:-translate-y-0.5 hover:shadow-black/10 dark:border-white/5 dark:bg-ledger-slate/80 dark:text-white ${ledger.is_archived ? 'opacity-75' : ''
                }`}
            >
              <div className="flex items-start justify-between mb-4">
                <Link
                  to={`/transactions?ledger=${ledger.id}`}
                  className="flex items-center group cursor-pointer"
                >
                  <div
                    className={`rounded-2xl p-3 transition-colors ${ledger.is_archived ? 'bg-slate-200/60 text-slate-500' : 'bg-ledger-purple/10 text-ledger-purple group-hover:bg-ledger-purple/20'
                      }`}
                  >
                    <Wallet className="h-5 w-5" />
                  </div>
                  <div className="ml-4">
                    <h3 className="text-lg font-semibold group-hover:text-ledger-purple transition-colors">{ledger.name}</h3>
                    <p className="text-sm text-slate-500">{ledger.ledger_type}</p>
                  </div>
                </Link>
              </div>

              {ledger.description && (
                <p className="mb-4 line-clamp-2 text-sm text-slate-500">{ledger.description}</p>
              )}

              <div className="mb-4">
                <div className="text-xs uppercase tracking-[0.2em] text-slate-500">Current balance</div>
                <div
                  className={`mt-1 text-3xl font-semibold ${ledger.balance >= 0 ? 'text-income-500' : 'text-expense-500'
                    }`}
                >
                  ${Math.abs(ledger.balance).toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </div>
                <p className="text-xs text-slate-500">{ledger.currency_code}</p>
              </div>

              <div className="flex items-center justify-between border-t border-white/10 pt-4 text-sm">
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => onEdit(ledger)}
                    className="rounded-2xl border border-white/20 p-2 text-slate-500 transition hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:text-white/70"
                    title="Edit"
                  >
                    <Edit className="h-4 w-4" />
                  </button>
                  {!showArchived && (
                    <button
                      onClick={() => onShare(ledger)}
                      className="rounded-2xl border border-white/20 p-2 text-slate-500 transition hover:border-blue-500 hover:text-blue-500 dark:border-white/10 dark:text-white/70"
                      title="Share"
                    >
                      <Share2 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    onClick={() => handleArchive(ledger)}
                    className="rounded-2xl border border-white/20 p-2 text-slate-500 transition hover:border-amber-500 hover:text-amber-500 dark:border-white/10 dark:text-white/70"
                    title={ledger.is_archived ? 'Restore' : 'Archive'}
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                  {showArchived && (
                    <button
                      onClick={() => handleDelete(ledger)}
                      className="rounded-2xl border border-white/20 p-2 text-slate-500 transition hover:border-red-500 hover:text-red-500 dark:border-white/10 dark:text-white/70"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  {ledger.is_shared && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-ledger-purple/10 px-2 py-1 text-ledger-purple">
                      <Users className="h-3.5 w-3.5" />
                      Shared
                    </span>
                  )}
                  {ledger.is_archived && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/60 px-2 py-1 text-slate-600 dark:bg-white/10 dark:text-white/70">
                      <Archive className="h-3.5 w-3.5" />
                      Archived
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
