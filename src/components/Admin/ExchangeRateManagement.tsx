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
    return (
      <div className="rounded-3xl border border-white/10 bg-white/80 px-6 py-10 text-center text-slate-500 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/80 dark:text-white/70">
        Loading exchange rates...
      </div>
    );
  }

  const latestRates = getLatestRates();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/70 px-5 py-4 text-sm text-slate-500 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-white/5 dark:text-white/60 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-ledger-purple">Exchange rates</p>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">{latestRates.length} tracked</p>
        </div>
        {!showAddForm && (
          <button
            onClick={() => setShowAddForm(true)}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-ledger-accent to-ledger-purple px-4 py-2 text-sm font-semibold text-white shadow-glow transition hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            Add Exchange Rate
          </button>
        )}
      </div>

      {showAddForm && (
        <div className="rounded-3xl border border-white/10 bg-white/95 px-6 py-6 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/70">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
            {editingRate ? 'Edit Exchange Rate' : 'Add New Exchange Rate'}
          </h3>
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600 dark:text-white/70">
                  From Currency
                </label>
                <select
                  value={formData.from_currency}
                  onChange={(e) => setFormData({ ...formData, from_currency: e.target.value })}
                  className="w-full rounded-2xl border border-white/30 bg-white/70 px-4 py-2 text-sm text-slate-900 shadow-inner shadow-black/5 focus:border-ledger-purple focus:outline-none focus:ring-2 focus:ring-ledger-purple/40 dark:border-white/10 dark:bg-white/10 dark:text-white"
                  required
                >
                  <option value="">Select currency</option>
                  {currencies.map((currency) => (
                    <option key={currency.code} value={currency.code}>
                      {currency.code} - {currency.name} ({currency.symbol})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600 dark:text-white/70">
                  To Currency
                </label>
                <select
                  value={formData.to_currency}
                  onChange={(e) => setFormData({ ...formData, to_currency: e.target.value })}
                  className="w-full rounded-2xl border border-white/30 bg-slate-100/80 px-4 py-2 text-sm text-slate-500 shadow-inner shadow-black/5 dark:border-white/10 dark:bg-white/5 dark:text-white/70"
                  disabled
                >
                  <option value="USD">USD - US Dollar ($)</option>
                </select>
                <p className="mt-1 text-xs text-slate-500 dark:text-white/60">All rates are converted to USD</p>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600 dark:text-white/70">
                  Exchange Rate
                </label>
                <input
                  type="number"
                  step="0.000001"
                  value={formData.rate}
                  onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
                  placeholder="e.g., 0.012 for INR"
                  className="w-full rounded-2xl border border-white/30 bg-white/70 px-4 py-2 text-sm text-slate-900 shadow-inner shadow-black/5 focus:border-ledger-purple focus:outline-none focus:ring-2 focus:ring-ledger-purple/40 dark:border-white/10 dark:bg-white/10 dark:text-white"
                  required
                />
                <p className="mt-1 text-xs text-slate-500 dark:text-white/60">1 unit of currency = X USD</p>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600 dark:text-white/70">
                  Effective Date
                </label>
                <input
                  type="date"
                  value={formData.effective_date}
                  onChange={(e) => setFormData({ ...formData, effective_date: e.target.value })}
                  className="w-full rounded-2xl border border-white/30 bg-white/70 px-4 py-2 text-sm text-slate-900 shadow-inner shadow-black/5 focus:border-ledger-purple focus:outline-none focus:ring-2 focus:ring-ledger-purple/40 dark:border-white/10 dark:bg-white/10 dark:text-white"
                  required
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={handleCancel}
                className="rounded-2xl border border-transparent px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-white dark:hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-2xl bg-gradient-to-r from-ledger-accent to-ledger-purple px-6 py-2 text-sm font-semibold text-white shadow-glow transition hover:opacity-90"
              >
                {editingRate ? 'Update Rate' : 'Add Rate'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="rounded-3xl border border-white/10 bg-white/95 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/70">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4 dark:border-white/5">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Current Exchange Rates</h3>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400 dark:text-white/40">USD base</p>
        </div>
        <div className="overflow-x-auto rounded-3xl">
          <table className="min-w-full text-left text-sm text-slate-600 dark:text-white/70">
            <thead className="bg-white/70 text-xs uppercase tracking-wide text-slate-500 dark:bg-white/5 dark:text-white/50">
              <tr>
                <th className="px-6 py-3 font-semibold">Currency</th>
                <th className="px-6 py-3 font-semibold">Rate (to USD)</th>
                <th className="px-6 py-3 font-semibold">Effective Date</th>
                <th className="px-6 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/40 dark:divide-white/10">
              {latestRates.map((rate) => (
                <tr key={rate.id} className="transition hover:bg-ledger-purple/5 dark:hover:bg-white/5">
                  <td className="px-6 py-4">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{rate.from_currency}</div>
                    <div className="text-xs text-slate-500 dark:text-white/60">{rate.from_currency_name}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-slate-900 dark:text-white">
                      1 {rate.from_currency} = ${rate.rate.toFixed(6)} {rate.to_currency}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-white/60">
                      $1 {rate.to_currency} = {(1 / rate.rate).toFixed(8)} {rate.from_currency}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-slate-500 dark:text-white/60">
                    {new Date(rate.effective_date).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-right text-sm font-medium">
                    <div className="flex justify-end gap-3">
                      <button
                        onClick={() => handleEdit(rate)}
                        className="text-ledger-purple transition hover:text-ledger-accent"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(rate.id)}
                        className="text-red-500 transition hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {latestRates.length === 0 && (
          <div className="px-6 py-8 text-center text-sm text-slate-500 dark:text-white/60">
            No exchange rates found. Add a rate to begin conversions.
          </div>
        )}
      </div>

      <div className="rounded-3xl border border-ledger-purple/30 bg-ledger-purple/10 px-6 py-4 text-sm text-ledger-purple dark:border-white/10 dark:bg-ledger-purple/5 dark:text-white/80">
        <h4 className="text-base font-semibold">How Exchange Rates Work</h4>
        <ul className="mt-2 space-y-1 text-slate-600 dark:text-white/80">
          <li>All exchange rates use USD as the base currency.</li>
          <li>Enter the rate as: <span className="font-semibold">1 unit of currency = X USD</span>.</li>
          <li>Example: For INR at 83 to 1 USD, enter <span className="font-mono">0.012048</span>.</li>
          <li>The most recent rate by effective date powers reporting.</li>
          <li>Historical rates stay available for audits.</li>
        </ul>
      </div>
    </div>
  );
}
