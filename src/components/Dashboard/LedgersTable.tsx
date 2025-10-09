import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { Wallet, Users, Plus, DollarSign, HandCoins } from 'lucide-react';
import { Link } from 'react-router-dom';

type Ledger = Database['public']['Tables']['ledgers']['Row'];

interface LedgerWithBalance extends Ledger {
  balance: number;
  is_owner: boolean;
  balance_usd?: number;
  currency_symbol?: string;
}

export default function LedgersTable() {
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

      // Fetch all ledger balances the user can access
      const { data: balances, error: balancesError } = await supabase
        .from('ledger_balances')
        .select('ledger_id, balance');

      if (balancesError) throw balancesError;

      // Create a map of ledger_id to balance for quick lookup
      const balanceMap = new Map<string, number>();
      (balances || []).forEach((b: any) => {
        balanceMap.set(b.ledger_id, Number(b.balance));
      });

      // Fetch currencies for symbol lookup
      const { data: currencies } = await supabase
        .from('currencies')
        .select('code, symbol');

      const currencyMap = new Map<string, string>();
      (currencies || []).forEach((c: any) => {
        currencyMap.set(c.code, c.symbol);
      });

      // Fetch exchange rates for conversion
      const { data: exchangeRates } = await supabase
        .from('exchange_rates')
        .select('from_currency, to_currency, rate, effective_date')
        .eq('to_currency', 'USD')
        .order('effective_date', { ascending: false });

      // Get the latest rate for each currency
      const rateMap = new Map<string, number>();
      (exchangeRates || []).forEach((r: any) => {
        if (!rateMap.has(r.from_currency)) {
          rateMap.set(r.from_currency, Number(r.rate));
        }
      });

      if (isAdmin) {
        // Admin: fetch all ledgers
        const { data: allLedgers, error: allLedgersError } = await supabase
          .from('ledgers')
          .select('*')
          .eq('is_archived', false);

        if (allLedgersError) throw allLedgersError;

        const ledgersWithBalance: LedgerWithBalance[] = (allLedgers || []).map((ledger: any) => {
          const balance = balanceMap.get(ledger.id) || 0;
          const currencyCode = ledger.currency_code || 'USD';
          const rate = rateMap.get(currencyCode) || 1;
          const balanceUsd = balance * rate;

          return {
            ...ledger,
            balance,
            is_owner: ledger.owner_id === user.id,
            balance_usd: balanceUsd,
            currency_symbol: currencyMap.get(currencyCode) || '$',
          };
        });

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

        const ownedLedgersWithBalance: LedgerWithBalance[] = (ownedLedgers || []).map((ledger: any) => {
          const balance = balanceMap.get(ledger.id) || 0;
          const currencyCode = ledger.currency_code || 'USD';
          const rate = rateMap.get(currencyCode) || 1;
          const balanceUsd = balance * rate;

          return {
            ...ledger,
            balance,
            is_owner: true,
            balance_usd: balanceUsd,
            currency_symbol: currencyMap.get(currencyCode) || '$',
          };
        });

        const sharedLedgersWithBalance: LedgerWithBalance[] = (sharedPermissions || [])
          .filter((item: any) => item.ledger && !item.ledger.is_archived)
          .map((item: any) => {
            const balance = balanceMap.get(item.ledger.id) || 0;
            const currencyCode = item.ledger.currency_code || 'USD';
            const rate = rateMap.get(currencyCode) || 1;
            const balanceUsd = balance * rate;

            return {
              ...item.ledger,
              balance,
              is_owner: false,
              balance_usd: balanceUsd,
              currency_symbol: currencyMap.get(currencyCode) || '$',
            };
          });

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
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Your Ledgers</h2>
        </div>
        <div className="p-8 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
          <p className="text-gray-600 mt-4">Loading ledgers...</p>
        </div>
      </div>
    );
  }

  if (ledgers.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Your Ledgers</h2>
        </div>
        <div className="p-8 text-center text-gray-500">
          <Wallet className="h-12 w-12 text-gray-400 mx-auto mb-3" />
          <p>No ledgers found</p>
          <Link
            to="/ledgers"
            className="text-primary-600 hover:text-primary-700 font-medium mt-2 inline-block"
          >
            Create your first ledger
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow overflow-hidden">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Your Ledgers</h2>
          <Link
            to="/ledgers"
            className="text-sm text-primary-600 hover:text-primary-700 font-medium"
          >
            View all
          </Link>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Ledger Name
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Balance (Local)
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Balance (USD)
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Access
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {ledgers.map((ledger) => {
              const balance = Number(ledger.balance);
              const balanceUsd = Number(ledger.balance_usd || balance);
              const isPositive = balance >= 0;
              const isPositiveUsd = balanceUsd >= 0;
              const currencySymbol = ledger.currency_symbol || '$';
              const currencyCode = ledger.currency_code || 'USD';
              const isUSD = currencyCode === 'USD';

              return (
                <tr key={ledger.id} className="hover:bg-gray-50 transition">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <Link
                      to={`/transactions?ledger=${ledger.id}`}
                      className="flex items-center gap-2 hover:text-primary-600 transition"
                    >
                      <Wallet className="h-5 w-5 text-gray-400" />
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {ledger.name}
                        </div>
                        {ledger.description && (
                          <div className="text-xs text-gray-500">
                            {ledger.description}
                          </div>
                        )}
                      </div>
                    </Link>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    <div className="flex flex-col items-end">
                      <span
                        className={`text-sm font-semibold ${
                          isPositive ? 'text-income-600' : 'text-expense-600'
                        }`}
                      >
                        {currencySymbol}{Math.abs(balance).toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                      <span className="text-xs text-gray-500 font-medium">
                        {currencyCode}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    {isUSD ? (
                      <span className="text-xs text-gray-400 italic">Same as local</span>
                    ) : (
                      <span
                        className={`text-sm font-semibold ${
                          isPositiveUsd ? 'text-income-600' : 'text-expense-600'
                        }`}
                      >
                        ${Math.abs(balanceUsd).toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-center">
                    {ledger.is_owner ? (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-800">
                        Owner
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                        <Users className="h-3 w-3 mr-1" />
                        Shared
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center justify-center gap-2">
                      <Link
                        to={`/transactions/new?ledger=${ledger.id}`}
                        className="p-1.5 rounded-lg text-gray-600 hover:bg-primary-100 hover:text-primary-600 transition"
                        title="Add Transaction"
                      >
                        <Plus className="h-4 w-4" />
                      </Link>
                      <Link
                        to={`/loans/payment?ledger=${ledger.id}`}
                        className="p-1.5 rounded-lg text-gray-600 hover:bg-income-100 hover:text-income-600 transition"
                        title="Make Loan Payment"
                      >
                        <DollarSign className="h-4 w-4" />
                      </Link>
                      <Link
                        to={`/loans/request?ledger=${ledger.id}`}
                        className="p-1.5 rounded-lg text-gray-600 hover:bg-expense-100 hover:text-expense-600 transition"
                        title="Request Loan"
                      >
                        <HandCoins className="h-4 w-4" />
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
