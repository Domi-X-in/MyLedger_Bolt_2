import { useEffect, useState } from 'react';
import { Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { supabase } from '../../lib/supabase';

ChartJS.register(ArcElement, Tooltip, Legend);

interface LedgerBalance {
  name: string;
  balance: number;
}

export default function LedgerBalancesChart() {
  const [data, setData] = useState<LedgerBalance[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLedgerBalances();
  }, []);

  const fetchLedgerBalances = async () => {
    try {
      setLoading(true);

      const { data: balances } = await supabase
        .from('ledger_balances')
        .select(`
          balance,
          ledger:ledger_id(name)
        `);

      if (balances) {
        const formatted = balances
          .filter((b) => b.balance > 0 && b.ledger && b.ledger.name)
          .map((b: any) => ({
            name: b.ledger.name,
            balance: Number(b.balance),
          }));

        setData(formatted);
      }
    } catch (error) {
      console.error('Error fetching ledger balances:', error);
    } finally {
      setLoading(false);
    }
  };

  const colors = [
    'rgba(59, 130, 246, 0.8)',
    'rgba(34, 197, 94, 0.8)',
    'rgba(249, 115, 22, 0.8)',
    'rgba(168, 85, 247, 0.8)',
    'rgba(236, 72, 153, 0.8)',
    'rgba(14, 165, 233, 0.8)',
  ];

  const chartData = {
    labels: data.map((d) => d.name),
    datasets: [
      {
        data: data.map((d) => d.balance),
        backgroundColor: colors.slice(0, data.length),
        borderWidth: 2,
        borderColor: '#fff',
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
      },
      tooltip: {
        callbacks: {
          label: function (context: any) {
            const label = context.label || '';
            const value = context.parsed || 0;
            const total = context.dataset.data.reduce((a: number, b: number) => a + b, 0);
            const percentage = ((value / total) * 100).toFixed(1);
            return `${label}: $${value.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })} (${percentage}%)`;
          },
        },
      },
    },
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Ledger Balances</h2>
        <div className="h-64 flex items-center justify-center">
          <p className="text-gray-600">Loading chart...</p>
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Ledger Balances</h2>
        <div className="h-64 flex items-center justify-center">
          <p className="text-gray-600">No ledger balances to display</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Ledger Balances</h2>
      <div className="h-64">
        <Doughnut data={chartData} options={options} />
      </div>
    </div>
  );
}
