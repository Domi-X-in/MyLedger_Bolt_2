import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import SidebarNav from '../components/Dashboard/SidebarNav';
import LoanForm from '../components/Loans/LoanForm';
import LoanList from '../components/Loans/LoanList';
import LoansHeader from '../components/Loans/LoansHeader';

interface LoansProps {
  mode?: 'list' | 'request' | 'payment';
}

export default function Loans({ mode = 'list' }: LoansProps) {
  const [searchParams] = useSearchParams();
  const ledgerId = searchParams.get('ledger');
  const [showForm, setShowForm] = useState(mode === 'request');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6 text-slate-900 transition-colors dark:bg-ledger-charcoal dark:text-white">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 pb-12 md:flex-row">
        <SidebarNav isOpen={isSidebarOpen} onToggle={() => setIsSidebarOpen((prev) => !prev)} />

        <div className="flex-1 space-y-6">
          <LoansHeader onToggleSidebar={() => setIsSidebarOpen(true)} onNew={() => setShowForm(true)} />

          <LoanList initialLedgerId={ledgerId} highlightPayment={mode === 'payment'} />

          {showForm && (
            <LoanForm
              onClose={() => setShowForm(false)}
              onSuccess={() => setShowForm(false)}
              initialLedgerId={ledgerId}
            />
          )}
        </div>
      </div>
    </div>
  );
}
