import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { Wallet, Plus, CreditCard as Edit, Archive, Users, Eye, Trash2, Share2 } from 'lucide-react';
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
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowArchived(!showArchived)}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              showArchived
                ? 'bg-gray-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            {showArchived ? 'Show Active' : 'Show Archived'}
          </button>
        </div>
        <button
          onClick={onNew}
          className="inline-flex items-center px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition"
        >
          <Plus className="h-5 w-5 mr-2" />
          New Ledger
        </button>
      </div>

      {ledgers.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <Wallet className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            {showArchived ? 'No archived ledgers' : 'No ledgers yet'}
          </h3>
          <p className="text-gray-600 mb-6">
            {showArchived
              ? 'You have no archived ledgers.'
              : 'Create your first ledger to start tracking your finances.'}
          </p>
          {!showArchived && (
            <button
              onClick={onNew}
              className="inline-flex items-center px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition"
            >
              <Plus className="h-5 w-5 mr-2" />
              Create Ledger
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {ledgers.map((ledger) => (
            <div
              key={ledger.id}
              className={`bg-white rounded-lg shadow hover:shadow-lg transition p-6 ${
                ledger.is_archived ? 'opacity-75' : ''
              }`}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center">
                  <div className={`p-3 rounded-full ${
                    ledger.is_archived ? 'bg-gray-100' : 'bg-primary-100'
                  }`}>
                    <Wallet className={`h-6 w-6 ${
                      ledger.is_archived ? 'text-gray-600' : 'text-primary-600'
                    }`} />
                  </div>
                  <div className="ml-4">
                    <h3 className="text-lg font-semibold text-gray-900">{ledger.name}</h3>
                    <p className="text-sm text-gray-500">{ledger.ledger_type}</p>
                  </div>
                </div>
              </div>

              {ledger.description && (
                <p className="text-sm text-gray-600 mb-4 line-clamp-2">{ledger.description}</p>
              )}

              <div className="mb-4">
                <div className="text-sm text-gray-600">Current Balance</div>
                <div className={`text-2xl font-bold ${
                  ledger.balance >= 0 ? 'text-income-600' : 'text-expense-600'
                }`}>
                  ${Math.abs(ledger.balance).toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                <div className="flex gap-2">
                  <button
                    onClick={() => onEdit(ledger)}
                    className="p-2 text-gray-600 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition"
                    title="Edit"
                  >
                    <Edit className="h-4 w-4" />
                  </button>
                  {!showArchived && (
                    <button
                      onClick={() => onShare(ledger)}
                      className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                      title="Share"
                    >
                      <Share2 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    onClick={() => handleArchive(ledger)}
                    className="p-2 text-gray-600 hover:text-warning-600 hover:bg-warning-50 rounded-lg transition"
                    title={ledger.is_archived ? 'Restore' : 'Archive'}
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                  {showArchived && (
                    <button
                      onClick={() => handleDelete(ledger)}
                      className="p-2 text-gray-600 hover:text-expense-600 hover:bg-expense-50 rounded-lg transition"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1 text-sm text-gray-500">
                  {ledger.is_shared && (
                    <Users className="h-4 w-4" title="Shared ledger" />
                  )}
                  {ledger.is_archived && (
                    <Archive className="h-4 w-4" title="Archived" />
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
