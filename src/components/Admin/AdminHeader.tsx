import { Menu, ShieldCheck, Sparkles } from 'lucide-react';
import HeaderControls from '../Layout/HeaderControls';

interface AdminHeaderProps {
  onToggleSidebar: () => void;
}

export default function AdminHeader({ onToggleSidebar }: AdminHeaderProps) {
  return (
    <header className="rounded-3xl border border-white/10 bg-white/90 px-6 py-5 text-slate-900 shadow-inner shadow-black/5 backdrop-blur dark:border-white/5 dark:bg-ledger-slate/80 dark:text-white">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <button
            onClick={onToggleSidebar}
            className="rounded-2xl border border-black/10 bg-slate-100 p-2 text-slate-900 transition hover:bg-slate-200 dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/20 md:hidden"
            aria-label="Open sidebar"
          >
            <Menu size={18} />
          </button>
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-ledger-purple/30 bg-ledger-purple/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-ledger-purple">
              <ShieldCheck size={14} />
              Admin access
            </div>
            <h1 className="mt-3 text-3xl font-semibold leading-tight text-slate-900 dark:text-white">
              Admin Control Center
            </h1>
            <p className="mt-1 flex items-center gap-2 text-sm text-slate-500 dark:text-white/60">
              <Sparkles size={16} className="text-ledger-accent" />
              Manage users, currencies, and exchange rates in one place
            </p>
          </div>
        </div>

        <div className="flex justify-start lg:justify-end">
          <HeaderControls />
        </div>
      </div>
    </header>
  );
}
