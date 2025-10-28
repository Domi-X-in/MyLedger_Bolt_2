import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { ArrowUpCircle, ArrowDownCircle } from 'lucide-react';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';

type Transaction = Database['public']['Tables']['transactions']['Row'] & {
  ledger: { name: string };
};

export default function RecentTransactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRecentTransactions();
  }, []);

  const fetchRecentTransactions = async () => {
    try {
      setLoading(true);

      const { data, error } = await supabase
        .from('transactions')
        .select(`
          *,
          ledger:ledger_id(name)
        `)
        .order('transaction_date', { ascending: false })
        .limit(5);

      if (error) throw error;
      if (data) {
        const validTransactions = data.filter((t: any) => t.ledger && t.ledger.name);
        setTransactions(validTransactions as any);
      }
    } catch (error) {
      console.error('Error fetching recent transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Transactions</h2>
        <div className="text-center py-8">
          <p className="text-gray-600">Loading transactions...</p>
        </div>
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Transactions</h2>
        <div className="text-center py-8 text-gray-500">
          <p>No transactions yet</p>
          <Link
            to="/transactions"
            className="text-primary-600 hover:text-primary-700 font-medium mt-2 inline-block"
          >
            View all transactions
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-900">Recent Transactions</h2>
        <Link
          to="/transactions"
          className="text-sm text-primary-600 hover:text-primary-700 font-medium"
        >
          View all
        </Link>
      </div>

      <div className="space-y-3">
        {transactions.map((transaction) => {
          const isIncome = transaction.amount > 0;
          const amount = Math.abs(Number(transaction.amount));

          return (
            <div
              key={transaction.id}
              className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`p-2 rounded-full ${
                    isIncome ? 'bg-income-100' : 'bg-expense-100'
                  }`}
                >
                  {isIncome ? (
                    <ArrowUpCircle className="h-5 w-5 text-income-600" />
                  ) : (
                    <ArrowDownCircle className="h-5 w-5 text-expense-600" />
                  )}
                </div>
                <div>
                  <p className="font-medium text-gray-900">{transaction.description}</p>
                  <p className="text-sm text-gray-600">{transaction.ledger?.name || 'Unknown Ledger'}</p>
                </div>
              </div>

              <div className="text-right">
                <p
                  className={`font-semibold ${
                    isIncome ? 'text-income-600' : 'text-expense-600'
                  }`}
                >
                  {isIncome ? '+' : '-'}$
                  {amount.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
                <div className="text-sm text-gray-600">
                  <div>{format(new Date(transaction.transaction_date), 'MMM dd')}</div>
                  <div className="text-xs text-gray-500">{format(new Date(transaction.transaction_date), 'h:mm a')}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
