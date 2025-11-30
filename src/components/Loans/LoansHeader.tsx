import { Menu, HandCoins } from 'lucide-react';
import HeaderControls from '../Layout/HeaderControls';

interface LoansHeaderProps {
  onToggleSidebar: () => void;
  onNew: () => void;
}

export default function LoansHeader({ onToggleSidebar, onNew }: LoansHeaderProps) {
  return (
    <header className="flex flex-col gap-4 rounded-3xl border border-white/5 bg-white/95 px-6 py-5 text-slate-900 shadow-lg shadow-black/10 transition dark:border-white/10 dark:bg-ledger-slate/80 dark:text-white md:flex-row md:items-center md:justify-between">
      <div className="flex items-start gap-4">
        <button
          className="rounded-2xl border border-black/10 bg-slate-100 p-2 text-slate-900 md:hidden dark:border-white/10 dark:bg-white/10 dark:text-white"
          onClick={onToggleSidebar}
          aria-label="Open sidebar"
        >
          <Menu />
        </button>
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-ledger-purple">Debt Manager</p>
          <h2 className="text-2xl font-semibold">Loans Workspace</h2>
          <p className="mt-1 flex items-center gap-2 text-sm text-slate-500 dark:text-white/60">
            <HandCoins size={16} className="text-ledger-accent" />
            Track requests, approvals, and repayments in one view
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
        <button
          onClick={onNew}
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-ledger-accent to-ledger-purple px-5 py-3 text-sm font-semibold text-white shadow-glow transition hover:opacity-90"
        >
          New Loan Request
        </button>
        <HeaderControls />
      </div>
    </header>
  );
}
