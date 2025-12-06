import { useEffect, useState, useRef } from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, BarController, LineController, Title, Tooltip, Legend } from 'chart.js';
import { Chart } from 'react-chartjs-2';
import zoomPlugin from 'chartjs-plugin-zoom';
import { supabase } from '../../lib/supabase';
import { format, parseISO, subMonths } from 'date-fns';
import { RotateCcw, ChevronDown, ChevronUp, Maximize2 } from 'lucide-react';
import FullScreenChartModal from './FullScreenChartModal';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, BarController, LineController, Title, Tooltip, Legend, zoomPlugin);

interface MonthlyBalanceChartProps {
  ledgerId: string;
}

interface MonthlyData {
  month: string;
  income: number;
  expenses: number;
  cumulativeBalance: number;
}

type TimeRange = '3M' | '6M' | '1Y' | 'All';

export default function MonthlyBalanceChart({ ledgerId }: MonthlyBalanceChartProps) {
  const [data, setData] = useState<MonthlyData[]>([]);
  const [filteredData, setFilteredData] = useState<MonthlyData[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<TimeRange>('All');
  const [isZoomed, setIsZoomed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isCrypto, setIsCrypto] = useState(false);
  const [currencyCode, setCurrencyCode] = useState('USD');
  const chartRef = useRef<ChartJS>(null);

  useEffect(() => {
    fetchLedgerDetails();
    fetchChartData();
  }, [ledgerId]);

  useEffect(() => {
    filterDataByTimeRange();
  }, [data, timeRange]);

  useEffect(() => {
    // Detect dark mode
    const checkDarkMode = () => {
      setIsDarkMode(document.documentElement.classList.contains('dark'));
    };

    checkDarkMode();

    // Watch for theme changes
    const observer = new MutationObserver(checkDarkMode);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => observer.disconnect();
  }, []);

  const fetchChartData = async () => {
    try {
      setLoading(true);

      // Fetch all transactions using pagination to overcome Supabase's limit
      let allTransactions: any[] = [];
      let page = 0;
      const pageSize = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data: transactions, error } = await supabase
          .from('transactions')
          .select('transaction_date, amount')
          .eq('ledger_id', ledgerId)
          .order('transaction_date', { ascending: true })
          .range(page * pageSize, (page + 1) * pageSize - 1);

        if (error) throw error;

        if (transactions && transactions.length > 0) {
          allTransactions = [...allTransactions, ...transactions];
          hasMore = transactions.length === pageSize;
          page++;
        } else {
          hasMore = false;
        }
      }

      if (!allTransactions || allTransactions.length === 0) {
        setData([]);
        setFilteredData([]);
        return;
      }

      const monthlyMap = new Map<string, { income: number; expenses: number }>();

      allTransactions.forEach((transaction) => {
        if (!transaction.transaction_date || transaction.amount == null) {
          return;
        }

        try {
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
        } catch (err) {
          console.error('Error parsing transaction date:', err, transaction);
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
      setFilteredData(monthlyData);
    } catch (error) {
      console.error('Error fetching chart data:', error);
      setData([]);
      setFilteredData([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchLedgerDetails = async () => {
    try {
      const { data, error } = await supabase
        .from('ledgers')
        .select('is_crypto, currency_code')
        .eq('id', ledgerId)
        .single();

      if (data) {
        setIsCrypto(data.is_crypto || false);
        setCurrencyCode(data.currency_code);
      }
    } catch (error) {
      console.error('Error fetching ledger details:', error);
    }
  };

  const filterDataByTimeRange = () => {
    if (timeRange === 'All' || data.length === 0) {
      setFilteredData(data);
      return;
    }

    const monthsToShow = timeRange === '3M' ? 3 : timeRange === '6M' ? 6 : 12;
    const filtered = data.slice(-monthsToShow);

    setFilteredData(filtered);
  };

  const handleTimeRangeChange = (range: TimeRange) => {
    setTimeRange(range);
    setIsZoomed(false);
    if (chartRef.current) {
      chartRef.current.resetZoom();
    }
  };

  const handleResetZoom = () => {
    if (chartRef.current) {
      chartRef.current.resetZoom();
      setIsZoomed(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="hidden sm:block text-lg font-semibold text-gray-900 mb-4">Monthly Income, Expenses & Balance</h2>
        <div className="h-80 flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="hidden sm:block text-lg font-semibold text-gray-900 mb-4">Monthly Income, Expenses & Balance</h2>
        <div className="h-80 flex items-center justify-center">
          <p className="text-gray-500">No transaction data available for this ledger</p>
        </div>
      </div>
    );
  }

  const chartData = {
    labels: filteredData.map((d) => d?.month || ''),
    datasets: [
      {
        type: 'bar' as const,
        label: 'Income',
        data: filteredData.map((d) => d?.income || 0),
        backgroundColor: isDarkMode ? 'rgba(74, 222, 128, 0.8)' : 'rgba(34, 197, 94, 0.8)',
        borderColor: isDarkMode ? 'rgb(74, 222, 128)' : 'rgb(34, 197, 94)',
        borderWidth: 1,
        yAxisID: 'y',
      },
      {
        type: 'bar' as const,
        label: 'Expenses',
        data: filteredData.map((d) => -(d?.expenses || 0)),
        backgroundColor: isDarkMode ? 'rgba(248, 113, 113, 0.8)' : 'rgba(239, 68, 68, 0.8)',
        borderColor: isDarkMode ? 'rgb(248, 113, 113)' : 'rgb(239, 68, 68)',
        borderWidth: 1,
        yAxisID: 'y',
      },
      {
        type: 'line' as const,
        label: 'Cumulative Balance',
        data: filteredData.map((d) => d?.cumulativeBalance || 0),
        borderColor: isDarkMode ? 'rgb(166, 177, 255)' : 'rgb(59, 130, 246)',
        backgroundColor: isDarkMode ? 'rgba(166, 177, 255, 0.1)' : 'rgba(59, 130, 246, 0.1)',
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
          color: isDarkMode ? 'rgb(229, 231, 235)' : 'rgb(55, 65, 81)',
        },
      },
      title: {
        display: false,
      },
      tooltip: {
        backgroundColor: isDarkMode ? 'rgba(44, 44, 51, 0.95)' : 'rgba(255, 255, 255, 0.95)',
        titleColor: isDarkMode ? 'rgb(229, 231, 235)' : 'rgb(17, 24, 39)',
        bodyColor: isDarkMode ? 'rgb(209, 213, 219)' : 'rgb(55, 65, 81)',
        borderColor: isDarkMode ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
        borderWidth: 1,
        callbacks: {
          label: function (context: any) {
            const label = context.dataset.label || '';
            const value = context.parsed.y;
            const decimals = isCrypto ? 8 : 2;

            if (label === 'Expenses') {
              return `${label}: ${Math.abs(value).toLocaleString('en-US', {
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals,
              })} ${currencyCode}`;
            }

            return `${label}: ${value.toLocaleString('en-US', {
              minimumFractionDigits: decimals,
              maximumFractionDigits: decimals,
            })} ${currencyCode}`;
          },
        },
      },
      zoom: {
        zoom: {
          wheel: {
            enabled: true,
          },
          pinch: {
            enabled: true,
          },
          mode: 'x',
          onZoomComplete: () => {
            setIsZoomed(true);
          },
        },
        pan: {
          enabled: true,
          mode: 'x',
          onPanComplete: () => {
            setIsZoomed(true);
          },
        },
        limits: {
          x: { min: 'original', max: 'original' },
        },
      },
    },
    scales: {
      x: {
        grid: {
          display: false,
        },
        ticks: {
          color: isDarkMode ? 'rgb(156, 163, 175)' : 'rgb(107, 114, 128)',
        },
      },
      y: {
        type: 'linear' as const,
        display: true,
        position: 'left' as const,
        title: {
          display: true,
          text: 'Income / Expenses ($)',
          color: isDarkMode ? 'rgb(209, 213, 219)' : 'rgb(75, 85, 99)',
        },
        ticks: {
          color: isDarkMode ? 'rgb(156, 163, 175)' : 'rgb(107, 114, 128)',
          callback: function (value: any) {
            const decimals = isCrypto ? 8 : 0;
            return Math.abs(value).toLocaleString('en-US', {
              minimumFractionDigits: decimals > 0 ? 2 : 0, // Keep axis cleaner
              maximumFractionDigits: decimals > 0 ? 4 : 0,
            });
          },
        },
        grid: {
          color: isDarkMode ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
        },
      },
      y1: {
        type: 'linear' as const,
        display: true,
        position: 'right' as const,
        title: {
          display: true,
          text: 'Cumulative Balance ($)',
          color: isDarkMode ? 'rgb(209, 213, 219)' : 'rgb(75, 85, 99)',
        },
        grid: {
          drawOnChartArea: false,
        },
        ticks: {
          color: isDarkMode ? 'rgb(156, 163, 175)' : 'rgb(107, 114, 128)',
          callback: function (value: any) {
            return '$' + value.toLocaleString();
          },
        },
      },
    },
  };

  const latestData = filteredData.length > 0 ? filteredData[filteredData.length - 1] : null;
  const totalIncome = filteredData.reduce((sum, d) => sum + (d.income || 0), 0);
  const totalExpenses = filteredData.reduce((sum, d) => sum + (d.expenses || 0), 0);
  const currentBalance = latestData?.cumulativeBalance || 0;

  return (
    <>
      <FullScreenChartModal
        isOpen={isFullScreen}
        onClose={() => setIsFullScreen(false)}
        chartData={filteredData}
        timeRange={timeRange}
        onTimeRangeChange={handleTimeRangeChange}
      />

      <div className="bg-white dark:bg-ledger-slate rounded-lg shadow overflow-hidden transition-colors">
        <div className="p-4 md:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="hidden sm:block text-lg font-semibold text-gray-900 dark:text-white">Monthly Income, Expenses & Balance</h2>
            <div className="hidden md:flex items-center gap-2">
              <div className="flex rounded-lg border border-gray-300 overflow-hidden">
                <button
                  onClick={() => handleTimeRangeChange('3M')}
                  className={`px-3 py-1.5 text-xs font-medium transition ${timeRange === '3M'
                    ? 'bg-primary-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                >
                  3M
                </button>
                <button
                  onClick={() => handleTimeRangeChange('6M')}
                  className={`px-3 py-1.5 text-xs font-medium border-l border-gray-300 transition ${timeRange === '6M'
                    ? 'bg-primary-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                >
                  6M
                </button>
                <button
                  onClick={() => handleTimeRangeChange('1Y')}
                  className={`px-3 py-1.5 text-xs font-medium border-l border-gray-300 transition ${timeRange === '1Y'
                    ? 'bg-primary-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                >
                  1Y
                </button>
                <button
                  onClick={() => handleTimeRangeChange('All')}
                  className={`px-3 py-1.5 text-xs font-medium border-l border-gray-300 transition ${timeRange === 'All'
                    ? 'bg-primary-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                >
                  All
                </button>
              </div>
              {isZoomed && (
                <button
                  onClick={handleResetZoom}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium rounded-lg transition"
                  title="Reset Zoom"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="md:hidden mb-4">
            <div className="grid grid-cols-3 gap-2 mb-2">
              <div className="bg-gray-50 dark:bg-ledger-charcoal/80 border border-gray-100 dark:border-white/10 rounded-xl px-3 py-2">
                <p className="text-xs text-gray-600 dark:text-gray-300 mb-0.5">Balance</p>
                <p
                  className={`text-sm font-semibold ${currentBalance >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                    }`}
                >
                  ${currentBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
              <div className="bg-gray-50 dark:bg-ledger-charcoal/80 border border-gray-100 dark:border-white/10 rounded-xl px-3 py-2">
                <p className="text-xs text-gray-600 dark:text-gray-300 mb-0.5">Income</p>
                <p className="text-sm font-semibold text-green-600 dark:text-green-400">
                  ${totalIncome.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
              <div className="bg-gray-50 dark:bg-ledger-charcoal/80 border border-gray-100 dark:border-white/10 rounded-xl px-3 py-2">
                <p className="text-xs text-gray-600 dark:text-gray-300 mb-0.5">Expenses</p>
                <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                  ${totalExpenses.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium rounded-lg transition"
              >
                {isExpanded ? (
                  <>
                    <ChevronUp className="h-4 w-4" />
                    Hide Chart
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-4 w-4" />
                    View Chart
                  </>
                )}
              </button>
              {isExpanded && (
                <button
                  onClick={() => setIsFullScreen(true)}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 bg-gray-700 hover:bg-gray-800 text-white text-sm font-medium rounded-lg transition"
                  title="Full Screen"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className={`md:block ${isExpanded ? 'block' : 'hidden'
            } transition-all duration-300 ease-in-out`}>
            <div className="flex md:hidden items-center gap-2 mb-4 justify-center">
              <div className="flex rounded-lg border border-gray-300 overflow-hidden">
                <button
                  onClick={() => handleTimeRangeChange('3M')}
                  className={`px-3 py-1.5 text-xs font-medium transition ${timeRange === '3M'
                    ? 'bg-primary-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                >
                  3M
                </button>
                <button
                  onClick={() => handleTimeRangeChange('6M')}
                  className={`px-3 py-1.5 text-xs font-medium border-l border-gray-300 transition ${timeRange === '6M'
                    ? 'bg-primary-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                >
                  6M
                </button>
                <button
                  onClick={() => handleTimeRangeChange('1Y')}
                  className={`px-3 py-1.5 text-xs font-medium border-l border-gray-300 transition ${timeRange === '1Y'
                    ? 'bg-primary-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                >
                  1Y
                </button>
                <button
                  onClick={() => handleTimeRangeChange('All')}
                  className={`px-3 py-1.5 text-xs font-medium border-l border-gray-300 transition ${timeRange === 'All'
                    ? 'bg-primary-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                    }`}
                >
                  All
                </button>
              </div>
              {isZoomed && (
                <button
                  onClick={handleResetZoom}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-medium rounded-lg transition"
                  title="Reset Zoom"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
            <div className="h-80">
              <Chart ref={chartRef} type="bar" data={chartData} options={options} />
            </div>
            <p className="text-xs text-gray-500 mt-3 text-center">
              Use mouse wheel to zoom, click and drag to pan
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
