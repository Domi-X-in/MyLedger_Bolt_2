import { useMemo, useRef } from 'react';
import { Bar, type ChartJSOrUndefined } from 'react-chartjs-2';
import type { ChartOptions } from 'chart.js';
import DashboardCard from './DashboardCard';
import { useTheme } from '../../context/ThemeContext';
import { useDashboardFilters } from '../../context/DashboardFiltersContext';
import { useCostRankingData, type CostRankingPoint } from '../../hooks/useCostRankingData';
import './chartConfig';

interface CostRankingChartProps {
  selectedCategory?: CostRankingPoint | null;
  onCategorySelect?: (category: CostRankingPoint) => void;
}

export default function CostRankingChart({ selectedCategory, onCategorySelect }: CostRankingChartProps) {
  const { theme } = useTheme();
  const {
    ledgerCurrency,
    ledgerName,
    selectedMonthsLabel,
    selectedMonthRange,
    selectedYear,
    selectedDays,
    rangeStart,
    rangeEnd,
    ledgerId,
  } =
    useDashboardFilters();
  const { data, loading, error } = useCostRankingData({ ledgerId, ledgerCurrency, rangeStart, rangeEnd });
  const chartRef = useRef<ChartJSOrUndefined<'bar'>>();

  const chartData = useMemo(
    () => ({
      labels: data.map((item) => item.category),
      datasets: [
        {
          label: ledgerCurrency || 'Amount',
          data: data.map((item) => item.amount),
          backgroundColor: data.map((item) =>
            selectedCategory && item.categoryId === selectedCategory.categoryId ? '#FF8243' : '#C88BFF'
          ),
          borderRadius: 12,
          barThickness: 14,
        },
      ],
    }),
    [data, ledgerCurrency, selectedCategory]
  );

  const axisColor = theme === 'dark' ? '#E7E7F2' : '#4B5563';
  const gridColor = theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';

  const options: ChartOptions<'bar'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: 'y',
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: theme === 'dark' ? '#111827' : '#fff',
          titleColor: theme === 'dark' ? '#fff' : '#0f172a',
          bodyColor: theme === 'dark' ? '#e5e7eb' : '#1f2937',
          padding: 12,
          displayColors: false,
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

  const periodDescription = selectedMonthRange
    ? `Months ${selectedMonthsLabel}`
    : selectedDays.length
    ? `Days ${Math.min(...selectedDays)}-${Math.max(...selectedDays)}`
    : 'Full month';

  return (
    <DashboardCard
      title="Cost Ranking"
      subtitle={
        ledgerId
          ? `${ledgerName || 'Selected ledger'} · ${selectedMonthsLabel.toUpperCase()} ${selectedYear} · ${
              ledgerCurrency || ''
            } · ${periodDescription}`
          : 'Select or create a ledger to view spending insights'
      }
    >
      {!ledgerId ? (
        <div className="flex h-60 items-center justify-center text-sm text-slate-500 dark:text-white/60">
          Add a ledger to start tracking costs.
        </div>
      ) : loading ? (
        <div className="flex h-60 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-ledger-purple border-t-transparent" />
        </div>
      ) : error ? (
        <div className="flex h-60 items-center justify-center text-sm text-red-400">{error}</div>
      ) : data.length === 0 ? (
        <div className="flex h-60 items-center justify-center text-sm text-slate-500 dark:text-white/60">
          No spend recorded for {selectedMonthsLabel} {selectedYear}.
        </div>
      ) : (
        <div className="h-[420px]">
          <Bar
            data={chartData}
            options={options}
            onClick={(event) => {
              if (!chartRef.current || !onCategorySelect) return;
              const points = chartRef.current.getElementsAtEventForMode(event.nativeEvent, 'nearest', { intersect: true }, true);
              if (!points.length) return;
              const firstPoint = points[0];
              const point = data[firstPoint.index];
              if (point) {
                onCategorySelect(point);
              }
            }}
            ref={(ref) => {
              chartRef.current = ref || undefined;
            }}
          />
        </div>
      )}
    </DashboardCard>
  );
}
