import { useEffect, useState } from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { Chart } from 'react-chartjs-2';
import { supabase } from '../../lib/supabase';
import { format, parseISO } from 'date-fns';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend);

interface MonthlyBalanceChartProps {
  ledgerId: string;
}

interface MonthlyData {
  month: string;
  income: number;
  expenses: number;
  cumulativeBalance: number;
}

export default function MonthlyBalanceChart({ ledgerId }: MonthlyBalanceChartProps) {
  const [data, setData] = useState<MonthlyData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchChartData();
  }, [ledgerId]);

  const fetchChartData = async () => {
    try {
      setLoading(true);

      const { data: transactions, error } = await supabase
        .from('transactions')
        .select('transaction_date, amount')
        .eq('ledger_id', ledgerId)
        .order('transaction_date', { ascending: true });

      if (error) throw error;

      if (!transactions || transactions.length === 0) {
        setData([]);
        return;
      }

      const monthlyMap = new Map<string, { income: number; expenses: number }>();

      transactions.forEach((transaction) => {
        const date = parseISO(transaction.transaction_date);
        const monthKey = format(date, 'yyyy-MM');
        const monthLabel = format(date, 'MMM yyyy');

        if (!monthlyMap.has(monthKey)) {
          monthlyMap.set(monthKey, { income: 0, expenses: 0 });
        }

        const monthData = monthlyMap.get(monthKey)!;
        if (transaction.amount > 0) {
          monthData.income += transaction.amount;
        } else {
          monthData.expenses += Math.abs(transaction.amount);
        }
      });

      const sortedMonths = Array.from(monthlyMap.keys()).sort();
      let cumulativeBalance = 0;

      const monthlyData: MonthlyData[] = sortedMonths.map((monthKey) => {
        const monthData = monthlyMap.get(monthKey)!;
        const date = parseISO(`${monthKey}-01`);
        const monthLabel = format(date, 'MMM yyyy');

        cumulativeBalance += monthData.income - monthData.expenses;

        return {
          month: monthLabel,
          income: monthData.income,
          expenses: monthData.expenses,
          cumulativeBalance,
        };
      });

      setData(monthlyData);
    } catch (error) {
      console.error('Error fetching chart data:', error);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Monthly Income, Expenses & Balance</h2>
        <div className="h-80 flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Monthly Income, Expenses & Balance</h2>
        <div className="h-80 flex items-center justify-center">
          <p className="text-gray-500">No transaction data available for this ledger</p>
        </div>
      </div>
    );
  }

  const chartData = {
    labels: data.map((d) => d.month),
    datasets: [
      {
        type: 'bar' as const,
        label: 'Income',
        data: data.map((d) => d.income),
        backgroundColor: 'rgba(34, 197, 94, 0.8)',
        borderColor: 'rgb(34, 197, 94)',
        borderWidth: 1,
        yAxisID: 'y',
      },
      {
        type: 'bar' as const,
        label: 'Expenses',
        data: data.map((d) => -d.expenses),
        backgroundColor: 'rgba(239, 68, 68, 0.8)',
        borderColor: 'rgb(239, 68, 68)',
        borderWidth: 1,
        yAxisID: 'y',
      },
      {
        type: 'line' as const,
        label: 'Cumulative Balance',
        data: data.map((d) => d.cumulativeBalance),
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        borderWidth: 3,
        pointRadius: 5,
        pointHoverRadius: 7,
        tension: 0.3,
        yAxisID: 'y1',
        fill: false,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index' as const,
      intersect: false,
    },
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          usePointStyle: true,
          padding: 15,
        },
      },
      title: {
        display: false,
      },
      tooltip: {
        callbacks: {
          label: function (context: any) {
            const label = context.dataset.label || '';
            const value = context.parsed.y;

            if (label === 'Expenses') {
              return `${label}: $${Math.abs(value).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`;
            }

            return `${label}: $${value.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
        },
      },
      y: {
        type: 'linear' as const,
        display: true,
        position: 'left' as const,
        title: {
          display: true,
          text: 'Income / Expenses ($)',
        },
        ticks: {
          callback: function (value: any) {
            return '$' + Math.abs(value).toLocaleString();
          },
        },
      },
      y1: {
        type: 'linear' as const,
        display: true,
        position: 'right' as const,
        title: {
          display: true,
          text: 'Cumulative Balance ($)',
        },
        grid: {
          drawOnChartArea: false,
        },
        ticks: {
          callback: function (value: any) {
            return '$' + value.toLocaleString();
          },
        },
      },
    },
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Monthly Income, Expenses & Balance</h2>
      <div className="h-80">
        <Chart type="bar" data={chartData} options={options} />
      </div>
    </div>
  );
}
