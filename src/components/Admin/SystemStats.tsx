import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Users, BookOpen, ArrowRightLeft, DollarSign } from 'lucide-react';
import toast from 'react-hot-toast';

interface Stats {
  totalUsers: number;
  totalLedgers: number;
  totalTransactions: number;
  totalLoanRequests: number;
}

export default function SystemStats() {
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0,
    totalLedgers: 0,
    totalTransactions: 0,
    totalLoanRequests: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      setLoading(true);

      const [usersRes, ledgersRes, transactionsRes, loansRes] = await Promise.all([
        supabase.from('users').select('id', { count: 'exact', head: true }),
        supabase.from('ledgers').select('id', { count: 'exact', head: true }),
        supabase.from('transactions').select('id', { count: 'exact', head: true }),
        supabase.from('loan_requests').select('id', { count: 'exact', head: true }),
      ]);

      setStats({
        totalUsers: usersRes.count || 0,
        totalLedgers: ledgersRes.count || 0,
        totalTransactions: transactionsRes.count || 0,
        totalLoanRequests: loansRes.count || 0,
      });
    } catch (error: any) {
      toast.error('Failed to load system stats');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: 'Total Users',
      value: stats.totalUsers,
      icon: Users,
      color: 'bg-blue-500',
    },
    {
      title: 'Total Ledgers',
      value: stats.totalLedgers,
      icon: BookOpen,
      color: 'bg-green-500',
    },
    {
      title: 'Total Transactions',
      value: stats.totalTransactions,
      icon: ArrowRightLeft,
      color: 'bg-orange-500',
    },
    {
      title: 'Loan Requests',
      value: stats.totalLoanRequests,
      icon: DollarSign,
      color: 'bg-purple-500',
    },
  ];

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-8 text-center">
        <p className="text-gray-600">Loading statistics...</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {statCards.map((stat) => {
        const Icon = stat.icon;
        return (
          <div key={stat.title} className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <div className={`${stat.color} p-3 rounded-lg`}>
                <Icon className="h-6 w-6 text-white" />
              </div>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-1">{stat.value.toLocaleString()}</h3>
            <p className="text-sm text-gray-600">{stat.title}</p>
          </div>
        );
      })}
    </div>
  );
}
