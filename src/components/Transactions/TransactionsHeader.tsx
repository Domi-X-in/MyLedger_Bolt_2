import { Menu, LayoutList, Sparkles } from 'lucide-react';
import HeaderControls from '../Layout/HeaderControls';

interface TransactionsHeaderProps {
  onToggleSidebar: () => void;
}

export default function TransactionsHeader({ onToggleSidebar }: TransactionsHeaderProps) {
  return (
    <header className="flex flex-col gap-4 rounded-3xl border border-white/5 bg-white/95 px-4 py-4 text-slate-900 shadow-lg shadow-black/10 transition dark:border-white/10 dark:bg-ledger-slate/80 dark:text-white sm:px-6 sm:py-5 md:flex-row md:items-center md:justify-between">
      <div className="flex items-start gap-4">
        <button
          className="rounded-2xl border border-black/10 bg-slate-100 p-2 text-slate-900 md:hidden dark:border-white/10 dark:bg-white/10 dark:text-white"
          onClick={onToggleSidebar}
          aria-label="Open sidebar"
        >
          <Menu />
        </button>
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-ledger-purple sm:text-xs sm:tracking-[0.3em]">Money Movement</p>
          <h2 className="text-2xl font-bold leading-tight sm:text-3xl">Transactions Center</h2>
          <p className="mt-1 flex items-center gap-2 text-base text-slate-600 dark:text-white/60 sm:text-sm">
            <Sparkles size={16} className="text-ledger-accent" />
            Review every ledger entry and switch between single or double-entry views
          </p>
        </div>
      </div>

      <HeaderControls />
    </header>
  );
}
