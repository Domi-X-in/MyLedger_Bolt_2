import { useState } from 'react';
import MainLayout from '../components/Layout/MainLayout';
import LoanForm from '../components/Loans/LoanForm';
import LoanList from '../components/Loans/LoanList';
import { Plus } from 'lucide-react';

export default function Loans() {
  const [showForm, setShowForm] = useState(false);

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

        <LoanList />

        {showForm && (
          <LoanForm
            onClose={() => setShowForm(false)}
            onSuccess={() => setShowForm(false)}
          />
        )}
      </div>
    </MainLayout>
  );
}
