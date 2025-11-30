import { useMemo } from 'react';
import { Bar } from 'react-chartjs-2';
import type { ChartOptions } from 'chart.js';
import DashboardCard from './DashboardCard';
import { useTheme } from '../../context/ThemeContext';
import { useDashboardFilters } from '../../context/DashboardFiltersContext';
import { useBudgetUsageData } from '../../hooks/useBudgetUsageData';
import './chartConfig';

export default function BudgetUsageChart() {
  const { theme } = useTheme();
  const { ledgerCurrency, ledgerName, ledgerId, rangeStart, rangeEnd } = useDashboardFilters();
  const { data, totals, loading, error } = useBudgetUsageData({ ledgerId, ledgerCurrency, rangeStart, rangeEnd });
  const axisColor = theme === 'dark' ? '#F8FAFC' : '#0F172A';
  const gridColor = theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';

  const formatter = useMemo(
    () =>
      new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: ledgerCurrency || 'USD',
        maximumFractionDigits: 0,
      }),
    [ledgerCurrency]
  );

  const chartData = useMemo(
    () => ({
      labels: data.map((item) => item.label),
      datasets: [
        {
          label: 'Fixed Costs',
          data: data.map((item) => item.fixed),
          backgroundColor: '#C88BFF',
          borderRadius: 6,
        },
        {
          label: 'Non-Fixed Costs',
          data: data.map((item) => item.nonFixed),
          backgroundColor: '#56E6FF',
          borderRadius: 6,
        },
      ],
    }),
    [data]
  );

  const options: ChartOptions<'bar'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: axisColor },
        },
        tooltip: {
          backgroundColor: theme === 'dark' ? '#111827' : '#fff',
          titleColor: theme === 'dark' ? '#fff' : '#0f172a',
          bodyColor: theme === 'dark' ? '#e5e7eb' : '#1f2937',
          padding: 12,
        },
      },
      scales: {
        x: {
          ticks: { color: axisColor, maxRotation: 0, autoSkip: true, maxTicksLimit: 12 },
          grid: { display: false },
        },
        y: {
          ticks: { color: axisColor },
          grid: { color: gridColor },
        },
      },
    }),
    [axisColor, gridColor, theme]
  );

  return (
    <DashboardCard
      title="Used Budget"
      subtitle={
        ledgerName
          ? `${ledgerName} · Fixed vs non-fixed usage (${ledgerCurrency || 'currency'})`
          : 'Select a ledger to inspect budget usage'
      }
      action={
        <div className="text-right text-sm text-slate-500 dark:text-white/60">
          <p>
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatter.format(totals.fixed || 0)}
            </span>{' '}
            Fixed
          </p>
          <p>
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatter.format(totals.nonFixed || 0)}
            </span>{' '}
            Non-Fixed
          </p>
        </div>
      }
    >
      {!ledgerId ? (
        <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-white/60">
          Select a ledger to inspect budget usage.
        </div>
      ) : loading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-ledger-purple border-t-transparent" />
        </div>
      ) : error ? (
        <div className="flex h-64 items-center justify-center text-sm text-red-400">{error}</div>
      ) : data.length === 0 ? (
        <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-white/60">
          No spending recorded for this period.
        </div>
      ) : (
        <div className="h-64">
          <Bar data={chartData} options={options} />
        </div>
      )}
    </DashboardCard>
  );
}
