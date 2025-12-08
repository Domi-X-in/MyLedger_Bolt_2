import { ReactNode } from 'react';

interface DashboardCardProps {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

export default function DashboardCard({
  title,
  subtitle,
  action,
  children,
  className,
}: DashboardCardProps) {
  return (
    <section
      className={`rounded-3xl border border-black/5 bg-white/90 p-6 text-slate-900 shadow-xl shadow-black/10 transition-colors dark:border-white/5 dark:bg-ledger-slate/90 dark:text-white ${
        className || ''
      }`}
    >
      {(title || action || subtitle) && (
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {title && (
              <h3 className="text-lg font-semibold tracking-wide text-slate-900 dark:text-white">{title}</h3>
            )}
            {subtitle && <p className="text-sm text-slate-600 dark:text-white/70">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
