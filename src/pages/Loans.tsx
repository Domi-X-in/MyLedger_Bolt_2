import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import MainLayout from '../components/Layout/MainLayout';
import LoanForm from '../components/Loans/LoanForm';
import LoanList from '../components/Loans/LoanList';
import { Plus } from 'lucide-react';

interface LoansProps {
  mode?: 'list' | 'request' | 'payment';
}

export default function Loans({ mode = 'list' }: LoansProps) {
  const [searchParams] = useSearchParams();
  const ledgerId = searchParams.get('ledger');
  const [showForm, setShowForm] = useState(mode === 'request');

  return (
    <MainLayout
      pageTitle="Loans"
      pageSubtitle="Track borrowing and lending activities"
    >
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold text-gray-900 hidden md:block">Loans</h1>
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition md:ml-auto"
          >
            <Plus className="h-5 w-5 mr-2" />
            New Loan Request
          </button>
        </div>

        <LoanList initialLedgerId={ledgerId} highlightPayment={mode === 'payment'} />

        {showForm && (
          <LoanForm
            onClose={() => setShowForm(false)}
            onSuccess={() => setShowForm(false)}
            initialLedgerId={ledgerId}
          />
        )}
      </div>
    </MainLayout>
  );
}
