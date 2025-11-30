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
      accent: 'from-ledger-purple/80 via-ledger-accent/80 to-ledger-accent',
      hint: 'Active collaborators',
    },
    {
      title: 'Ledgers Online',
      value: stats.totalLedgers,
      icon: BookOpen,
      accent: 'from-emerald-400 via-emerald-500 to-emerald-600',
      hint: 'Tracked books',
    },
    {
      title: 'Transactions Logged',
      value: stats.totalTransactions,
      icon: ArrowRightLeft,
      accent: 'from-blue-400 via-blue-500 to-blue-600',
      hint: 'Historical entries',
    },
    {
      title: 'Loan Requests',
      value: stats.totalLoanRequests,
      icon: DollarSign,
      accent: 'from-orange-400 via-orange-500 to-orange-600',
      hint: 'Awaiting review',
    },
  ];

  if (loading) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/80 px-6 py-12 text-center text-slate-500 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/80 dark:text-white/70">
        <p className="text-sm uppercase tracking-[0.3em] text-ledger-purple">Syncing metrics</p>
        <p className="mt-2 text-base">Loading statistics...</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {statCards.map((stat) => {
        const Icon = stat.icon;
        return (
          <div
            key={stat.title}
            className="rounded-3xl border border-white/10 bg-white/90 px-6 py-5 text-slate-900 shadow-inner shadow-black/5 transition hover:-translate-y-0.5 hover:shadow-black/10 dark:border-white/5 dark:bg-ledger-slate/80 dark:text-white"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-slate-500 dark:text-white/60">{stat.hint}</p>
                <h3 className="mt-2 text-3xl font-semibold">{stat.value.toLocaleString()}</h3>
                <p className="text-sm text-slate-500 dark:text-white/60">{stat.title}</p>
              </div>
              <div className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${stat.accent} text-white shadow-glow`}>
                <Icon className="h-6 w-6" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
