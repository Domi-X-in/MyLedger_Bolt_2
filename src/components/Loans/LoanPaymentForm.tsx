import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { X, DollarSign } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';

type LoanRequest = Database['public']['Tables']['loan_requests']['Row'];
type Ledger = Database['public']['Tables']['ledgers']['Row'];

interface LoanPaymentFormProps {
  loan: LoanRequest & {
    from_ledger: { name: string; id: string };
    to_ledger: { name: string; id: string };
  };
  onClose: () => void;
  onSuccess: () => void;
}

export default function LoanPaymentForm({ loan, onClose, onSuccess }: LoanPaymentFormProps) {
  const [formData, setFormData] = useState({
    payment_amount: '',
    payment_date: format(new Date(), 'yyyy-MM-dd'),
    payment_ledger_id: '',
    notes: '',
  });
  const [ledgers, setLedgers] = useState<Ledger[]>([]);
  const [loading, setLoading] = useState(false);
  const [remainingBalance, setRemainingBalance] = useState<number>(0);
  const [totalPaid, setTotalPaid] = useState<number>(0);

  useEffect(() => {
    fetchLedgers();
    calculateBalance();
  }, []);

  const fetchLedgers = async () => {
    try {
      const { data, error } = await supabase
        .from('ledgers')
        .select('*')
        .eq('is_archived', false)
        .order('name');

      if (error) throw error;
      if (data) {
        setLedgers(data);
        setFormData(prev => ({ ...prev, payment_ledger_id: loan.from_ledger.id }));
      }
    } catch (error: any) {
      toast.error('Failed to load ledgers');
      console.error(error);
    }
  };

  const calculateBalance = async () => {
    try {
      const { data: repayments, error } = await supabase
        .from('loan_repayments')
        .select('payment_amount')
        .eq('loan_request_id', loan.id);

      if (error) throw error;

      const paid = repayments?.reduce((sum, r) => sum + Number(r.payment_amount), 0) || 0;
      const loanAmount = Number(loan.amount);
      const interestAmount = loanAmount * (Number(loan.interest_rate) / 100);
      const totalAmount = loanAmount + interestAmount;
      const remaining = totalAmount - paid;

      setTotalPaid(paid);
      setRemainingBalance(remaining);
    } catch (error: any) {
      console.error('Failed to calculate balance:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const paymentAmount = parseFloat(formData.payment_amount);

      if (paymentAmount <= 0) {
        throw new Error('Payment amount must be greater than 0');
      }

      if (paymentAmount > remainingBalance) {
        throw new Error('Payment amount cannot exceed remaining balance');
      }

      const loanAmount = Number(loan.amount);
      const interestRate = Number(loan.interest_rate) / 100;
      const totalInterest = loanAmount * interestRate;
      const remainingPrincipal = loanAmount - totalPaid;

      let principalAmount = 0;
      let interestAmount = 0;

      if (totalPaid < totalInterest) {
        interestAmount = Math.min(paymentAmount, totalInterest - totalPaid);
        principalAmount = paymentAmount - interestAmount;
      } else {
        principalAmount = paymentAmount;
      }

      const newRemainingBalance = remainingBalance - paymentAmount;

      // Get the Expense transaction type ID
      const { data: expenseType } = await supabase
        .from('transaction_types')
        .select('id')
        .eq('name', 'Expense')
        .maybeSingle();

      if (!expenseType) throw new Error('Expense transaction type not found');

      const { data: repayment, error: repaymentError } = await supabase
        .from('loan_repayments')
        .insert({
          loan_request_id: loan.id,
          payment_date: formData.payment_date,
          payment_amount: paymentAmount,
          principal_amount: principalAmount,
          interest_amount: interestAmount,
          remaining_balance: newRemainingBalance,
          paid_by: user.id,
          notes: formData.notes || null,
        })
        .select()
        .single();

      if (repaymentError) throw repaymentError;

      const { data: transaction, error: transactionError } = await supabase
        .from('transactions')
        .insert({
          description: `Loan payment - ${loan.from_ledger.name} to ${loan.to_ledger.name}`,
          amount: -paymentAmount,
          transaction_date: formData.payment_date,
          ledger_id: formData.payment_ledger_id,
          created_by: user.id,
          type_id: expenseType.id,
        })
        .select()
        .single();

      if (transactionError) throw transactionError;

      await supabase
        .from('transaction_entries')
        .insert([
          {
            ledger_id: formData.payment_ledger_id,
            transaction_id: transaction.id,
            amount: paymentAmount,
            entry_type: 'credit',
            description: `Loan payment - ${loan.from_ledger.name} to ${loan.to_ledger.name}`,
          },
          {
            ledger_id: formData.payment_ledger_id,
            transaction_id: transaction.id,
            amount: paymentAmount,
            entry_type: 'debit',
            description: 'Loan payment offset',
          }
        ]);

      await supabase
        .from('loan_transactions')
        .insert({
          loan_request_id: loan.id,
          transaction_id: transaction.id,
          ledger_id: formData.payment_ledger_id,
          transaction_type: 'loan_payment',
        });

      const { data: currentBalance } = await supabase
        .from('ledger_balances')
        .select('balance')
        .eq('ledger_id', formData.payment_ledger_id)
        .maybeSingle();

      await supabase
        .from('ledger_balances')
        .upsert({
          ledger_id: formData.payment_ledger_id,
          balance: (Number(currentBalance?.balance) || 0) - paymentAmount,
          last_transaction_date: formData.payment_date,
        }, {
          onConflict: 'ledger_id'
        });

      if (newRemainingBalance <= 0) {
        await supabase
          .from('loan_requests')
          .update({
            status: 'completed',
            completed_at: new Date().toISOString(),
          })
          .eq('id', loan.id);
      }

      toast.success('Payment recorded successfully');
      onSuccess();
      onClose();
    } catch (error: any) {
      toast.error(error.message || 'Failed to record payment');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const loanAmount = Number(loan.amount);
  const interestRate = Number(loan.interest_rate);
  const totalInterest = loanAmount * (interestRate / 100);
  const totalAmount = loanAmount + totalInterest;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200 sticky top-0 bg-white">
          <h2 className="text-xl font-semibold text-gray-900">Record Loan Payment</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-lg transition"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="font-semibold text-blue-900 mb-3">Loan Details</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-blue-700">Original Amount</p>
                <p className="font-semibold text-blue-900">
                  ${loanAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
              <div>
                <p className="text-blue-700">Interest ({interestRate}%)</p>
                <p className="font-semibold text-blue-900">
                  ${totalInterest.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
              <div>
                <p className="text-blue-700">Total Amount Due</p>
                <p className="font-semibold text-blue-900">
                  ${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
              <div>
                <p className="text-blue-700">Total Paid</p>
                <p className="font-semibold text-blue-900">
                  ${totalPaid.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-blue-700">Remaining Balance</p>
                <p className="font-bold text-lg text-blue-900">
                  ${remainingBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="payment_amount" className="block text-sm font-medium text-gray-700 mb-2">
                  Payment Amount *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <DollarSign className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="payment_amount"
                    type="number"
                    step="0.01"
                    max={remainingBalance}
                    value={formData.payment_amount}
                    onChange={(e) => setFormData({ ...formData, payment_amount: e.target.value })}
                    required
                    className="w-full pl-10 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="0.00"
                  />
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Max: ${remainingBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </p>
              </div>

              <div>
                <label htmlFor="payment_date" className="block text-sm font-medium text-gray-700 mb-2">
                  Payment Date *
                </label>
                <input
                  id="payment_date"
                  type="date"
                  value={formData.payment_date}
                  onChange={(e) => setFormData({ ...formData, payment_date: e.target.value })}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label htmlFor="payment_ledger_id" className="block text-sm font-medium text-gray-700 mb-2">
                Pay From Ledger *
              </label>
              <select
                id="payment_ledger_id"
                value={formData.payment_ledger_id}
                onChange={(e) => setFormData({ ...formData, payment_ledger_id: e.target.value })}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="">Select a ledger</option>
                {ledgers.map((ledger) => (
                  <option key={ledger.id} value={ledger.id}>
                    {ledger.name}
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
                placeholder="Optional payment notes..."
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
                {loading ? 'Recording Payment...' : 'Record Payment'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
