import { format } from 'date-fns';
import { CalendarDays, Menu } from 'lucide-react';
import HeaderControls from '../Layout/HeaderControls';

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
  const today = format(new Date(), 'EEEE, d MMMM yyyy');

  return (
    <header className="flex flex-col gap-4 rounded-3xl border border-white/5 bg-white px-6 py-4 text-slate-900 shadow-lg shadow-black/10 transition dark:bg-ledger-slate/80 dark:text-white md:flex-row md:items-center md:justify-between">
      <div className="flex items-start gap-4">
        <button
          className="rounded-2xl border border-black/10 bg-slate-100 p-2 text-slate-900 md:hidden dark:border-white/10 dark:bg-white/10 dark:text-white"
          onClick={onToggleSidebar}
          aria-label="Open sidebar"
        >
          <Menu />
        </button>
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-ledger-purple">MyLedger</p>
          <h2 className="text-2xl font-semibold">Personal Finance Dashboard</h2>
          <p className="mt-1 flex items-center gap-2 text-sm text-slate-500 dark:text-white/60">
            <CalendarDays size={16} /> Today: {today} &mdash; {selectedMonthsLabel} {selectedYear}
          </p>
        </div>
      </div>

      <HeaderControls />
    </header>
  );
}
