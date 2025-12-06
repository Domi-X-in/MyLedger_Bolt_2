import { useEffect, useMemo, useState, ChangeEvent } from 'react';
import SidebarNav from '../components/Dashboard/SidebarNav';
import DashboardHeader from '../components/Dashboard/DashboardHeader';
import MonthFilter from '../components/Dashboard/MonthFilter';
import CostRankingChart from '../components/Dashboard/CostRankingChart';
import RatioCostsCard from '../components/Dashboard/RatioCostsCard';
import FixedCostComparison from '../components/Dashboard/FixedCostComparison';
import BudgetUsageChart from '../components/Dashboard/BudgetUsageChart';
import CalendarCard from '../components/Dashboard/CalendarCard';
import TransactionsCard from '../components/Dashboard/TransactionsCard';
import { supabase } from '../lib/supabase';
import { DashboardFiltersProvider } from '../context/DashboardFiltersContext';
import type { MonthRange } from '../context/DashboardFiltersContext';
import { MONTH_NAMES, getDaysInMonth, getMonthIndex } from '../utils/dateUtils';
import type { CostRankingPoint } from '../hooks/useCostRankingData';

type LedgerOption = {
  id: string;
  name: string;
  currency_code: string;
  is_archived: boolean;
};

const currentDate = new Date();
const defaultMonth = MONTH_NAMES[currentDate.getMonth()];
const defaultYear = currentDate.getFullYear();

export default function Dashboard() {
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [selectedYear, setSelectedYear] = useState(defaultYear);
  const [selectedMonthRange, setSelectedMonthRange] = useState<MonthRange | null>(null);
  const [selectedDays, setSelectedDays] = useState<number[]>(() =>
    Array.from({ length: getDaysInMonth(defaultMonth, defaultYear) }, (_, idx) => idx + 1)
  );
  const [selectedCategory, setSelectedCategory] = useState<CostRankingPoint | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [ledgerOptions, setLedgerOptions] = useState<LedgerOption[]>([]);
  const [ledgersLoading, setLedgersLoading] = useState(true);
  const [selectedLedger, setSelectedLedger] = useState<LedgerOption | null>(null);

  useEffect(() => {
    const fetchLedgers = async () => {
      try {
        const { data, error } = await supabase
          .from('ledgers')
          .select('id, name, currency_code, is_archived')
          .eq('is_archived', false)
          .order('name');

        if (error) throw error;
        const ledgers = data || [];
        setLedgerOptions(ledgers);

        const preferred = ledgers.find((ledger) => ledger.name?.toLowerCase() === 'hsbc - india');
        setSelectedLedger(preferred || ledgers[0] || null);
      } catch (err) {
        console.error('Error loading ledgers', err);
        setLedgerOptions([]);
        setSelectedLedger(null);
      } finally {
        setLedgersLoading(false);
      }
    };

    fetchLedgers();
  }, []);

  useEffect(() => {
    setSelectedDays(Array.from({ length: getDaysInMonth(selectedMonth, selectedYear) }, (_, idx) => idx + 1));
    setSelectedCategory(null);
  }, [selectedMonth, selectedYear]);

  const handleLedgerChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const ledgerId = event.target.value;
    const ledger = ledgerOptions.find((item) => item.id === ledgerId) || null;
    setSelectedLedger(ledger);
    setSelectedCategory(null);
  };

  const handleSingleMonthSelect = (month: string) => {
    setSelectedMonth(month);
    setSelectedMonthRange(null);
  };

  const handleMonthRangeSelect = (startIndex: number, endIndex: number) => {
    const normalizedStart = Math.min(startIndex, endIndex);
    const normalizedEnd = Math.max(startIndex, endIndex);
    if (normalizedStart === normalizedEnd) {
      handleSingleMonthSelect(MONTH_NAMES[normalizedStart]);
      return;
    }
    setSelectedMonth(MONTH_NAMES[normalizedStart]);
    setSelectedMonthRange({ startIndex: normalizedStart, endIndex: normalizedEnd });
  };

  const handleToggleDay = (day: number) => {
    const daysInCurrentMonth = getDaysInMonth(selectedMonth, selectedYear);
    if (day < 1 || day > daysInCurrentMonth) return;
    if (selectedMonthRange) {
      setSelectedMonthRange(null);
    }
    setSelectedDays((prev) => {
      const exists = prev.includes(day);
      let updated = exists ? prev.filter((d) => d !== day) : [...prev, day];
      if (updated.length === 0) {
        updated = [day];
      }
      return updated.sort((a, b) => a - b);
    });
  };

  const handleSelectRange = (startDay: number, endDay: number) => {
    const daysInCurrentMonth = getDaysInMonth(selectedMonth, selectedYear);
    const min = Math.max(1, Math.min(startDay, endDay));
    const max = Math.min(daysInCurrentMonth, Math.max(startDay, endDay));
    const rangeDays = Array.from({ length: max - min + 1 }, (_, idx) => min + idx);
    if (selectedMonthRange) {
      setSelectedMonthRange(null);
    }
    setSelectedDays(rangeDays);
  };

  const getLocalDate = (
    year: number,
    monthIndex: number,
    day: number,
    hour: number,
    minute: number,
    second: number,
    millisecond: number
  ) => new Date(year, monthIndex, day, hour, minute, second, millisecond);

  const { rangeStart, rangeEnd } = useMemo(() => {
    const currentMonthIndex = getMonthIndex(selectedMonth);
    const startMonthIndex = selectedMonthRange ? selectedMonthRange.startIndex : currentMonthIndex;
    const endMonthIndex = selectedMonthRange ? selectedMonthRange.endIndex : currentMonthIndex;

    if (!selectedMonthRange && !selectedDays.length) {
      return { rangeStart: null, rangeEnd: null };
    }

    const minDay = selectedMonthRange ? 1 : Math.min(...selectedDays);
    const endMonthName = MONTH_NAMES[endMonthIndex];
    const maxDay = selectedMonthRange ? getDaysInMonth(endMonthName, selectedYear) : Math.max(...selectedDays);

    const startDate = getLocalDate(selectedYear, startMonthIndex, minDay, 0, 0, 0, 0);
    const endDate = getLocalDate(selectedYear, endMonthIndex, maxDay, 23, 59, 59, 999);

    return {
      rangeStart: startDate,
      rangeEnd: endDate,
    };
  }, [selectedDays, selectedMonth, selectedMonthRange, selectedYear]);

  const selectedMonthsLabel = useMemo(() => {
    if (selectedMonthRange) {
      const start = MONTH_NAMES[selectedMonthRange.startIndex];
      const end = MONTH_NAMES[selectedMonthRange.endIndex];
      return `${start} - ${end}`;
    }
    return selectedMonth;
  }, [selectedMonth, selectedMonthRange]);

  const filtersValue = useMemo(
    () => ({
      ledgerId: selectedLedger?.id ?? null,
      ledgerName: selectedLedger?.name ?? null,
      ledgerCurrency: selectedLedger?.currency_code ?? null,
      selectedMonth,
      selectedYear,
      selectedDays,
      rangeStart,
      rangeEnd,
      selectedMonthRange,
      selectedMonthsLabel,
      selectedCategory,
    }),
    [
      selectedLedger?.currency_code,
      selectedLedger?.id,
      selectedLedger?.name,
      selectedMonth,
      selectedYear,
      selectedDays,
      rangeStart,
      rangeEnd,
      selectedMonthRange,
      selectedMonthsLabel,
      selectedCategory,
    ]
  );

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6 text-slate-900 transition-colors dark:bg-ledger-charcoal dark:text-white">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 pb-12 md:flex-row">
        <SidebarNav isOpen={isSidebarOpen} onToggle={() => setIsSidebarOpen((prev) => !prev)} />

        <div className="flex-1 space-y-6">
          <DashboardHeader
            onToggleSidebar={() => setIsSidebarOpen(true)}
            selectedMonth={selectedMonth}
            selectedMonthsLabel={selectedMonthsLabel}
            selectedYear={selectedYear}
          />
          <div className="flex flex-col gap-3 lg:flex-row lg:items-stretch lg:gap-4">
            <div className="flex-1 rounded-3xl border border-white/5 bg-white px-4 py-3 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/70">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-white/60">
                <span>Ledger scope</span>
                {selectedLedger?.currency_code && (
                  <span className="text-ledger-purple">Currency · {selectedLedger.currency_code}</span>
                )}
              </div>
              <select
                value={selectedLedger?.id || ''}
                onChange={handleLedgerChange}
                disabled={ledgersLoading || ledgerOptions.length === 0}
                className="mt-3 w-full rounded-2xl border border-black/5 bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-ledger-purple dark:border-white/10 dark:bg-white/10 dark:text-white"
              >
                {ledgersLoading && <option>Loading ledgers...</option>}
                {!ledgersLoading && ledgerOptions.length === 0 && <option>No ledgers found</option>}
                {!ledgersLoading &&
                  ledgerOptions.map((ledger) => (
                    <option key={ledger.id} value={ledger.id}>
                      {ledger.name} ({ledger.currency_code})
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex-[2]">
              <MonthFilter
                selected={selectedMonth}
                onSelect={handleSingleMonthSelect}
                selectedRange={selectedMonthRange}
                onRangeSelect={handleMonthRangeSelect}
                selectedYear={selectedYear}
                onYearChange={setSelectedYear}
              />
            </div>
          </div>

          <DashboardFiltersProvider value={filtersValue}>
            <div className="grid gap-6 xl:grid-cols-3">
              <div className="space-y-6 xl:col-span-2">
                <CostRankingChart
                  selectedCategory={selectedCategory}
                  onCategorySelect={(category) =>
                    setSelectedCategory((prev) =>
                      prev?.categoryId === category.categoryId ? null : category
                    )
                  }
                />
                <FixedCostComparison />
                <BudgetUsageChart />
              </div>

              <div className="space-y-6">
                <CalendarCard
                  selectedMonth={selectedMonth}
                  selectedYear={selectedYear}
                  selectedDays={selectedDays}
                  onToggleDay={handleToggleDay}
                  onSelectRange={handleSelectRange}
                />
                <RatioCostsCard />
              </div>
            </div>

            <TransactionsCard
              selectedCategory={selectedCategory}
              onClearCategory={() => setSelectedCategory(null)}
            />
          </DashboardFiltersProvider>
        </div>
      </div>
    </div>
  );
}
