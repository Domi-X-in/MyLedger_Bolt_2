import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import MainLayout from '../components/Layout/MainLayout';
import IncomeExpenseChart from '../components/Dashboard/IncomeExpenseChart';
import LedgerBalancesChart from '../components/Dashboard/LedgerBalancesChart';
import RecentTransactions from '../components/Dashboard/RecentTransactions';
import LedgersTable from '../components/Dashboard/LedgersTable';
import LedgerCards from '../components/Dashboard/LedgerCards';
import { Wallet, TrendingUp, TrendingDown, DollarSign } from 'lucide-react';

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
        .select('id')
        .eq('is_archived', false);

      const { data: balances } = await supabase
        .from('ledger_balances')
        .select('balance');

      const totalBalance = balances?.reduce((sum, b) => sum + Number(b.balance), 0) || 0;

      // Fetch transactions with their types to calculate income and expenses
      const { data: transactions } = await supabase
        .from('transactions')
        .select(`
          amount,
          transaction_types!inner (
            balance_effect
          )
        `);

      let totalIncome = 0;
      let totalExpenses = 0;

      transactions?.forEach((t) => {
        const effect = (t.transaction_types as any)?.balance_effect;
        if (effect === 'add') {
          totalIncome += Number(t.amount);
        } else if (effect === 'subtract') {
          totalExpenses += Number(t.amount);
        }
      });

      setStats({
        totalIncome,
        totalExpenses,
        netWorth: totalBalance,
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

        <div className="grid grid-cols-4 gap-2 md:grid-cols-2 lg:grid-cols-4 md:gap-6">
          <div className="bg-white rounded-lg shadow p-3 md:p-6">
            <div className="flex flex-col items-center md:flex-row md:items-center">
              <div className="p-2 md:p-3 rounded-full bg-primary-100">
                <DollarSign className="h-4 w-4 md:h-6 md:w-6 text-primary-600" />
              </div>
              <div className="mt-2 md:mt-0 md:ml-4 text-center md:text-left">
                <p className="text-xs md:text-sm font-medium text-gray-600">Net Worth</p>
                <p className="text-sm md:text-2xl font-bold text-gray-900">
                  ${stats.netWorth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-3 md:p-6">
            <div className="flex flex-col items-center md:flex-row md:items-center">
              <div className="p-2 md:p-3 rounded-full bg-income-100">
                <TrendingUp className="h-4 w-4 md:h-6 md:w-6 text-income-600" />
              </div>
              <div className="mt-2 md:mt-0 md:ml-4 text-center md:text-left">
                <p className="text-xs md:text-sm font-medium text-gray-600">Total Income</p>
                <p className="text-sm md:text-2xl font-bold text-income-600">
                  ${stats.totalIncome.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-3 md:p-6">
            <div className="flex flex-col items-center md:flex-row md:items-center">
              <div className="p-2 md:p-3 rounded-full bg-expense-100">
                <TrendingDown className="h-4 w-4 md:h-6 md:w-6 text-expense-600" />
              </div>
              <div className="mt-2 md:mt-0 md:ml-4 text-center md:text-left">
                <p className="text-xs md:text-sm font-medium text-gray-600">Total Expenses</p>
                <p className="text-sm md:text-2xl font-bold text-expense-600">
                  ${stats.totalExpenses.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-3 md:p-6">
            <div className="flex flex-col items-center md:flex-row md:items-center">
              <div className="p-2 md:p-3 rounded-full bg-gray-100">
                <Wallet className="h-4 w-4 md:h-6 md:w-6 text-gray-600" />
              </div>
              <div className="mt-2 md:mt-0 md:ml-4 text-center md:text-left">
                <p className="text-xs md:text-sm font-medium text-gray-600">Active Ledgers</p>
                <p className="text-sm md:text-2xl font-bold text-gray-900">{stats.ledgersCount}</p>
              </div>
            </div>
          </div>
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
