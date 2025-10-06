import { useState } from 'react';
import MainLayout from '../components/Layout/MainLayout';
import LedgerList from '../components/Ledgers/LedgerList';
import LedgerForm from '../components/Ledgers/LedgerForm';
import ShareLedgerModal from '../components/Ledgers/ShareLedgerModal';
import { Database } from '../lib/database.types';

type Ledger = Database['public']['Tables']['ledgers']['Row'];

export default function Ledgers() {
  const [showForm, setShowForm] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [selectedLedger, setSelectedLedger] = useState<Ledger | undefined>();
  const [refreshKey, setRefreshKey] = useState(0);

  const handleEdit = (ledger: Ledger) => {
    setSelectedLedger(ledger);
    setShowForm(true);
  };

  const handleNew = () => {
    setSelectedLedger(undefined);
    setShowForm(true);
  };

  const handleClose = () => {
    setShowForm(false);
    setSelectedLedger(undefined);
  };

  const handleSuccess = () => {
    setRefreshKey(prev => prev + 1);
  };

  const handleShare = (ledger: Ledger) => {
    setSelectedLedger(ledger);
    setShowShareModal(true);
  };

  const handleCloseShareModal = () => {
    setShowShareModal(false);
    setSelectedLedger(undefined);
  };

  return (
    <MainLayout
      pageTitle="Ledgers"
      pageSubtitle="Manage your financial accounts and track balances"
    >
      <div className="space-y-6">
        <div className="hidden md:block">
          <h1 className="text-3xl font-bold text-gray-900">Ledgers</h1>
          <p className="mt-2 text-gray-600">
            Manage your financial accounts and track balances
          </p>
        </div>

        <LedgerList key={refreshKey} onEdit={handleEdit} onNew={handleNew} onShare={handleShare} />

        {showForm && (
          <LedgerForm
            ledger={selectedLedger}
            onClose={handleClose}
            onSuccess={handleSuccess}
          />
        )}

        {showShareModal && selectedLedger && (
          <ShareLedgerModal
            ledger={selectedLedger}
            onClose={handleCloseShareModal}
            onSuccess={handleSuccess}
          />
        )}
      </div>
    </MainLayout>
  );
}
