import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import toast from 'react-hot-toast';
import { Edit2, Trash2, Plus } from 'lucide-react';

type Currency = Database['public']['Tables']['currencies']['Row'];

export default function CurrencyManagement() {
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingCurrency, setEditingCurrency] = useState<Currency | null>(null);
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    symbol: ''
  });

  useEffect(() => {
    fetchCurrencies();
  }, []);

  const fetchCurrencies = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('currencies')
        .select('*')
        .order('code');

      if (error) throw error;
      setCurrencies(data || []);
    } catch (error: any) {
      toast.error('Failed to load currencies: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.code || !formData.name || !formData.symbol) {
      toast.error('Please fill all required fields');
      return;
    }

    const code = formData.code.toUpperCase().trim();
    if (!/^[A-Z]{3}$/.test(code)) {
      toast.error('Currency code must be exactly 3 uppercase letters (e.g., SAR, CHF)');
      return;
    }

    try {
      if (editingCurrency) {
        const { error } = await supabase
          .from('currencies')
          .update({
            name: formData.name.trim(),
            symbol: formData.symbol.trim()
          })
          .eq('code', editingCurrency.code);

        if (error) throw error;
        toast.success('Currency updated successfully');
      } else {
        const { error } = await supabase
          .from('currencies')
          .insert({
            code,
            name: formData.name.trim(),
            symbol: formData.symbol.trim()
          });

        if (error) {
          if (error.code === '23505') {
            toast.error('Currency code already exists');
          } else {
            throw error;
          }
          return;
        }
        toast.success('Currency added successfully');
      }

      setShowAddForm(false);
      setEditingCurrency(null);
      setFormData({ code: '', name: '', symbol: '' });
      fetchCurrencies();
    } catch (error: any) {
      toast.error('Failed to save currency: ' + error.message);
    }
  };

  const handleEdit = (currency: Currency) => {
    setEditingCurrency(currency);
    setFormData({
      code: currency.code,
      name: currency.name,
      symbol: currency.symbol
    });
    setShowAddForm(true);
  };

  const handleDelete = async (code: string) => {
    if (!confirm(`Are you sure you want to delete currency ${code}? This will also delete all associated exchange rates.`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('currencies')
        .delete()
        .eq('code', code);

      if (error) throw error;
      toast.success('Currency deleted successfully');
      fetchCurrencies();
    } catch (error: any) {
      toast.error('Failed to delete currency: ' + error.message);
    }
  };

  const handleCancel = () => {
    setShowAddForm(false);
    setEditingCurrency(null);
    setFormData({ code: '', name: '', symbol: '' });
  };

  if (loading) {
    return <div className="text-center py-8">Loading currencies...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Currency Management</h2>
          <p className="text-sm text-gray-600 mt-1">
            Add and manage currencies for multi-currency support
          </p>
        </div>
        {!showAddForm && (
          <button
            onClick={() => setShowAddForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Currency
          </button>
        )}
      </div>

      {showAddForm && (
        <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200">
          <h3 className="text-lg font-semibold mb-4">
            {editingCurrency ? 'Edit Currency' : 'Add New Currency'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Currency Code *
                </label>
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  placeholder="SAR"
                  maxLength={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent uppercase"
                  disabled={!!editingCurrency}
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  3-letter ISO code (e.g., SAR, CHF)
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Currency Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Saudi Riyal"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Symbol *
                </label>
                <input
                  type="text"
                  value={formData.symbol}
                  onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                  placeholder="﷼ or SR"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                {editingCurrency ? 'Update Currency' : 'Add Currency'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Available Currencies</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Code
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Symbol
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {currencies.map((currency) => (
                <tr key={currency.code} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-semibold text-gray-900">
                      {currency.code}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {currency.name}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {currency.symbol}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onClick={() => handleEdit(currency)}
                      className="text-blue-600 hover:text-blue-900 mr-4"
                      title="Edit currency"
                    >
                      <Edit2 className="w-4 h-4 inline" />
                    </button>
                    <button
                      onClick={() => handleDelete(currency.code)}
                      className="text-red-600 hover:text-red-900"
                      title="Delete currency"
                    >
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {currencies.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              No currencies found. Add your first currency to get started.
            </div>
          )}
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="text-sm font-semibold text-blue-900 mb-2">Common Currencies</h4>
        <div className="text-sm text-blue-800 space-y-1">
          <p><strong>SAR</strong> - Saudi Riyal (﷼ or SR)</p>
          <p><strong>CHF</strong> - Swiss Franc (CHF or Fr.)</p>
          <p><strong>AED</strong> - UAE Dirham (د.إ or AED)</p>
          <p><strong>CNY</strong> - Chinese Yuan (¥)</p>
          <p><strong>SGD</strong> - Singapore Dollar (S$)</p>
          <p className="mt-2 text-xs">After adding a currency, remember to add its exchange rate in the Exchange Rate Management section below.</p>
        </div>
      </div>
    </div>
  );
}
