import { format } from 'date-fns';
import { ArrowUpCircle, ArrowDownCircle, BookOpen, Mail } from 'lucide-react';
import SwipeableCard from './SwipeableCard';

interface Transaction {
  id: string;
  transaction_date: string;
  description: string;
  amount: number;
  currency_code: string;
  notes?: string;
  runningBalance?: number;
  balanceCurrency?: string;
  ledger?: {
    id: string;
    name: string;
    currency_code: string;
  } | null;
  category?: {
    id: string;
    name: string;
  };
}

interface TransactionCardProps {
  transaction: Transaction;
  onEdit: () => void;
  onDelete: () => void;
  onViewHistory: () => void;
  showBalance?: boolean;
}

export default function TransactionCard({ transaction, onEdit, onDelete, onViewHistory, showBalance = true }: TransactionCardProps) {
  const isIncome = transaction.amount > 0;
  const isEmailImported = transaction.notes?.includes('Auto-imported from') || transaction.notes?.includes('Make.com');

  return (
    <SwipeableCard onEdit={onEdit} onDelete={onDelete} onViewHistory={onViewHistory}>
      <div
        className={`rounded-3xl border-l-4 ${
          isIncome ? 'border-income-500' : 'border-expense-500'
        } bg-white px-4 py-3 text-slate-900 shadow-sm dark:bg-ledger-slate/70 dark:text-white`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-2">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold text-gray-600 dark:text-white/80 whitespace-nowrap">
                {format(new Date(transaction.transaction_date), 'MMM dd')}
              </span>
              <span className="text-xs text-gray-500 dark:text-white/60 whitespace-nowrap">
                {format(new Date(transaction.transaction_date), 'h:mm a')}
              </span>
            </div>
            {isEmailImported && (
              <span className="flex items-center gap-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-500/20 dark:text-blue-100">
                <Mail className="h-3 w-3" />
                Email
              </span>
            )}
            {transaction.category && (
              <span className="rounded-full bg-gray-100 px-3 py-0.5 text-xs font-semibold text-gray-700 dark:bg-white/10 dark:text-white truncate">
                {transaction.category.name}
              </span>
            )}
          </div>
          <div className="flex flex-col items-end gap-0.5 text-right">
            <div className="flex items-center gap-1">
              {isIncome ? (
                <ArrowUpCircle className="h-4 w-4 text-income-600" />
              ) : (
                <ArrowDownCircle className="h-4 w-4 text-expense-600" />
              )}
              <span
                className={`text-xl font-semibold tracking-tight ${
                  isIncome ? 'text-income-600' : 'text-expense-600'
                }`}
              >
                {Math.abs(transaction.amount).toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
            <span className="text-sm font-medium text-gray-500 dark:text-white/70">
              {transaction.currency_code || 'USD'}
            </span>
          </div>
        </div>

        <div className="mt-2 text-base font-semibold text-gray-900 dark:text-white truncate">
          {transaction.description}
        </div>

        {transaction.notes && (
          <div className="text-sm text-gray-600 dark:text-white/70 truncate">
            {transaction.notes}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between text-sm text-gray-500 dark:text-white/70">
          <div className="flex items-center gap-1 truncate">
            <BookOpen className="h-4 w-4 flex-shrink-0" />
            <span className="truncate font-medium text-gray-700 dark:text-white">
              {transaction.ledger?.name || '-'}
            </span>
          </div>
          {showBalance ? (
            <div className="flex flex-col items-end text-right">
              <span className="font-semibold text-gray-700 dark:text-white">
                Bal: {(transaction.runningBalance || 0).toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
              {transaction.balanceCurrency && (
                <span className="text-xs uppercase tracking-wide text-gray-500 dark:text-white/60">
                  {transaction.balanceCurrency}
                </span>
              )}
            </div>
          ) : (
            <span className="text-sm italic text-gray-400 dark:text-white/50">—</span>
          )}
        </div>
      </div>
    </SwipeableCard>
  );
}
