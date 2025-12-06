import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { Database } from '../../lib/database.types';

type Ledger = Database['public']['Tables']['ledgers']['Row'];
type Category = Database['public']['Tables']['transaction_categories']['Row'];

interface FilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  ledgers: Ledger[];
  selectedLedger: string;
  onLedgerChange: (ledgerId: string) => void;
  filter: 'all' | 'income' | 'expense';
  onFilterChange: (filter: 'all' | 'income' | 'expense') => void;
  categories: Category[];
  selectedCategory: string;
  onCategoryChange: (categoryId: string) => void;
  startDate: string;
  endDate: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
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
  categories,
  selectedCategory,
  onCategoryChange,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  isMobile = false,
}: FilterModalProps) {
  if (!isOpen) return null;

  // Pending state for dates - only applied when user clicks Apply
  const [pendingStartDate, setPendingStartDate] = useState<string>(startDate);
  const [pendingEndDate, setPendingEndDate] = useState<string>(endDate);

  // Sync pending dates when modal opens or props change
  useEffect(() => {
    setPendingStartDate(startDate);
    setPendingEndDate(endDate);
  }, [startDate, endDate, isOpen]);

  const handleLedgerChange = (ledgerId: string) => {
    onLedgerChange(ledgerId);
    if (isMobile) {
      // Apply pending dates before closing modal
      onStartDateChange(pendingStartDate);
      onEndDateChange(pendingEndDate);
      onClose();
    }
  };

  const handleCategoryChange = (categoryId: string) => {
    onCategoryChange(categoryId);
    if (isMobile) {
      // Apply pending dates before closing modal
      onStartDateChange(pendingStartDate);
      onEndDateChange(pendingEndDate);
      onClose();
    }
  };

  const handleClearDates = () => {
    setPendingStartDate('');
    setPendingEndDate('');
  };

  const handleApply = () => {
    // Apply pending dates to actual filters
    onStartDateChange(pendingStartDate);
    onEndDateChange(pendingEndDate);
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
                className={`px-4 py-3 text-sm font-medium rounded-lg transition ${filter === 'all'
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
              >
                All
              </button>
              <button
                onClick={() => onFilterChange('income')}
                className={`px-4 py-3 text-sm font-medium rounded-lg transition ${filter === 'income'
                  ? 'bg-income-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
              >
                Income
              </button>
              <button
                onClick={() => onFilterChange('expense')}
                className={`px-4 py-3 text-sm font-medium rounded-lg transition ${filter === 'expense'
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
              Category
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
            >
              <option value="all">All Categories</option>
              <option value="uncategorized">Uncategorized</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Transaction Date
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="date"
                value={pendingStartDate}
                max={pendingEndDate || undefined}
                onChange={(e) => setPendingStartDate(e.target.value)}
                className="flex-1 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
              />
              <span className="text-center text-sm text-gray-500 sm:px-2">to</span>
              <input
                type="date"
                value={pendingEndDate}
                min={pendingStartDate || undefined}
                onChange={(e) => setPendingEndDate(e.target.value)}
                className="flex-1 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
              />
              {(pendingStartDate || pendingEndDate) && (
                <button
                  type="button"
                  onClick={handleClearDates}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 transition hover:bg-gray-100"
                >
                  Clear
                </button>
              )}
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
                  className={`w-full text-left px-4 py-3 rounded-lg transition ${selectedLedger === 'all'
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
                  className={`w-full text-left px-4 py-3 rounded-lg transition ${selectedLedger === ledger.id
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
