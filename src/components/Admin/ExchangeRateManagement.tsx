import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import toast from 'react-hot-toast';
import { Edit2, Trash2, Plus } from 'lucide-react';

type Currency = Database['public']['Tables']['currencies']['Row'];
type ExchangeRate = Database['public']['Tables']['exchange_rates']['Row'];

interface ExchangeRateWithCurrency extends ExchangeRate {
  from_currency_name?: string;
  from_currency_symbol?: string;
}

export default function ExchangeRateManagement() {
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [exchangeRates, setExchangeRates] = useState<ExchangeRateWithCurrency[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingRate, setEditingRate] = useState<ExchangeRateWithCurrency | null>(null);
  const [formData, setFormData] = useState({
    from_currency: '',
    to_currency: 'USD',
    rate: '',
    effective_date: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);

      const [currenciesRes, ratesRes] = await Promise.all([
        supabase.from('currencies').select('*').order('code'),
        supabase
          .from('exchange_rates')
          .select('*')
          .order('effective_date', { ascending: false })
      ]);

      if (currenciesRes.error) throw currenciesRes.error;
      if (ratesRes.error) throw ratesRes.error;

      setCurrencies(currenciesRes.data || []);

      const ratesWithCurrency = (ratesRes.data || []).map(rate => {
        const currency = currenciesRes.data?.find(c => c.code === rate.from_currency);
        return {
          ...rate,
          from_currency_name: currency?.name,
          from_currency_symbol: currency?.symbol
        };
      });

      setExchangeRates(ratesWithCurrency);
    } catch (error: any) {
      toast.error('Failed to load data: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.from_currency || !formData.rate) {
      toast.error('Please fill all required fields');
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const rateData = {
        from_currency: formData.from_currency,
        to_currency: formData.to_currency,
        rate: parseFloat(formData.rate),
        effective_date: new Date(formData.effective_date).toISOString(),
        created_by: user.id
      };

      if (editingRate) {
        const { error } = await supabase
          .from('exchange_rates')
          .update(rateData)
          .eq('id', editingRate.id);

        if (error) throw error;
        toast.success('Exchange rate updated successfully');
      } else {
        const { error } = await supabase
          .from('exchange_rates')
          .insert(rateData);

        if (error) throw error;
        toast.success('Exchange rate added successfully');
      }

      setShowAddForm(false);
      setEditingRate(null);
      setFormData({
        from_currency: '',
        to_currency: 'USD',
        rate: '',
        effective_date: new Date().toISOString().split('T')[0]
      });
      fetchData();
    } catch (error: any) {
      toast.error('Failed to save exchange rate: ' + error.message);
    }
  };

  const handleEdit = (rate: ExchangeRateWithCurrency) => {
    setEditingRate(rate);
    setFormData({
      from_currency: rate.from_currency,
      to_currency: rate.to_currency,
      rate: rate.rate.toString(),
      effective_date: new Date(rate.effective_date).toISOString().split('T')[0]
    });
    setShowAddForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this exchange rate?')) return;

    try {
      const { error } = await supabase
        .from('exchange_rates')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast.success('Exchange rate deleted successfully');
      fetchData();
    } catch (error: any) {
      toast.error('Failed to delete exchange rate: ' + error.message);
    }
  };

  const handleCancel = () => {
    setShowAddForm(false);
    setEditingRate(null);
    setFormData({
      from_currency: '',
      to_currency: 'USD',
      rate: '',
      effective_date: new Date().toISOString().split('T')[0]
    });
  };

  const getLatestRates = () => {
    const latestRates = new Map<string, ExchangeRateWithCurrency>();

    exchangeRates.forEach(rate => {
      const key = `${rate.from_currency}-${rate.to_currency}`;
      if (!latestRates.has(key)) {
        latestRates.set(key, rate);
      }
    });

    return Array.from(latestRates.values());
  };

  if (loading) {
    return <div className="text-center py-8">Loading exchange rates...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Exchange Rate Management</h2>
          <p className="text-sm text-gray-600 mt-1">
            Manage currency exchange rates for multi-currency support
          </p>
        </div>
        {!showAddForm && (
          <button
            onClick={() => setShowAddForm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Exchange Rate
          </button>
        )}
      </div>

      {showAddForm && (
        <div className="bg-white p-6 rounded-lg shadow-md border border-gray-200">
          <h3 className="text-lg font-semibold mb-4">
            {editingRate ? 'Edit Exchange Rate' : 'Add New Exchange Rate'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  From Currency
                </label>
                <select
                  value={formData.from_currency}
                  onChange={(e) => setFormData({ ...formData, from_currency: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                >
                  <option value="">Select currency</option>
                  {currencies.map(currency => (
                    <option key={currency.code} value={currency.code}>
                      {currency.code} - {currency.name} ({currency.symbol})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  To Currency
                </label>
                <select
                  value={formData.to_currency}
                  onChange={(e) => setFormData({ ...formData, to_currency: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-100"
                  disabled
                >
                  <option value="USD">USD - US Dollar ($)</option>
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  All rates are converted to USD
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Exchange Rate
                </label>
                <input
                  type="number"
                  step="0.000001"
                  value={formData.rate}
                  onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
                  placeholder="e.g., 0.012 for INR"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  How many USD equals 1 unit of the from currency
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Effective Date
                </label>
                <input
                  type="date"
                  value={formData.effective_date}
                  onChange={(e) => setFormData({ ...formData, effective_date: e.target.value })}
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
                {editingRate ? 'Update Rate' : 'Add Rate'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Current Exchange Rates</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Currency
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Rate (to USD)
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Effective Date
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {getLatestRates().map((rate) => (
                <tr key={rate.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {rate.from_currency}
                        </div>
                        <div className="text-sm text-gray-500">
                          {rate.from_currency_name}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      1 {rate.from_currency} = ${rate.rate.toFixed(6)} USD
                    </div>
                    <div className="text-xs text-gray-500">
                      $1 USD = {(1 / rate.rate).toFixed(2)} {rate.from_currency}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(rate.effective_date).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onClick={() => handleEdit(rate)}
                      className="text-blue-600 hover:text-blue-900 mr-4"
                    >
                      <Edit2 className="w-4 h-4 inline" />
                    </button>
                    <button
                      onClick={() => handleDelete(rate.id)}
                      className="text-red-600 hover:text-red-900"
                    >
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="text-sm font-semibold text-blue-900 mb-2">How Exchange Rates Work</h4>
        <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
          <li>All exchange rates are converted to USD as the base currency</li>
          <li>Enter the rate as: 1 unit of your currency = X USD</li>
          <li>Example: For INR at 83 to 1 USD, enter 0.012048 (1/83)</li>
          <li>The system uses the most recent rate as of the transaction date</li>
          <li>Historical rates are preserved for accurate reporting</li>
        </ul>
      </div>
    </div>
  );
}
