import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import MainLayout from '../components/Layout/MainLayout';
import LoanForm from '../components/Loans/LoanForm';
import LoanList from '../components/Loans/LoanList';
import LoanPaymentForm from '../components/Loans/LoanPaymentForm';
import { Plus } from 'lucide-react';

interface LoansProps {
  mode?: 'list' | 'request' | 'payment';
}

export default function Loans({ mode = 'list' }: LoansProps) {
  const [searchParams] = useSearchParams();
  const ledgerId = searchParams.get('ledger');
  const [showForm, setShowForm] = useState(mode === 'request');
  const [showPaymentForm, setShowPaymentForm] = useState(mode === 'payment');

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold text-gray-900">Loans</h1>
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition"
          >
            <Plus className="h-5 w-5 mr-2" />
            New Loan Request
          </button>
        </div>

        <LoanList initialLedgerId={ledgerId} onPayment={() => setShowPaymentForm(true)} />

        {showForm && (
          <LoanForm
            onClose={() => setShowForm(false)}
            onSuccess={() => setShowForm(false)}
            initialLedgerId={ledgerId}
          />
        )}

        {showPaymentForm && (
          <LoanPaymentForm
            onClose={() => setShowPaymentForm(false)}
            onSuccess={() => setShowPaymentForm(false)}
            initialLedgerId={ledgerId}
          />
        )}
      </div>
    </MainLayout>
  );
}
