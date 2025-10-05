import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import MainLayout from '../components/Layout/MainLayout';
import { Wallet, TrendingUp, TrendingDown, DollarSign, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';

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

      setStats({
        totalIncome: 0,
        totalExpenses: 0,
        netWorth: totalBalance,
        ledgersCount: ledgers?.length || 0,
        transactionsCount: 0,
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
    <MainLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
            <p className="mt-2 text-gray-600">Welcome back, {profile?.full_name || 'User'}!</p>
          </div>
          <div className="mt-4 md:mt-0">
            <Link
              to="/transactions/new"
              className="inline-flex items-center px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition"
            >
              <Plus className="h-5 w-5 mr-2" />
              Add Transaction
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-primary-100">
                <DollarSign className="h-6 w-6 text-primary-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Net Worth</p>
                <p className="text-2xl font-bold text-gray-900">
                  ${stats.netWorth.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-income-100">
                <TrendingUp className="h-6 w-6 text-income-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Income</p>
                <p className="text-2xl font-bold text-income-600">
                  ${stats.totalIncome.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-expense-100">
                <TrendingDown className="h-6 w-6 text-expense-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Expenses</p>
                <p className="text-2xl font-bold text-expense-600">
                  ${stats.totalExpenses.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-gray-100">
                <Wallet className="h-6 w-6 text-gray-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Active Ledgers</p>
                <p className="text-2xl font-bold text-gray-900">{stats.ledgersCount}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Transactions</h2>
            <div className="text-center py-8 text-gray-500">
              <p>No transactions yet</p>
              <Link to="/transactions/new" className="text-primary-600 hover:text-primary-700 font-medium mt-2 inline-block">
                Create your first transaction
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
            <div className="space-y-3">
              <Link
                to="/ledgers/new"
                className="block p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-primary-500 hover:bg-primary-50 transition"
              >
                <h3 className="font-semibold text-gray-900">Create New Ledger</h3>
                <p className="text-sm text-gray-600 mt-1">Organize your finances with a new ledger</p>
              </Link>
              <Link
                to="/transactions/new"
                className="block p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-primary-500 hover:bg-primary-50 transition"
              >
                <h3 className="font-semibold text-gray-900">Add Transaction</h3>
                <p className="text-sm text-gray-600 mt-1">Record a new income or expense</p>
              </Link>
              <Link
                to="/loans/new"
                className="block p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-primary-500 hover:bg-primary-50 transition"
              >
                <h3 className="font-semibold text-gray-900">Request Loan</h3>
                <p className="text-sm text-gray-600 mt-1">Create a loan request between ledgers</p>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
