import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import SidebarNav from '../components/Dashboard/SidebarNav';
import TransactionsHeader from '../components/Transactions/TransactionsHeader';
import TransactionList from '../components/Transactions/TransactionList';

interface TransactionsProps {
  showNew?: boolean;
}

export default function Transactions({ showNew = false }: TransactionsProps) {
  const [searchParams] = useSearchParams();
  const ledgerId = searchParams.get('ledger');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6 text-slate-900 transition-colors dark:bg-ledger-charcoal dark:text-white">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 pb-12 md:flex-row">
        <SidebarNav isOpen={isSidebarOpen} onToggle={() => setIsSidebarOpen((prev) => !prev)} />

        <div className="flex-1 space-y-6">
          <TransactionsHeader onToggleSidebar={() => setIsSidebarOpen(true)} />

          <TransactionList initialLedgerId={ledgerId} initialShowNew={showNew} />
        </div>
      </div>
    </div>
  );
}
