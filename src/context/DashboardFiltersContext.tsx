import { createContext, useContext, ReactNode } from 'react';
import type { CostRankingPoint } from '../hooks/useCostRankingData';

export interface MonthRange {
  startIndex: number;
  endIndex: number;
}

export interface DashboardFiltersValue {
  ledgerId: string | null;
  ledgerName: string | null;
  ledgerCurrency: string | null;
  selectedMonth: string;
  selectedYear: number;
  selectedDays: number[];
  rangeStart: Date | null;
  rangeEnd: Date | null;
  selectedMonthRange: MonthRange | null;
  selectedMonthsLabel: string;
  selectedCategory?: CostRankingPoint | null;
}

const DashboardFiltersContext = createContext<DashboardFiltersValue | undefined>(undefined);

interface DashboardFiltersProviderProps {
  value: DashboardFiltersValue;
  children: ReactNode;
}

export function DashboardFiltersProvider({ value, children }: DashboardFiltersProviderProps) {
  return <DashboardFiltersContext.Provider value={value}>{children}</DashboardFiltersContext.Provider>;
}

export function useDashboardFilters() {
  const context = useContext(DashboardFiltersContext);
  if (!context) {
    throw new Error('useDashboardFilters must be used within a DashboardFiltersProvider');
  }
  return context;
}
