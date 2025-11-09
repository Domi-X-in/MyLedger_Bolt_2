import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

type Category = Database['public']['Tables']['transaction_categories']['Row'];
type TransactionType = Database['public']['Tables']['transaction_types']['Row'];
type Ledger = Database['public']['Tables']['ledgers']['Row'];
type Transaction = Database['public']['Tables']['transactions']['Row'];
type Currency = Database['public']['Tables']['currencies']['Row'];

interface TransactionFormProps {
  transaction?: Transaction & {
    category: { id: string; name: string } | null;
    transaction_type: { id: string; name: string } | null;
  };
  defaultLedgerId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function TransactionForm({ transaction, defaultLedgerId, onClose, onSuccess }: TransactionFormProps) {
  const now = new Date();
  const transactionDate = transaction ? new Date(transaction.transaction_date) : now;

  const [formData, setFormData] = useState({
    description: transaction?.description || '',
    amount: transaction ? Math.abs(transaction.amount).toString() : '',
    transaction_date: format(transactionDate, 'yyyy-MM-dd'),
    transaction_time: format(transactionDate, 'HH:mm'),
    category_id: transaction?.category_id || '',
    transaction_type_id: transaction?.type_id || '',
    ledger_id: transaction?.ledger_id || defaultLedgerId || '',
    notes: transaction?.notes || '',
    is_income: transaction ? transaction.amount > 0 : true,
    currency_code: transaction?.currency_code || 'INR',
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactionTypes, setTransactionTypes] = useState<TransactionType[]>([]);
  const [ledgers, setLedgers] = useState<Ledger[]>([]);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [loading, setLoading] = useState(false);

  const selectedCurrency = currencies.find(currency => currency.code === formData.currency_code) || null;

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [categoriesRes, typesRes, ledgersRes, currenciesRes] = await Promise.all([
        supabase.from('transaction_categories').select('*').order('name'),
        supabase.from('transaction_types').select('*').order('name'),
        supabase.from('ledgers').select('*').eq('is_archived', false).order('name'),
        supabase.from('currencies').select('*').order('code'),
      ]);

      if (categoriesRes.data) setCategories(categoriesRes.data);
      if (typesRes.data) setTransactionTypes(typesRes.data);
      if (ledgersRes.data) setLedgers(ledgersRes.data);
      if (currenciesRes.data) setCurrencies(currenciesRes.data);
    } catch (error: any) {
      toast.error('Failed to load form data');
      console.error(error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const amount = parseFloat(formData.amount);
      const finalAmount = formData.is_income ? Math.abs(amount) : -Math.abs(amount);

      // Parse date and time components
      const [year, month, day] = formData.transaction_date.split('-').map(Number);
      const [hours, minutes] = formData.transaction_time.split(':').map(Number);

      // Create Date object in local timezone, then convert to ISO (UTC)
      const localDateTime = new Date(year, month - 1, day, hours, minutes, 0);
      const transactionDateTime = localDateTime.toISOString();

      const currencyCode = formData.currency_code || 'INR';

      const entryType = formData.is_income ? 'debit' : 'credit';
      const counterEntryType = formData.is_income ? 'credit' : 'debit';
      const entryAmount = Math.abs(finalAmount);
      const entryInputs = [
        {
          ledger_id: formData.ledger_id,
          entry_type: entryType,
          amount: entryAmount,
          description: formData.description,
        },
        {
          ledger_id: formData.ledger_id,
          entry_type: counterEntryType,
          amount: entryAmount,
          description: `${formData.is_income ? 'Income' : 'Expense'} offset`,
        }
      ];

      if (transaction) {
        const { error: updateError } = await supabase.rpc('update_transaction_with_entries', {
          p_transaction_id: transaction.id,
          transaction_input: {
            description: formData.description,
            amount: finalAmount,
            transaction_date: transactionDateTime,
            category_id: formData.category_id || null,
            type_id: formData.transaction_type_id || null,
            ledger_id: formData.ledger_id,
            currency_code: currencyCode,
          },
          entry_inputs: entryInputs,
        });

        if (updateError) throw updateError;

        toast.success('Transaction updated successfully');
      } else {
        const { error: createError } = await supabase.rpc('create_transaction_with_entries', {
          transaction_input: {
            description: formData.description,
            amount: finalAmount,
            transaction_date: transactionDateTime,
            category_id: formData.category_id || null,
            type_id: formData.transaction_type_id || null,
            ledger_id: formData.ledger_id,
            currency_code: currencyCode,
            created_by: user.id,
          },
          entry_inputs: entryInputs,
        });

        if (createError) throw createError;

        toast.success('Transaction created successfully');
      }

      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error(error.message || (transaction ? 'Failed to update transaction' : 'Failed to create transaction'));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200 sticky top-0 bg-white">
          <h2 className="text-xl font-semibold text-gray-900">{transaction ? 'Edit Transaction' : 'Add Transaction'}</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-lg transition"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => setFormData({ ...formData, is_income: true })}
              className={`flex-1 py-3 rounded-lg font-semibold transition ${
                formData.is_income
                  ? 'bg-income-600 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              <div className="flex flex-col items-center">
                <span>Income</span>
                <span className={`text-[10px] mt-0.5 font-normal ${
                  formData.is_income ? 'text-white/80' : 'text-gray-500'
                }`}>Money is coming in</span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setFormData({ ...formData, is_income: false })}
              className={`flex-1 py-3 rounded-lg font-semibold transition ${
                !formData.is_income
                  ? 'bg-expense-600 text-white'
                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
              }`}
            >
              <div className="flex flex-col items-center">
                <span>Expense</span>
                <span className={`text-[10px] mt-0.5 font-normal ${
                  !formData.is_income ? 'text-white/80' : 'text-gray-500'
                }`}>Money is going out</span>
              </div>
            </button>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
              Description *
            </label>
            <input
              id="description"
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              required
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              placeholder="e.g., Grocery shopping"
            />
          </div>

          <div>
            <label htmlFor="amount" className="block text-sm font-medium text-gray-700 mb-2">
              Amount *
              {selectedCurrency && (
                <span className="ml-2 text-xs text-gray-500">
                  ({selectedCurrency.code})
                </span>
              )}
            </label>
            <div className="relative">
              {selectedCurrency && (
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
                  {selectedCurrency.symbol}
                </span>
              )}
              <input
                id="amount"
                type="number"
                step="0.01"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                required
                className={`w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent ${
                  selectedCurrency ? 'pl-8' : ''
                }`}
                placeholder="0.00"
              />
            </div>
          </div>

          <div>
            <label htmlFor="currency_code" className="block text-sm font-medium text-gray-700 mb-2">
              Currency *
            </label>
            <select
              id="currency_code"
              value={formData.currency_code}
              onChange={(e) => setFormData({ ...formData, currency_code: e.target.value })}
              required
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value="">Select a currency</option>
              {currencies.map((currency) => (
                <option key={currency.code} value={currency.code}>
                  {currency.code} — {currency.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="transaction_date" className="block text-sm font-medium text-gray-700 mb-2">
                Date *
              </label>
              <input
                id="transaction_date"
                type="date"
                value={formData.transaction_date}
                onChange={(e) => setFormData({ ...formData, transaction_date: e.target.value })}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>

            <div>
              <label htmlFor="transaction_time" className="block text-sm font-medium text-gray-700 mb-2">
                Time *
              </label>
              <input
                id="transaction_time"
                type="time"
                value={formData.transaction_time}
                onChange={(e) => setFormData({ ...formData, transaction_time: e.target.value })}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ledger_id" className="block text-sm font-medium text-gray-700 mb-2">
              Ledger *
            </label>
            <select
              id="ledger_id"
              value={formData.ledger_id}
              onChange={(e) => setFormData({ ...formData, ledger_id: e.target.value })}
              required
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value="">Select a ledger</option>
              {ledgers.map((ledger) => (
                <option key={ledger.id} value={ledger.id}>
                  {ledger.name} ({ledger.currency_code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="category_id" className="block text-sm font-medium text-gray-700 mb-2">
              Category
            </label>
            <select
              id="category_id"
              value={formData.category_id}
              onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value="">None</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-2">
              Notes
            </label>
            <textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              placeholder="Optional notes..."
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (transaction ? 'Updating...' : 'Creating...') : (transaction ? 'Update Transaction' : 'Create Transaction')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
