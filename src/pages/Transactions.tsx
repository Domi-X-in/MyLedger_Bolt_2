import { useState } from 'react';
import MainLayout from '../components/Layout/MainLayout';
import TransactionList from '../components/Transactions/TransactionList';
import TransactionForm from '../components/Transactions/TransactionForm';

export default function Transactions() {
  const [showForm, setShowForm] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleNew = () => {
    setShowForm(true);
  };

  const handleClose = () => {
    setShowForm(false);
  };

  const handleSuccess = () => {
    setRefreshKey(prev => prev + 1);
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Transactions</h1>
          <p className="mt-2 text-gray-600">
            Track your income and expenses
          </p>
        </div>

        <TransactionList key={refreshKey} onNew={handleNew} />

        {showForm && (
          <TransactionForm onClose={handleClose} onSuccess={handleSuccess} />
        )}
      </div>
    </MainLayout>
  );
}
