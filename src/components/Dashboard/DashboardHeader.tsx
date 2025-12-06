import MobileHeaderBrand from '../Layout/MobileHeaderBrand';

interface DashboardHeaderProps {
  onToggleSidebar: () => void;
  selectedMonth: string;
  selectedMonthsLabel: string;
  selectedYear: number;
}

export default function DashboardHeader({
  onToggleSidebar,
  selectedMonth,
  selectedMonthsLabel,
  selectedYear,
}: DashboardHeaderProps) {
  const currentPeriod = selectedMonthsLabel || selectedMonth;

  return (
    <header className="rounded-3xl border border-white/5 bg-white/95 px-4 py-2 text-slate-900 shadow-lg shadow-black/10 transition dark:border-white/10 dark:bg-ledger-slate/80 dark:text-white sm:px-5">
      <MobileHeaderBrand
        onToggleSidebar={onToggleSidebar}
        subtitle="Dashboard Workspace"
        className="mb-0"
        showOnDesktop
      />

      <p className="sr-only">
        Viewing data for {currentPeriod} {selectedYear}
      </p>
    </header>
  );
}
