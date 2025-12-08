import { Menu } from 'lucide-react';

interface MobileHeaderBrandProps {
  onToggleSidebar: () => void;
  className?: string;
  title?: string;
  subtitle?: string;
  showOnDesktop?: boolean;
}

export default function MobileHeaderBrand({
  onToggleSidebar,
  className = '',
  title = 'MyLedger App',
  subtitle,
  showOnDesktop = false,
}: MobileHeaderBrandProps) {
  const visibilityClasses = showOnDesktop ? '' : 'md:hidden';
  const menuVisibilityClasses = showOnDesktop ? 'md:hidden' : '';
  return (
    <div className={`flex items-center justify-between ${visibilityClasses} ${className}`}>
      <button
        className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl border border-black/10 bg-slate-100 text-slate-900 shadow-inner shadow-black/5 dark:border-white/10 dark:bg-white/10 dark:text-white ${menuVisibilityClasses}`}
        onClick={onToggleSidebar}
        aria-label="Open sidebar"
      >
        <Menu />
      </button>
      <div className="flex min-h-[3rem] flex-1 flex-col items-center justify-center px-3 text-center leading-tight">
        <span className="text-xs font-semibold uppercase tracking-[0.4em] text-ledger-purple">
          {title}
        </span>
        {subtitle && (
          <span className="text-base font-semibold text-slate-900 dark:text-white">{subtitle}</span>
        )}
      </div>
      <span className="h-12 w-12 flex-shrink-0 rounded-2xl border border-transparent" aria-hidden="true" />
    </div>
  );
}
