import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { Wallet, Users, Plus, DollarSign, HandCoins } from 'lucide-react';
import { Link } from 'react-router-dom';

type Ledger = Database['public']['Tables']['ledgers']['Row'];

interface LedgerWithBalance extends Ledger {
  balance: number;
  is_owner: boolean;
  currency_code: string;
}

export default function LedgerCards() {
  const [ledgers, setLedgers] = useState<LedgerWithBalance[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLedgers();
  }, []);

  const fetchLedgers = async () => {
    try {
      setLoading(true);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Check if user is admin
      const { data: userProfile } = await supabase
        .from('users')
        .select('is_admin')
        .eq('id', user.id)
        .maybeSingle();

      const isAdmin = userProfile?.is_admin || false;

      const { data: balances, error: balancesError } = await supabase
        .from('ledger_balances')
        .select('ledger_id, balance');

      if (balancesError) throw balancesError;

      const balanceMap = new Map<string, number>();
      (balances || []).forEach((b: any) => {
        balanceMap.set(b.ledger_id, Number(b.balance));
      });

      if (isAdmin) {
        // Admin: fetch all ledgers
        const { data: allLedgers, error: allLedgersError } = await supabase
          .from('ledgers')
          .select('*')
          .eq('is_archived', false);

        if (allLedgersError) throw allLedgersError;

        const ledgersWithBalance: LedgerWithBalance[] = (allLedgers || []).map((ledger: any) => ({
          ...ledger,
          balance: balanceMap.get(ledger.id) || 0,
          is_owner: ledger.owner_id === user.id,
        }));

        ledgersWithBalance.sort((a, b) => a.name.localeCompare(b.name));
        setLedgers(ledgersWithBalance);
      } else {
        // Non-admin: fetch owned and shared ledgers
        const { data: ownedLedgers, error: ownedError } = await supabase
          .from('ledgers')
          .select('*')
          .eq('is_archived', false)
          .eq('owner_id', user.id);

        if (ownedError) throw ownedError;

        const { data: sharedPermissions, error: sharedError } = await supabase
          .from('ledger_permissions')
          .select('ledger:ledger_id(*)')
          .eq('user_id', user.id);

        if (sharedError) throw sharedError;

        const ownedLedgersWithBalance: LedgerWithBalance[] = (ownedLedgers || []).map((ledger: any) => ({
          ...ledger,
          balance: balanceMap.get(ledger.id) || 0,
          is_owner: true,
        }));

        const sharedLedgersWithBalance: LedgerWithBalance[] = (sharedPermissions || [])
          .filter((item: any) => item.ledger && !item.ledger.is_archived)
          .map((item: any) => ({
            ...item.ledger,
            balance: balanceMap.get(item.ledger.id) || 0,
            is_owner: false,
          }));

        const allLedgers = [...ownedLedgersWithBalance, ...sharedLedgersWithBalance];
        allLedgers.sort((a, b) => a.name.localeCompare(b.name));
        setLedgers(allLedgers);
      }
    } catch (error) {
      console.error('Error fetching ledgers:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-gray-900">Your Ledgers</h2>
        </div>
        <div className="py-8 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
          <p className="text-gray-600 mt-4 text-sm">Loading ledgers...</p>
        </div>
      </div>
    );
  }

  if (ledgers.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-gray-900">Your Ledgers</h2>
        </div>
        <div className="py-8 text-center text-gray-500">
          <Wallet className="h-10 w-10 text-gray-400 mx-auto mb-3" />
          <p className="text-sm">No ledgers found</p>
          <Link
            to="/ledgers"
            className="text-primary-600 hover:text-primary-700 font-medium mt-2 inline-block text-sm"
          >
            Create your first ledger
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-semibold text-gray-900">Your Ledgers</h2>
        <Link
          to="/ledgers"
          className="text-sm text-primary-600 hover:text-primary-700 font-medium"
        >
          View all
        </Link>
      </div>

      <div className="space-y-3">
        {ledgers.map((ledger) => {
          const balance = Number(ledger.balance);
          const isPositive = balance >= 0;

          return (
            <div
              key={ledger.id}
              className="border border-gray-200 rounded-lg p-3 hover:border-primary-300 hover:shadow-sm transition"
            >
              <Link to={`/transactions?ledger=${ledger.id}`}>
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <Wallet className="h-4 w-4 text-gray-400 flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-gray-900 truncate">
                        {ledger.name}
                      </div>
                      {ledger.description && (
                        <div className="text-xs text-gray-500 truncate">
                          {ledger.description}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                    {ledger.is_owner ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-800">
                        Owner
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                        <Users className="h-3 w-3 mr-1" />
                        Shared
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span
                    className={`text-base font-semibold ${
                      isPositive ? 'text-income-600' : 'text-expense-600'
                    }`}
                  >
                    {Math.abs(balance).toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })} {ledger.currency_code}
                  </span>

                  <div className="flex items-center gap-1">
                    <Link
                      to={`/transactions/new?ledger=${ledger.id}`}
                      className="p-1.5 rounded-lg text-gray-600 hover:bg-primary-100 hover:text-primary-600 transition"
                      title="Add Transaction"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Plus className="h-4 w-4" />
                    </Link>
                    <Link
                      to={`/loans/payment?ledger=${ledger.id}`}
                      className="p-1.5 rounded-lg text-gray-600 hover:bg-income-100 hover:text-income-600 transition"
                      title="Make Loan Payment"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <DollarSign className="h-4 w-4" />
                    </Link>
                    <Link
                      to={`/loans/request?ledger=${ledger.id}`}
                      className="p-1.5 rounded-lg text-gray-600 hover:bg-expense-100 hover:text-expense-600 transition"
                      title="Request Loan"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <HandCoins className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
