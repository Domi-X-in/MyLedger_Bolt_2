import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { convertCurrency } from '../../utils/currencyConverter';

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
  const selectedLedger = ledgers.find((ledger) => ledger.id === formData.ledger_id) || null;
  const isCryptoLedger = Boolean(selectedLedger?.is_crypto);
  const normalizedLedgerCurrency = selectedLedger?.currency_code
    ? selectedLedger.currency_code.toUpperCase()
    : null;

  const selectedCurrency = currencies.find(currency => currency.code === formData.currency_code) || null;
  const labelClass = 'mb-2 block text-sm font-medium text-slate-600 dark:text-white/70';
  const inputClass =
    'w-full rounded-2xl border border-white/30 bg-white/70 px-4 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-inner shadow-black/5 focus:border-ledger-purple focus:outline-none focus:ring-2 focus:ring-ledger-purple/30 dark:border-white/10 dark:bg-white/5 dark:text-white dark:placeholder:text-white/40';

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

  useEffect(() => {
    if (transaction) return;
    if (!formData.ledger_id) return;

    const ledger = ledgers.find((item) => item.id === formData.ledger_id);
    if (!ledger?.currency_code) return;

    const normalizedLedgerCurrencyCode = ledger.currency_code.toUpperCase();

    setFormData((prev) => {
      if ((prev.currency_code || '').toUpperCase() === normalizedLedgerCurrencyCode) {
        return prev;
      }

      return {
        ...prev,
        currency_code: normalizedLedgerCurrencyCode,
      };
    });
  }, [transaction, formData.ledger_id, ledgers]);

  useEffect(() => {
    if (!isCryptoLedger || !normalizedLedgerCurrency) return;
    const normalizedCurrency = (formData.currency_code || '').toUpperCase();

    if (normalizedCurrency !== normalizedLedgerCurrency && normalizedCurrency !== 'USD') {
      setFormData((prev) => ({
        ...prev,
        currency_code: normalizedLedgerCurrency,
      }));
    }
  }, [isCryptoLedger, normalizedLedgerCurrency, formData.currency_code]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const amount = parseFloat(formData.amount);
      const finalAmount = formData.is_income ? Math.abs(amount) : -Math.abs(amount);

      if (!selectedLedger) {
        throw new Error('Please select a ledger');
      }

      // Parse date and time components
      const [year, month, day] = formData.transaction_date.split('-').map(Number);
      const [hours, minutes] = formData.transaction_time.split(':').map(Number);

      // Create Date object in local timezone, then convert to ISO (UTC)
      const localDateTime = new Date(year, month - 1, day, hours, minutes, 0);
      const transactionDateTime = localDateTime.toISOString();

      const inputCurrencyCode = (formData.currency_code || 'INR').toUpperCase();
      const transactionDateForRates = formData.transaction_date;

      let currencyCode = inputCurrencyCode;
      let amountInLedgerCurrency = finalAmount;
      let amountUsd: number | null = inputCurrencyCode === 'USD' ? finalAmount : null;

      if (selectedLedger.is_crypto && inputCurrencyCode === 'USD') {
        try {
          amountInLedgerCurrency = await convertCurrency(
            finalAmount,
            inputCurrencyCode,
            selectedLedger.currency_code.toUpperCase(),
            transactionDateForRates
          );
          currencyCode = selectedLedger.currency_code.toUpperCase();
        } catch (conversionError: any) {
          throw new Error(conversionError.message || 'Failed to convert USD to crypto amount');
        }
      }

      const entryType = formData.is_income ? 'debit' : 'credit';
      const counterEntryType = formData.is_income ? 'credit' : 'debit';
      const entryAmount = Math.abs(amountInLedgerCurrency);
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
            amount: amountInLedgerCurrency,
            transaction_date: transactionDateTime,
            category_id: formData.category_id || null,
            type_id: formData.transaction_type_id || null,
            ledger_id: formData.ledger_id,
            currency_code: currencyCode,
            amount_usd: amountUsd,
          },
          entry_inputs: entryInputs,
        });

        if (updateError) throw updateError;

        toast.success('Transaction updated successfully');
      } else {
        const { error: createError } = await supabase.rpc('create_transaction_with_entries', {
          transaction_input: {
            description: formData.description,
            amount: amountInLedgerCurrency,
            transaction_date: transactionDateTime,
            category_id: formData.category_id || null,
            type_id: formData.transaction_type_id || null,
            ledger_id: formData.ledger_id,
            currency_code: currencyCode,
            created_by: user.id,
            amount_usd: amountUsd,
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
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-4 sm:items-center sm:p-6 backdrop-blur-sm">
      <div className="my-10 w-full max-w-2xl overflow-hidden rounded-3xl border border-white/10 bg-white/95 text-slate-900 shadow-2xl shadow-black/40 dark:border-white/5 dark:bg-ledger-slate/90 dark:text-white sm:my-0 sm:max-h-[90vh]">
        <div className="flex h-full flex-col">
          <div className="sticky top-0 flex items-center justify-between border-b border-white/20 bg-white/95 px-6 py-4 dark:border-white/5 dark:bg-ledger-slate/80">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {transaction ? 'Edit Transaction' : 'Add Transaction'}
            </h2>
            <button
              onClick={onClose}
              className="rounded-2xl p-2 text-slate-500 transition hover:bg-white/70 dark:text-white/70 dark:hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex-1 space-y-5 px-6 py-6 sm:overflow-y-auto">
            <div className="flex flex-col gap-4 sm:flex-row">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, is_income: true })}
                className={`flex-1 rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                  formData.is_income
                    ? 'border-transparent bg-gradient-to-r from-income-500 to-income-600 text-white shadow-lg shadow-income-500/40'
                    : 'border-white/30 bg-white/70 text-slate-600 hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:bg-white/5 dark:text-white/70'
                }`}
              >
                <div className="flex flex-col items-center">
                  <span>Income</span>
                  <span
                    className={`mt-0.5 text-[11px] font-normal ${
                      formData.is_income ? 'text-white/80' : 'text-slate-500 dark:text-white/60'
                    }`}
                  >
                    Money is coming in
                  </span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, is_income: false })}
                className={`flex-1 rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                  !formData.is_income
                    ? 'border-transparent bg-gradient-to-r from-expense-500 to-expense-600 text-white shadow-lg shadow-expense-500/40'
                    : 'border-white/30 bg-white/70 text-slate-600 hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:bg-white/5 dark:text-white/70'
                }`}
              >
                <div className="flex flex-col items-center">
                  <span>Expense</span>
                  <span
                    className={`mt-0.5 text-[11px] font-normal ${
                      !formData.is_income ? 'text-white/80' : 'text-slate-500 dark:text-white/60'
                    }`}
                  >
                    Money is going out
                  </span>
                </div>
              </button>
            </div>

            <div>
              <label htmlFor="description" className={labelClass}>
                Description *
              </label>
              <input
                id="description"
                type="text"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                required
                className={inputClass}
                placeholder="e.g., Grocery shopping"
              />
            </div>

            <div>
              <label htmlFor="amount" className={labelClass}>
                Amount *
                {selectedCurrency && (
                  <span className="ml-2 text-xs text-slate-500 dark:text-white/60">({selectedCurrency.code})</span>
                )}
              </label>
              <div className="relative">
                {selectedCurrency && (
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-white/60">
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
                  className={`${inputClass} ${selectedCurrency ? 'pl-9' : ''}`}
                  placeholder="0.00"
                />
              </div>
            </div>

            <div>
              <label htmlFor="currency_code" className={labelClass}>
                Currency *
              </label>
              <select
                id="currency_code"
                value={formData.currency_code}
                onChange={(e) => setFormData({ ...formData, currency_code: e.target.value })}
                required
                className={inputClass}
              >
                <option value="">Select a currency</option>
                {(isCryptoLedger && normalizedLedgerCurrency
                  ? Array.from(new Set([normalizedLedgerCurrency, 'USD']))
                  : currencies.map((currency) => currency.code)
                )
                  .map((code) => {
                    const currency =
                      currencies.find((currency) => currency.code.toUpperCase() === code.toUpperCase()) || null;
                    return {
                      code,
                      label: currency ? `${currency.code} — ${currency.name}` : code,
                    };
                  })
                  .map((option) => (
                    <option key={option.code} value={option.code}>
                      {option.label}
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="transaction_date" className={labelClass}>
                  Date *
                </label>
                <input
                  id="transaction_date"
                  type="date"
                  value={formData.transaction_date}
                  onChange={(e) => setFormData({ ...formData, transaction_date: e.target.value })}
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="transaction_time" className={labelClass}>
                  Time *
                </label>
                <input
                  id="transaction_time"
                  type="time"
                  value={formData.transaction_time}
                  onChange={(e) => setFormData({ ...formData, transaction_time: e.target.value })}
                  required
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="ledger_id" className={labelClass}>
                Ledger *
              </label>
              <select
                id="ledger_id"
                value={formData.ledger_id}
                onChange={(e) => setFormData({ ...formData, ledger_id: e.target.value })}
                required
                className={inputClass}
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
              <label htmlFor="transaction_type_id" className={labelClass}>
                Type
              </label>
              <select
                id="transaction_type_id"
                value={formData.transaction_type_id}
                onChange={(e) => setFormData({ ...formData, transaction_type_id: e.target.value })}
                className={inputClass}
              >
                <option value="">None</option>
                {transactionTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="category_id" className={labelClass}>
                Category
              </label>
              <select
                id="category_id"
                value={formData.category_id}
                onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                className={inputClass}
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
              <label htmlFor="notes" className={labelClass}>
                Notes
              </label>
              <textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={3}
                className={`${inputClass} min-h-[96px] resize-none`}
                placeholder="Optional notes..."
              />
            </div>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-2xl border border-white/30 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:text-white/70"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 rounded-2xl bg-gradient-to-r from-ledger-accent to-ledger-purple px-4 py-2 text-sm font-semibold text-white shadow-glow transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (transaction ? 'Updating...' : 'Creating...') : transaction ? 'Update Transaction' : 'Create Transaction'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
