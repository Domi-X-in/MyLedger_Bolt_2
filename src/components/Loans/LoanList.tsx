import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { CheckCircle, XCircle, Clock, DollarSign, ChevronDown, ChevronUp } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import LoanPaymentForm from './LoanPaymentForm';

type LoanRequest = Database['public']['Tables']['loan_requests']['Row'] & {
  from_ledger: { name: string; id: string };
  to_ledger: { name: string; id: string };
  requester: { email: string };
};

type LoanWithPayments = LoanRequest & {
  totalPaid: number;
  remainingBalance: number;
};

type LoanRepayment = Database['public']['Tables']['loan_repayments']['Row'] & {
  paid_by_user: { email: string };
};

interface LoanListProps {
  initialLedgerId?: string | null;
  highlightPayment?: boolean;
}

export default function LoanList({ initialLedgerId, highlightPayment = false }: LoanListProps) {
  const [loans, setLoans] = useState<LoanWithPayments[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'active' | 'completed'>(
    highlightPayment ? 'active' : 'all'
  );
  const [selectedLedger, setSelectedLedger] = useState<string>(initialLedgerId || 'all');
  const [paymentLoan, setPaymentLoan] = useState<LoanRequest | null>(null);
  const [expandedLoanId, setExpandedLoanId] = useState<string | null>(null);
  const [loanHistory, setLoanHistory] = useState<Record<string, LoanRepayment[]>>({});

  useEffect(() => {
    if (initialLedgerId) {
      setSelectedLedger(initialLedgerId);
    }
  }, [initialLedgerId]);

  useEffect(() => {
    fetchLoans();
  }, [filter, selectedLedger]);

  const fetchLoans = async () => {
    try {
      setLoading(true);
      let query = supabase
        .from('loan_requests')
        .select(`
          *,
          from_ledger:from_ledger_id(name, id),
          to_ledger:to_ledger_id(name, id),
          requester:requested_by(email)
        `)
        .order('requested_at', { ascending: false });

      if (filter !== 'all') {
        // "active" filter should include both "approved" and "active" loans since approved loans can receive payments
        if (filter === 'active') {
          query = query.in('status', ['approved', 'active']);
        } else {
          query = query.eq('status', filter);
        }
      }

      if (selectedLedger !== 'all') {
        query = query.or(`from_ledger_id.eq.${selectedLedger},to_ledger_id.eq.${selectedLedger}`);
      }

      const { data, error } = await query;

      if (error) throw error;

      if (data) {
        const loansWithPayments = await Promise.all(
          data.map(async (loan) => {
            const { data: repayments } = await supabase
              .from('loan_repayments')
              .select('payment_amount')
              .eq('loan_request_id', loan.id);

            const totalPaid = repayments?.reduce((sum, r) => sum + Number(r.payment_amount), 0) || 0;
            const loanAmount = Number(loan.amount);
            const interestAmount = loanAmount * (Number(loan.interest_rate) / 100);
            const totalAmount = loanAmount + interestAmount;
            const remainingBalance = totalAmount - totalPaid;

            return {
              ...loan,
              totalPaid,
              remainingBalance,
            } as LoanWithPayments;
          })
        );

        setLoans(loansWithPayments);
      }
    } catch (error: any) {
      toast.error('Failed to load loans');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (loanId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('loan_requests')
        .update({
          status: 'approved',
          approved_by: user.id,
          approved_at: new Date().toISOString(),
        })
        .eq('id', loanId);

      if (error) throw error;

      toast.success('Loan approved successfully');
      fetchLoans();
    } catch (error: any) {
      toast.error(error.message || 'Failed to approve loan');
      console.error(error);
    }
  };

  const handleReject = async (loanId: string) => {
    try {
      const { error } = await supabase
        .from('loan_requests')
        .update({ status: 'rejected' })
        .eq('id', loanId);

      if (error) throw error;

      toast.success('Loan rejected');
      fetchLoans();
    } catch (error: any) {
      toast.error(error.message || 'Failed to reject loan');
      console.error(error);
    }
  };

  const fetchLoanHistory = async (loanId: string) => {
    if (loanHistory[loanId]) {
      return;
    }

    try {
      const { data: repayments, error } = await supabase
        .from('loan_repayments')
        .select(`
          *,
          paid_by_user:paid_by(email)
        `)
        .eq('loan_request_id', loanId)
        .order('payment_date', { ascending: true });

      if (error) throw error;

      if (repayments) {
        setLoanHistory(prev => ({ ...prev, [loanId]: repayments as any }));
      }
    } catch (error) {
      console.error('Failed to fetch loan history:', error);
      toast.error('Failed to load loan history');
    }
  };

  const toggleLoanHistory = async (loanId: string) => {
    if (expandedLoanId === loanId) {
      setExpandedLoanId(null);
    } else {
      setExpandedLoanId(loanId);
      await fetchLoanHistory(loanId);
    }
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-800',
      approved: 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800',
      active: 'bg-blue-100 text-blue-800',
      completed: 'bg-gray-100 text-gray-800',
      defaulted: 'bg-red-100 text-red-800',
    };

    return (
      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${styles[status] || 'bg-gray-100 text-gray-800'}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-8 text-center">
        <p className="text-gray-600">Loading loans...</p>
      </div>
    );
  }

  return (
    <>
      {paymentLoan && (
        <LoanPaymentForm
          loan={paymentLoan}
          onClose={() => setPaymentLoan(null)}
          onSuccess={() => {
            setPaymentLoan(null);
            fetchLoans();
          }}
        />
      )}

      <div className="space-y-4">
        {highlightPayment && (
          <div className="bg-income-50 border border-income-200 rounded-lg p-4">
            <p className="text-income-800 font-medium">
              Select a loan below to make a payment
            </p>
          </div>
        )}

        <div className="flex gap-2 overflow-x-auto">
        {['all', 'pending', 'approved', 'active', 'completed'].map((status) => (
          <button
            key={status}
            onClick={() => setFilter(status as any)}
            className={`px-4 py-2 rounded-lg font-medium transition whitespace-nowrap ${
              filter === status
                ? 'bg-primary-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {status.charAt(0).toUpperCase() + status.slice(1)}
          </button>
        ))}
      </div>

      {loans.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center">
          <p className="text-gray-600">No loans found</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {loans.map((loan) => (
            <div key={loan.id} className="bg-white rounded-lg shadow hover:shadow-md transition p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-semibold text-gray-900">
                      ${parseFloat(loan.amount as any).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </h3>
                    {getStatusBadge(loan.status)}
                  </div>
                  <p className="text-sm text-gray-600">
                    From: <span className="font-medium">{loan.from_ledger.name}</span> → To: <span className="font-medium">{loan.to_ledger.name}</span>
                  </p>
                  {loan.description && (
                    <p className="text-sm text-gray-600 mt-1">{loan.description}</p>
                  )}
                </div>
              </div>

              {(loan.status === 'approved' || loan.status === 'active' || loan.status === 'completed') && (
                <div className="mb-4 p-4 bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg border border-blue-200">
                  <div className="flex items-center justify-center text-sm font-mono">
                    <span className="font-semibold text-blue-900">
                      ${loan.remainingBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span className="mx-2 text-blue-700">=</span>
                    <span className="text-blue-800">
                      ${parseFloat(loan.amount as any).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    {Number(loan.interest_rate) > 0 && (
                      <>
                        <span className="mx-2 text-blue-700">+</span>
                        <span className="text-blue-800">
                          ${(parseFloat(loan.amount as any) * (Number(loan.interest_rate) / 100)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className="mx-1 text-xs text-blue-600">({loan.interest_rate}%)</span>
                      </>
                    )}
                    <span className="mx-2 text-blue-700">−</span>
                    <span className="text-blue-800">
                      ${loan.totalPaid.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex items-center justify-center gap-4 mt-2 text-xs text-blue-700">
                    <span>Remaining Balance</span>
                    <span>=</span>
                    <span>Loan Amount</span>
                    {Number(loan.interest_rate) > 0 && (
                      <>
                        <span>+</span>
                        <span>Interest</span>
                      </>
                    )}
                    <span>−</span>
                    <span>Total Paid</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 py-4 border-t border-gray-100">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Type</p>
                  <p className="text-sm font-medium text-gray-900">{loan.loan_type}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Interest Rate</p>
                  <p className="text-sm font-medium text-gray-900">{loan.interest_rate}%</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Due Date</p>
                  <p className="text-sm font-medium text-gray-900">
                    {loan.due_date ? format(new Date(loan.due_date), 'MMM dd, yyyy') : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Requested</p>
                  <p className="text-sm font-medium text-gray-900">
                    {format(new Date(loan.requested_at), 'MMM dd, yyyy')}
                  </p>
                </div>
              </div>

              {loan.status === 'pending' && (
                <div className="flex gap-2 pt-4 border-t border-gray-100">
                  <button
                    onClick={() => handleApprove(loan.id)}
                    className="flex-1 inline-flex items-center justify-center px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition"
                  >
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Approve
                  </button>
                  <button
                    onClick={() => handleReject(loan.id)}
                    className="flex-1 inline-flex items-center justify-center px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition"
                  >
                    <XCircle className="h-4 w-4 mr-2" />
                    Reject
                  </button>
                </div>
              )}

              {(loan.status === 'approved' || loan.status === 'active') && (
                <div className="flex gap-2 pt-4 border-t border-gray-100">
                  <button
                    onClick={() => setPaymentLoan(loan)}
                    className="flex-1 inline-flex items-center justify-center px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg transition"
                  >
                    <DollarSign className="h-4 w-4 mr-2" />
                    Make Payment
                  </button>
                </div>
              )}

              {loan.terms && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <p className="text-xs text-gray-500 mb-1">Terms & Conditions</p>
                  <p className="text-sm text-gray-700">{loan.terms}</p>
                </div>
              )}

              {(loan.status === 'approved' || loan.status === 'active' || loan.status === 'completed') && (
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <button
                    onClick={() => toggleLoanHistory(loan.id)}
                    className="w-full flex items-center justify-between text-sm font-medium text-gray-700 hover:text-gray-900 transition"
                  >
                    <span>Payment History</span>
                    {expandedLoanId === loan.id ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>

                  {expandedLoanId === loan.id && (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-gray-200">
                            <th className="text-left py-2 px-3 font-semibold text-gray-700">Date</th>
                            <th className="text-right py-2 px-3 font-semibold text-gray-700">Payment Amount</th>
                            <th className="text-right py-2 px-3 font-semibold text-gray-700">Remaining Balance</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-b border-gray-100 bg-blue-50">
                            <td className="py-3 px-3 text-gray-700">
                              {loan.approved_at ? format(new Date(loan.approved_at), 'MMM dd, yyyy') : format(new Date(loan.requested_at), 'MMM dd, yyyy')}
                            </td>
                            <td className="py-3 px-3 text-right font-medium text-blue-700">
                              Loan Disbursed
                            </td>
                            <td className="py-3 px-3 text-right font-semibold text-gray-900">
                              ${(Number(loan.amount) + (Number(loan.amount) * Number(loan.interest_rate) / 100)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                          </tr>
                          {loanHistory[loan.id]?.slice().reverse().map((repayment) => (
                            <tr key={repayment.id} className="border-b border-gray-100 hover:bg-gray-50">
                              <td className="py-3 px-3 text-gray-700">
                                {format(new Date(repayment.payment_date), 'MMM dd, yyyy')}
                              </td>
                              <td className="py-3 px-3 text-right font-medium text-green-600">
                                ${Number(repayment.payment_amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td className="py-3 px-3 text-right font-semibold text-gray-900">
                                ${Number(repayment.remaining_balance).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {(!loanHistory[loan.id] || loanHistory[loan.id].length === 0) && (
                        <div className="text-center py-4 text-sm text-gray-500 border-t border-gray-100">
                          No payments recorded yet
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      </div>
    </>
  );
}
