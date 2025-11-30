import { useState } from 'react';
import SidebarNav from '../components/Dashboard/SidebarNav';
import LedgersHeader from '../components/Ledgers/LedgersHeader';
import LedgerList from '../components/Ledgers/LedgerList';
import LedgerForm from '../components/Ledgers/LedgerForm';
import ShareLedgerModal from '../components/Ledgers/ShareLedgerModal';
import { Database } from '../lib/database.types';

type Ledger = Database['public']['Tables']['ledgers']['Row'];

export default function Ledgers() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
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
    <div className="min-h-screen bg-slate-100 px-4 py-6 text-slate-900 transition-colors dark:bg-ledger-charcoal dark:text-white">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 pb-12 md:flex-row">
        <SidebarNav isOpen={isSidebarOpen} onToggle={() => setIsSidebarOpen((prev) => !prev)} />

        <div className="flex-1 space-y-6">
          <LedgersHeader onToggleSidebar={() => setIsSidebarOpen(true)} />

          <LedgerList key={refreshKey} onEdit={handleEdit} onNew={handleNew} onShare={handleShare} />

          {showForm && (
            <LedgerForm ledger={selectedLedger} onClose={handleClose} onSuccess={handleSuccess} />
          )}

          {showShareModal && selectedLedger && (
            <ShareLedgerModal
              ledger={selectedLedger}
              onClose={handleCloseShareModal}
              onSuccess={handleSuccess}
            />
          )}
        </div>
      </div>
    </div>
  );
}
