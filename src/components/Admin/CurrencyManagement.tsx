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
    return (
      <div className="rounded-3xl border border-white/10 bg-white/80 px-6 py-10 text-center text-slate-500 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/80 dark:text-white/70">
        Loading currencies...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/70 px-5 py-4 text-sm text-slate-500 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-white/5 dark:text-white/60 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-ledger-purple">Currencies</p>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">{currencies.length} active</p>
        </div>
        {!showAddForm && (
          <button
            onClick={() => setShowAddForm(true)}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-ledger-accent to-ledger-purple px-4 py-2 text-sm font-semibold text-white shadow-glow transition hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            Add Currency
          </button>
        )}
      </div>

      {showAddForm && (
        <div className="rounded-3xl border border-white/10 bg-white/95 px-6 py-6 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/70">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
            {editingCurrency ? 'Edit Currency' : 'Add New Currency'}
          </h3>
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600 dark:text-white/70">
                  Currency Code *
                </label>
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  placeholder="SAR"
                  maxLength={3}
                  className="w-full rounded-2xl border border-white/30 bg-white/70 px-4 py-2 text-sm uppercase text-slate-900 shadow-inner shadow-black/5 focus:border-ledger-purple focus:outline-none focus:ring-2 focus:ring-ledger-purple/40 dark:border-white/10 dark:bg-white/10 dark:text-white"
                  disabled={!!editingCurrency}
                  required
                />
                <p className="mt-1 text-xs text-slate-500 dark:text-white/60">3-letter ISO code (e.g., SAR, CHF)</p>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600 dark:text-white/70">
                  Currency Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Saudi Riyal"
                  className="w-full rounded-2xl border border-white/30 bg-white/70 px-4 py-2 text-sm text-slate-900 shadow-inner shadow-black/5 focus:border-ledger-purple focus:outline-none focus:ring-2 focus:ring-ledger-purple/40 dark:border-white/10 dark:bg-white/10 dark:text-white"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600 dark:text-white/70">
                  Symbol *
                </label>
                <input
                  type="text"
                  value={formData.symbol}
                  onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                  placeholder="﷼ or SR"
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
                {editingCurrency ? 'Update Currency' : 'Add Currency'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="rounded-3xl border border-white/10 bg-white/95 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/70">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4 dark:border-white/5">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Available Currencies</h3>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400 dark:text-white/40">Sorted by code</p>
        </div>
        <div className="overflow-x-auto rounded-3xl">
          <table className="min-w-full text-left text-sm text-slate-600 dark:text-white/70">
            <thead className="bg-white/70 text-xs uppercase tracking-wide text-slate-500 dark:bg-white/5 dark:text-white/50">
              <tr>
                <th className="px-6 py-3 font-semibold">Code</th>
                <th className="px-6 py-3 font-semibold">Name</th>
                <th className="px-6 py-3 font-semibold">Symbol</th>
                <th className="px-6 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/40 dark:divide-white/10">
              {currencies.map((currency) => (
                <tr key={currency.code} className="transition hover:bg-ledger-purple/5 dark:hover:bg-white/5">
                  <td className="px-6 py-4 font-semibold text-slate-900 dark:text-white">{currency.code}</td>
                  <td className="px-6 py-4 text-slate-600 dark:text-white/70">{currency.name}</td>
                  <td className="px-6 py-4 text-slate-600 dark:text-white/70">{currency.symbol}</td>
                  <td className="px-6 py-4 text-right text-sm font-medium">
                    <div className="flex justify-end gap-3">
                      <button
                        onClick={() => handleEdit(currency)}
                        className="text-ledger-purple transition hover:text-ledger-accent"
                        title="Edit currency"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(currency.code)}
                        className="text-red-500 transition hover:text-red-700"
                        title="Delete currency"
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

        {currencies.length === 0 && (
          <div className="px-6 py-8 text-center text-sm text-slate-500 dark:text-white/60">
            No currencies found. Add your first currency to get started.
          </div>
        )}
      </div>

      <div className="rounded-3xl border border-ledger-purple/30 bg-ledger-purple/10 px-6 py-4 text-sm text-ledger-purple dark:border-white/10 dark:bg-ledger-purple/5 dark:text-white/80">
        <h4 className="text-base font-semibold">Common Currencies</h4>
        <div className="mt-2 space-y-1">
          <p>
            <strong>SAR</strong> - Saudi Riyal (﷼ or SR)
          </p>
          <p>
            <strong>CHF</strong> - Swiss Franc (CHF or Fr.)
          </p>
          <p>
            <strong>AED</strong> - UAE Dirham (د.إ or AED)
          </p>
          <p>
            <strong>CNY</strong> - Chinese Yuan (¥)
          </p>
          <p>
            <strong>SGD</strong> - Singapore Dollar (S$)
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-white/60">
            After adding a currency, remember to add its exchange rate in the Exchange Rate Management section.
          </p>
        </div>
      </div>
    </div>
  );
}
