import { useMemo } from 'react';
import { Doughnut } from 'react-chartjs-2';
import type { ChartOptions } from 'chart.js';
import DashboardCard from './DashboardCard';
import { useTheme } from '../../context/ThemeContext';
import { useDashboardFilters } from '../../context/DashboardFiltersContext';
import { useCostTypeBreakdown } from '../../hooks/useCostTypeBreakdown';
import './chartConfig';

export default function RatioCostsCard() {
  const { theme } = useTheme();
  const { ledgerName, ledgerCurrency, ledgerId, rangeStart, rangeEnd } = useDashboardFilters();
  const { data, loading, error } = useCostTypeBreakdown({ ledgerId, ledgerCurrency, rangeStart, rangeEnd });

  const chartData = useMemo(() => {
    const fixed = data?.totals.fixed ?? 0;
    const nonFixed = data?.totals.nonFixed ?? 0;
    return {
      labels: ['Fixed', 'Non-Fixed'],
      datasets: [
        {
          data: [fixed, nonFixed],
          backgroundColor: ['#C88BFF', '#FF5722'],
          borderWidth: 0,
          hoverOffset: 6,
        },
      ],
    };
  }, [data?.totals.fixed, data?.totals.nonFixed]);

  const options: ChartOptions<'doughnut'> = useMemo(
    () => ({
      cutout: '70%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: theme === 'dark' ? '#f8fafc' : '#0f172a',
            usePointStyle: true,
          },
        },
        tooltip: {
          backgroundColor: theme === 'dark' ? '#111827' : '#fff',
          titleColor: theme === 'dark' ? '#fff' : '#0f172a',
          bodyColor: theme === 'dark' ? '#e5e7eb' : '#1f2937',
        },
      },
    }),
    [theme]
  );

  const total = (data?.totals.fixed ?? 0) + (data?.totals.nonFixed ?? 0);
  const fixedPercent = total ? Math.round(((data?.totals.fixed ?? 0) / total) * 100) : 0;

  return (
    <DashboardCard
      title="Ratio Costs"
      subtitle={ledgerName ? `${ledgerName} · Fixed vs non-fixed split` : 'Select a ledger to view ratios'}
    >
      {!ledgerId ? (
        <div className="flex h-40 items-center justify-center text-sm text-slate-500 dark:text-white/60">
          Choose a ledger first.
        </div>
      ) : loading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-ledger-purple border-t-transparent" />
        </div>
      ) : error ? (
        <div className="flex h-40 items-center justify-center text-sm text-red-400">{error}</div>
      ) : total === 0 ? (
        <div className="flex h-40 items-center justify-center text-sm text-slate-500 dark:text-white/60">
          No spend recorded for this range.
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-4">
          <div className="relative h-48 w-48">
            <Doughnut data={chartData} options={options} />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xs uppercase tracking-widest text-slate-500 dark:text-white/60">Fixed</span>
              <p className="text-3xl font-semibold text-ledger-purple">{fixedPercent}%</p>
            </div>
          </div>
          <p className="text-sm text-slate-600 dark:text-white/60">
            {fixedPercent}% of your spending is fixed for this selection.
          </p>
        </div>
      )}
    </DashboardCard>
  );
}
