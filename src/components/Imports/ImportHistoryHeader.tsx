import { Menu, Mail } from 'lucide-react';
import HeaderControls from '../Layout/HeaderControls';

interface ImportHistoryHeaderProps {
  onToggleSidebar: () => void;
}

export default function ImportHistoryHeader({ onToggleSidebar }: ImportHistoryHeaderProps) {
  return (
    <header className="flex flex-col gap-4 rounded-3xl border border-white/5 bg-white/90 px-6 py-5 text-slate-900 shadow-lg shadow-black/10 transition dark:border-white/10 dark:bg-ledger-slate/80 dark:text-white md:flex-row md:items-center md:justify-between">
      <div className="flex items-start gap-4">
        <button
          className="rounded-2xl border border-black/10 bg-slate-100 p-2 text-slate-900 md:hidden dark:border-white/10 dark:bg-white/10 dark:text-white"
          onClick={onToggleSidebar}
          aria-label="Open sidebar"
        >
          <Menu />
        </button>
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-ledger-purple">Email Imports</p>
          <h2 className="text-2xl font-semibold">Import History</h2>
          <p className="mt-1 flex items-center gap-2 text-sm text-slate-500 dark:text-white/60">
            <Mail size={16} className="text-ledger-accent" />
            Audit every transaction captured from your inbox
          </p>
        </div>
      </div>

      <HeaderControls />
    </header>
  );
}
