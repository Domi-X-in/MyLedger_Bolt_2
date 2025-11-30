import { ReactNode, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface CollapsibleSectionProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  children: ReactNode;
  defaultExpanded?: boolean;
}

export default function CollapsibleSection({
  title,
  description,
  icon,
  children,
  defaultExpanded = false,
}: CollapsibleSectionProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  return (
    <div className="rounded-3xl border border-white/10 bg-white/90 text-slate-900 shadow-inner shadow-black/5 transition dark:border-white/5 dark:bg-ledger-slate/80 dark:text-white">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center justify-between px-6 py-5 text-left transition hover:bg-black/5 dark:hover:bg-white/5"
      >
        <div className="flex items-center gap-4">
          {icon && (
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ledger-purple/10 text-ledger-purple shadow-inner shadow-ledger-purple/20">
              {icon}
            </div>
          )}
          <div className="text-left">
            <h2 className="text-xl font-semibold">{title}</h2>
            {description && <p className="text-sm text-slate-500 dark:text-white/60">{description}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isExpanded ? (
            <ChevronDown className="h-5 w-5 text-slate-500 dark:text-white/60" />
          ) : (
            <ChevronRight className="h-5 w-5 text-slate-500 dark:text-white/60" />
          )}
        </div>
      </button>

      {isExpanded && (
        <div className="border-t border-white/10 bg-white/70 px-2 py-6 dark:border-white/5 dark:bg-ledger-slate/60">
          <div className="px-4 sm:px-6">{children}</div>
        </div>
      )}
    </div>
  );
}
