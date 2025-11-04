import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import MainLayout from '../components/Layout/MainLayout';
import IncomeExpenseChart from '../components/Dashboard/IncomeExpenseChart';
import LedgerBalancesChart from '../components/Dashboard/LedgerBalancesChart';
import RecentTransactions from '../components/Dashboard/RecentTransactions';
import LedgersTable from '../components/Dashboard/LedgersTable';
import LedgerCards from '../components/Dashboard/LedgerCards';

interface DashboardStats {
  totalIncome: number;
  totalExpenses: number;
  netWorth: number;
  ledgersCount: number;
  transactionsCount: number;
}

export default function Dashboard() {
  const { profile } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    totalIncome: 0,
    totalExpenses: 0,
    netWorth: 0,
    ledgersCount: 0,
    transactionsCount: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const { data: ledgers } = await supabase
        .from('ledgers')
        .select('id, currency_code, initial_balance')
        .eq('is_archived', false);

      const { data: balances } = await supabase
        .from('ledger_balances')
        .select('balance, ledger_id');

      // Calculate total balance in USD by converting each ledger's balance
      let totalBalanceUSD = 0;
      for (const balance of balances || []) {
        const ledger = ledgers?.find(l => l.id === balance.ledger_id);
        if (ledger) {
          const { data: rateData } = await supabase.rpc('get_exchange_rate', {
            from_curr: ledger.currency_code,
            to_curr: 'USD',
            as_of_date: new Date().toISOString()
          });
          const rate = rateData || 1.0;
          totalBalanceUSD += Number(balance.balance) * rate;
        }
      }

      // Fetch transactions and use amount_usd for accurate multi-currency calculations
      const { data: transactions } = await supabase
        .from('transactions')
        .select('amount_usd');

      let totalIncome = 0;
      let totalExpenses = 0;

      transactions?.forEach((t) => {
        const amountUSD = Number(t.amount_usd || 0);
        if (amountUSD > 0) {
          totalIncome += amountUSD;
        } else if (amountUSD < 0) {
          totalExpenses += Math.abs(amountUSD);
        }
      });

      setStats({
        totalIncome,
        totalExpenses,
        netWorth: totalBalanceUSD,
        ledgersCount: ledgers?.length || 0,
        transactionsCount: transactions?.length || 0,
      });
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout
      pageTitle="Dashboard"
      pageSubtitle={`Welcome back, ${profile?.full_name || 'User'}!`}
    >
      <div className="space-y-3 md:space-y-6">
        <div className="hidden md:block">
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="mt-2 text-gray-600">Welcome back, {profile?.full_name || 'User'}!</p>
        </div>

        <div className="md:hidden">
          <LedgerCards />
        </div>
        <div className="hidden md:block">
          <LedgersTable />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6">
          <IncomeExpenseChart />
          <LedgerBalancesChart />
        </div>

        <div className="hidden md:block">
          <RecentTransactions />
        </div>
      </div>
    </MainLayout>
  );
}
