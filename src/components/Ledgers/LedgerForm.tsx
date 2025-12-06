import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';

type Ledger = Database['public']['Tables']['ledgers']['Row'];
type LedgerInsert = Database['public']['Tables']['ledgers']['Insert'];
type Currency = Database['public']['Tables']['currencies']['Row'];

interface LedgerFormProps {
  ledger?: Ledger;
  onClose: () => void;
  onSuccess: () => void;
}

const LEDGER_TYPES = ['cash', 'bank', 'credit_card', 'investment', 'asset', 'liability', 'other'];

export default function LedgerForm({ ledger, onClose, onSuccess }: LedgerFormProps) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    ledger_type: 'cash',
    currency_code: 'USD',
    initial_balance: '0.00',
    is_shared: false,
    is_crypto: false,
  });
  const [loading, setLoading] = useState(false);
  const [currencies, setCurrencies] = useState<Currency[]>([]);

  useEffect(() => {
    fetchCurrencies();

    if (ledger) {
      setFormData({
        name: ledger.name,
        description: ledger.description || '',
        ledger_type: ledger.ledger_type,
        currency_code: ledger.currency_code,
        initial_balance: '0.00',
        is_shared: ledger.is_shared,
        is_crypto: ledger.is_crypto || false,
      });
    }
  }, [ledger]);

  const fetchCurrencies = async () => {
    try {
      const { data, error } = await supabase
        .from('currencies')
        .select('*')
        .order('code');

      if (error) throw error;
      setCurrencies(data || []);
    } catch (error: any) {
      console.error('Failed to load currencies:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (ledger) {
        const { error } = await supabase
          .from('ledgers')
          .update({
            name: formData.name,
            description: formData.description || null,
            ledger_type: formData.ledger_type,
            currency_code: formData.currency_code,
            is_shared: formData.is_shared,
            is_crypto: formData.is_crypto,
          })
          .eq('id', ledger.id);

        if (error) throw error;
        toast.success('Ledger updated successfully');
      } else {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Not authenticated');

        const { data: newLedger, error: ledgerError } = await supabase
          .from('ledgers')
          .insert({
            name: formData.name,
            description: formData.description || null,
            ledger_type: formData.ledger_type,
            currency_code: formData.currency_code,
            owner_id: user.id,
            is_shared: formData.is_shared,
            is_crypto: formData.is_crypto,
          })
          .select()
          .single();

        if (ledgerError) throw ledgerError;

        const initialBalanceInput = formData.initial_balance.trim();
        const initialBalance = initialBalanceInput === '' ? 0 : Number(initialBalanceInput);

        if (!Number.isFinite(initialBalance)) {
          throw new Error('Initial balance must be a valid number');
        }

        if (initialBalance !== 0 && newLedger) {
          const { error: balanceError } = await supabase
            .from('ledger_balances')
            .insert({
              ledger_id: newLedger.id,
              balance: initialBalance,
            });

          if (balanceError) throw balanceError;
        }

        toast.success('Ledger created successfully');
      }

      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error(error.message || 'Failed to save ledger');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-black dark:bg-opacity-70 flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-ledger-slate rounded-lg shadow-xl max-w-md w-full">
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            {ledger ? 'Edit Ledger' : 'Create New Ledger'}
          </h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
          >
            <X className="h-5 w-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Ledger Name *
            </label>
            <input
              id="name"
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-ledger-charcoal text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-primary-500 dark:focus:ring-ledger-purple focus:border-transparent"
              placeholder="e.g., Main Checking Account"
            />
          </div>

          <div>
            <label htmlFor="ledger_type" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Type *
            </label>
            <select
              id="ledger_type"
              value={formData.ledger_type}
              onChange={(e) => setFormData({ ...formData, ledger_type: e.target.value })}
              required
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-ledger-charcoal text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-primary-500 dark:focus:ring-ledger-purple focus:border-transparent"
            >
              {LEDGER_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="currency_code" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Currency *
            </label>
            <select
              id="currency_code"
              value={formData.currency_code}
              onChange={(e) => setFormData({ ...formData, currency_code: e.target.value })}
              required
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-ledger-charcoal text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-primary-500 dark:focus:ring-ledger-purple focus:border-transparent"
            >
              {currencies.map((currency) => (
                <option key={currency.code} value={currency.code}>
                  {currency.code} - {currency.name} ({currency.symbol})
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              All transactions will be recorded in this currency
            </p>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Description
            </label>
            <textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-ledger-charcoal text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-primary-500 dark:focus:ring-ledger-purple focus:border-transparent"
              placeholder="Optional description..."
            />
          </div>

          {!ledger && (
            <div>
              <label htmlFor="initial_balance" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Initial Balance
              </label>
              <input
                id="initial_balance"
                type="number"
                step="0.01"
                value={formData.initial_balance}
                onChange={(e) => setFormData({ ...formData, initial_balance: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-ledger-charcoal text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-primary-500 dark:focus:ring-ledger-purple focus:border-transparent"
                placeholder="0.00"
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Enter the current balance for this ledger
              </p>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center">
              <input
                id="is_shared"
                type="checkbox"
                checked={formData.is_shared}
                onChange={(e) => setFormData({ ...formData, is_shared: e.target.checked })}
                className="h-4 w-4 text-primary-600 dark:text-ledger-purple focus:ring-primary-500 dark:focus:ring-ledger-purple border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-ledger-charcoal"
              />
              <label htmlFor="is_shared" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                Allow sharing with other users
              </label>
            </div>

            <div className="flex items-center">
              <input
                id="is_crypto"
                type="checkbox"
                checked={formData.is_crypto}
                onChange={(e) => setFormData({ ...formData, is_crypto: e.target.checked })}
                className="h-4 w-4 text-primary-600 dark:text-ledger-purple focus:ring-primary-500 dark:focus:ring-ledger-purple border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-ledger-charcoal"
              />
              <label htmlFor="is_crypto" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                Crypto Ledger (Support 8 decimal places)
              </label>
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-primary-600 dark:bg-ledger-purple hover:bg-primary-700 dark:hover:bg-ledger-purple/90 text-white font-semibold rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Saving...' : ledger ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
