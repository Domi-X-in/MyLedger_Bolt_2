import { useMemo } from 'react';
import { Bar } from 'react-chartjs-2';
import type { ChartOptions } from 'chart.js';
import DashboardCard from './DashboardCard';
import { useTheme } from '../../context/ThemeContext';
import { useDashboardFilters } from '../../context/DashboardFiltersContext';
import { useCostTypeBreakdown, type CostTypeCategory } from '../../hooks/useCostTypeBreakdown';
import './chartConfig';

export default function FixedCostComparison() {
  const { theme } = useTheme();
  const { ledgerCurrency, ledgerName, ledgerId, rangeStart, rangeEnd } = useDashboardFilters();
  const { data, loading, error } = useCostTypeBreakdown({ ledgerId, ledgerCurrency, rangeStart, rangeEnd });

  const axisColor = theme === 'dark' ? '#F4F4FF' : '#1F2937';
  const gridColor = theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';

  const buildDataset = (items: CostTypeCategory[], color: string) => ({
    labels: items.map((item) => item.categoryName),
    datasets: [
      {
        label: ledgerCurrency || 'Amount',
        data: items.map((item) => item.amount),
        backgroundColor: color,
        borderRadius: 12,
        barThickness: 12,
      },
    ],
  });

  const fixedChart = useMemo(() => buildDataset(data?.fixed || [], '#C88BFF'), [data?.fixed, ledgerCurrency]);
  const nonFixedChart = useMemo(() => buildDataset(data?.nonFixed || [], '#FF5722'), [data?.nonFixed, ledgerCurrency]);

  const options: ChartOptions<'bar'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: 'y',
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: theme === 'dark' ? '#0f172a' : '#fff',
          titleColor: theme === 'dark' ? '#fff' : '#0f172a',
          bodyColor: theme === 'dark' ? '#e5e7eb' : '#1f2937',
          padding: 10,
        },
      },
      scales: {
        x: {
          ticks: { color: axisColor },
          grid: { color: gridColor, drawBorder: false },
        },
        y: {
          ticks: { color: axisColor, font: { size: 11 } },
          grid: { display: false },
        },
      },
    }),
    [axisColor, gridColor, theme]
  );

  const renderPanel = (title: string, items: any[], dataset: any, color: string, emptyText: string) => (
    <div>
      <div className="flex items-center justify-between pb-3">
        <h4 className="text-base font-semibold">{title}</h4>
        <span
          className="rounded-full bg-white/10 px-3 py-1 text-xs text-white/70 dark:text-white/60"
          style={{ color }}
        >
          {items.length} categories
        </span>
      </div>
      <div className="h-72">
        {items.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-500 dark:text-white/60">{emptyText}</div>
        ) : (
          <Bar data={dataset} options={options} />
        )}
      </div>
    </div>
  );

  return (
    <DashboardCard
      title="Fixed vs Non-Fixed Costs"
      subtitle={
        ledgerName
          ? `${ledgerName} · amounts shown in ${ledgerCurrency || 'currency'}`
          : 'Select a ledger to compare recurring and flexible spending'
      }
    >
      {!ledgerId ? (
        <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-white/60">
          Choose a ledger first.
        </div>
      ) : loading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-ledger-purple border-t-transparent" />
        </div>
      ) : error ? (
        <div className="flex h-64 items-center justify-center text-sm text-red-400">{error}</div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {renderPanel('Fixed Costs', data?.fixed || [], fixedChart, '#C88BFF', 'No fixed expenses recorded.')}
          {renderPanel('Non-Fixed Costs', data?.nonFixed || [], nonFixedChart, '#FF5722', 'No non-fixed expenses recorded.')}
        </div>
      )}
    </DashboardCard>
  );
}
