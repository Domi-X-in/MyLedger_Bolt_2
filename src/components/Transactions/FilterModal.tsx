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
  };

  const handleCategoryChange = (categoryId: string) => {
    onCategoryChange(categoryId);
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

  // Safe area padding for mobile
  const safeAreaBottom = isMobile ? 'pb-safe' : '';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4">
      <div
        className="fixed inset-0 bg-black bg-opacity-50 transition-opacity backdrop-blur-sm"
        onClick={onClose}
      />

      <div className={`relative bg-white w-full md:max-w-lg md:rounded-2xl rounded-t-2xl shadow-xl flex flex-col animate-slide-up ${isMobile ? 'max-h-[90vh] h-[85vh]' : 'max-h-[85vh]'}`}>
        <div className="flex items-center justify-between p-4 border-b border-gray-200 shrink-0">
          <h2 className="text-lg font-semibold text-gray-900">Filter Transactions</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Transaction Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Transaction Type
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => onFilterChange('all')}
                className={`px-4 py-3 text-sm font-medium rounded-lg transition ${filter === 'all'
                  ? 'bg-primary-600 text-white shadow-md'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
              >
                All
              </button>
              <button
                onClick={() => onFilterChange('income')}
                className={`px-4 py-3 text-sm font-medium rounded-lg transition ${filter === 'income'
                  ? 'bg-income-600 text-white shadow-md'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
              >
                Income
              </button>
              <button
                onClick={() => onFilterChange('expense')}
                className={`px-4 py-3 text-sm font-medium rounded-lg transition ${filter === 'expense'
                  ? 'bg-expense-600 text-white shadow-md'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
              >
                Expenses
              </button>
            </div>
          </div>

          {/* Ledger Account */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Ledger Account
            </label>
            <div className={`grid gap-2 ${isMobile ? 'grid-cols-2' : 'grid-cols-1'}`}>
              <button
                onClick={() => handleLedgerChange('all')}
                className={`text-left px-4 py-3 rounded-lg transition text-sm font-medium flex-shrink-0 ${selectedLedger === 'all'
                  ? 'bg-primary-50 border-2 border-primary-600 text-primary-900'
                  : 'bg-gray-50 border-2 border-transparent text-gray-700 hover:bg-gray-100'
                  }`}
              >
                All Ledgers
              </button>
              {ledgers.map((ledger) => (
                <button
                  key={ledger.id}
                  onClick={() => handleLedgerChange(ledger.id)}
                  className={`text-left px-4 py-3 rounded-lg transition text-sm font-medium truncate ${selectedLedger === ledger.id
                    ? 'bg-primary-50 border-2 border-primary-600 text-primary-900'
                    : 'bg-gray-50 border-2 border-transparent text-gray-700 hover:bg-gray-100'
                    }`}
                >
                  {ledger.name}
                </button>
              ))}
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Category
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200 appearance-none bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%236B7280%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E')] bg-[length:12px_12px] bg-[right_1rem_center] bg-no-repeat"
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

          {/* Transaction Date */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Transaction Date
            </label>
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={pendingStartDate}
                  max={pendingEndDate || undefined}
                  onChange={(e) => setPendingStartDate(e.target.value)}
                  className="flex-1 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200 min-w-0"
                />
                <span className="text-gray-400 font-medium">to</span>
                <input
                  type="date"
                  value={pendingEndDate}
                  min={pendingStartDate || undefined}
                  onChange={(e) => setPendingEndDate(e.target.value)}
                  className="flex-1 rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200 min-w-0"
                />
              </div>
              {(pendingStartDate || pendingEndDate) && (
                <button
                  type="button"
                  onClick={handleClearDates}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
                >
                  Clear Dates
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Footer with Apply Button - Always visible now */}
        <div className={`p-4 border-t border-gray-200 bg-gray-50 flex-shrink-0 ${safeAreaBottom}`}>
          <button
            onClick={handleApply}
            className="w-full px-4 py-3.5 bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-white font-semibold rounded-xl shadow-sm transition transform active:scale-[0.98]"
          >
            Apply Filters
          </button>
        </div>
      </div>
    </div>
  );
}
