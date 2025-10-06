import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

type Ledger = Database['public']['Tables']['ledgers']['Row'];

interface LoanFormProps {
  onClose: () => void;
  onSuccess: () => void;
  initialLedgerId?: string | null;
}

export default function LoanForm({ onClose, onSuccess, initialLedgerId }: LoanFormProps) {
  const [formData, setFormData] = useState({
    from_ledger_id: initialLedgerId || '',
    to_ledger_id: '',
    amount: '',
    loan_type: 'simple' as 'simple' | 'installment',
    interest_rate: '0',
    compound_frequency: 'monthly' as 'daily' | 'monthly' | 'yearly',
    due_date: format(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd'),
    description: '',
    terms: '',
  });
  const [ledgers, setLedgers] = useState<Ledger[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchLedgers();
  }, []);

  const fetchLedgers = async () => {
    try {
      const { data } = await supabase
        .from('ledgers')
        .select('*')
        .eq('is_archived', false)
        .order('name');

      if (data) setLedgers(data);
    } catch (error: any) {
      toast.error('Failed to load ledgers');
      console.error(error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      if (formData.from_ledger_id === formData.to_ledger_id) {
        throw new Error('Cannot create loan between the same ledger');
      }

      const { error } = await supabase
        .from('loan_requests')
        .insert({
          from_ledger_id: formData.from_ledger_id,
          to_ledger_id: formData.to_ledger_id,
          amount: parseFloat(formData.amount),
          loan_type: formData.loan_type,
          interest_rate: parseFloat(formData.interest_rate),
          compound_frequency: formData.compound_frequency,
          due_date: formData.due_date,
          description: formData.description || null,
          terms: formData.terms || null,
          requested_by: user.id,
          status: 'pending',
        });

      if (error) throw error;

      toast.success('Loan request created successfully');
      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error(error.message || 'Failed to create loan request');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200 sticky top-0 bg-white">
          <h2 className="text-xl font-semibold text-gray-900">New Loan Request</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-lg transition"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="from_ledger_id" className="block text-sm font-medium text-gray-700 mb-2">
                From Ledger (Borrower) *
              </label>
              <select
                id="from_ledger_id"
                value={formData.from_ledger_id}
                onChange={(e) => setFormData({ ...formData, from_ledger_id: e.target.value })}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="">Select ledger</option>
                {ledgers.map((ledger) => (
                  <option key={ledger.id} value={ledger.id}>
                    {ledger.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="to_ledger_id" className="block text-sm font-medium text-gray-700 mb-2">
                To Ledger (Lender) *
              </label>
              <select
                id="to_ledger_id"
                value={formData.to_ledger_id}
                onChange={(e) => setFormData({ ...formData, to_ledger_id: e.target.value })}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="">Select ledger</option>
                {ledgers.map((ledger) => (
                  <option key={ledger.id} value={ledger.id}>
                    {ledger.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="amount" className="block text-sm font-medium text-gray-700 mb-2">
                Amount *
              </label>
              <input
                id="amount"
                type="number"
                step="0.01"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                placeholder="0.00"
              />
            </div>

            <div>
              <label htmlFor="due_date" className="block text-sm font-medium text-gray-700 mb-2">
                Due Date *
              </label>
              <input
                id="due_date"
                type="date"
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label htmlFor="loan_type" className="block text-sm font-medium text-gray-700 mb-2">
              Loan Type *
            </label>
            <select
              id="loan_type"
              value={formData.loan_type}
              onChange={(e) => setFormData({ ...formData, loan_type: e.target.value as 'simple' | 'installment' })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value="simple">Simple (One-time payment)</option>
              <option value="installment">Installment (Multiple payments)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="interest_rate" className="block text-sm font-medium text-gray-700 mb-2">
                Interest Rate (%)
              </label>
              <input
                id="interest_rate"
                type="number"
                step="0.01"
                value={formData.interest_rate}
                onChange={(e) => setFormData({ ...formData, interest_rate: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                placeholder="0.00"
              />
            </div>

            <div>
              <label htmlFor="compound_frequency" className="block text-sm font-medium text-gray-700 mb-2">
                Compound Frequency
              </label>
              <select
                id="compound_frequency"
                value={formData.compound_frequency}
                onChange={(e) => setFormData({ ...formData, compound_frequency: e.target.value as any })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="daily">Daily</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
              Description
            </label>
            <input
              id="description"
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              placeholder="e.g., Emergency loan"
            />
          </div>

          <div>
            <label htmlFor="terms" className="block text-sm font-medium text-gray-700 mb-2">
              Terms & Conditions
            </label>
            <textarea
              id="terms"
              value={formData.terms}
              onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              placeholder="Optional terms and conditions..."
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
              {loading ? 'Creating...' : 'Create Loan Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
