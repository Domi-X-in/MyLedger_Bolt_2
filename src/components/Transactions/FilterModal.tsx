import { X } from 'lucide-react';
import { Database } from '../../lib/database.types';

type Ledger = Database['public']['Tables']['ledgers']['Row'];

interface FilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  ledgers: Ledger[];
  selectedLedger: string;
  onLedgerChange: (ledgerId: string) => void;
  filter: 'all' | 'income' | 'expense';
  onFilterChange: (filter: 'all' | 'income' | 'expense') => void;
  isMobile?: boolean;
}

export default function FilterModal({
  isOpen,
  onClose,
  ledgers,
  selectedLedger,
  onLedgerChange,
  filter,
  onFilterChange,
  isMobile = false,
}: FilterModalProps) {
  if (!isOpen) return null;

  const handleLedgerChange = (ledgerId: string) => {
    onLedgerChange(ledgerId);
    if (isMobile) {
      onClose();
    }
  };

  const handleApply = () => {
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4">
      <div
        className="fixed inset-0 bg-black bg-opacity-50 transition-opacity"
        onClick={onClose}
      />

      <div className="relative bg-white w-full md:max-w-lg md:rounded-2xl rounded-t-2xl shadow-xl max-h-[85vh] overflow-hidden flex flex-col animate-slide-up">
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Filter Transactions</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Transaction Type
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => onFilterChange('all')}
                className={`px-4 py-3 text-sm font-medium rounded-lg transition ${
                  filter === 'all'
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All
              </button>
              <button
                onClick={() => onFilterChange('income')}
                className={`px-4 py-3 text-sm font-medium rounded-lg transition ${
                  filter === 'income'
                    ? 'bg-income-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Income
              </button>
              <button
                onClick={() => onFilterChange('expense')}
                className={`px-4 py-3 text-sm font-medium rounded-lg transition ${
                  filter === 'expense'
                    ? 'bg-expense-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Expenses
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Ledger Account
            </label>
            <div className="space-y-2">
              {!isMobile && (
                <button
                  onClick={() => handleLedgerChange('all')}
                  className={`w-full text-left px-4 py-3 rounded-lg transition ${
                    selectedLedger === 'all'
                      ? 'bg-primary-50 border-2 border-primary-600 text-primary-900 font-medium'
                      : 'bg-gray-50 border-2 border-transparent text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  All Ledgers
                </button>
              )}
              {ledgers.map((ledger) => (
                <button
                  key={ledger.id}
                  onClick={() => handleLedgerChange(ledger.id)}
                  className={`w-full text-left px-4 py-3 rounded-lg transition ${
                    selectedLedger === ledger.id
                      ? 'bg-primary-50 border-2 border-primary-600 text-primary-900 font-medium'
                      : 'bg-gray-50 border-2 border-transparent text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {ledger.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {!isMobile && (
          <div className="p-4 border-t border-gray-200 bg-gray-50">
            <button
              onClick={handleApply}
              className="w-full px-4 py-3 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition"
            >
              Apply Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
