import MobileHeaderBrand from '../Layout/MobileHeaderBrand';

interface LoansHeaderProps {
  onToggleSidebar: () => void;
  onNew: () => void;
}

export default function LoansHeader({ onToggleSidebar, onNew }: LoansHeaderProps) {
  return (
    <header className="rounded-3xl border border-white/5 bg-white/95 px-6 py-5 text-slate-900 shadow-lg shadow-black/10 transition dark:border-white/10 dark:bg-ledger-slate/80 dark:text-white">
      <MobileHeaderBrand
        onToggleSidebar={onToggleSidebar}
        subtitle="Loan Workspace"
        showOnDesktop
        className="mb-3"
      />

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <button
          onClick={onNew}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-ledger-accent to-ledger-purple px-5 py-3 text-sm font-semibold text-white shadow-glow transition hover:opacity-90"
        >
          New Loan Request
        </button>
      </div>
    </header>
  );
}
