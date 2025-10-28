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
        className={`border-l-4 ${
          isIncome ? 'border-income-500' : 'border-expense-500'
        } p-3 space-y-1`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-gray-500 whitespace-nowrap">
                {format(new Date(transaction.transaction_date), 'MMM dd')}
              </span>
              <span className="text-xs text-gray-400 whitespace-nowrap">
                {format(new Date(transaction.transaction_date), 'h:mm a')}
              </span>
            </div>
            {isEmailImported && (
              <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                <Mail className="h-3 w-3" />
                Email
              </span>
            )}
            {transaction.category && (
              <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full truncate">
                {transaction.category.name}
              </span>
            )}
          </div>
          <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
            <div className="flex items-center gap-1">
              {isIncome ? (
                <ArrowUpCircle className="h-4 w-4 text-income-600" />
              ) : (
                <ArrowDownCircle className="h-4 w-4 text-expense-600" />
              )}
              <span
                className={`text-base font-bold ${
                  isIncome ? 'text-income-600' : 'text-expense-600'
                }`}
              >
                {Math.abs(transaction.amount).toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
            <span className="text-xs text-gray-500 font-medium">
              {transaction.currency_code || 'USD'}
            </span>
          </div>
        </div>

        <div className="text-sm font-medium text-gray-900 truncate">
          {transaction.description}
        </div>

        {transaction.notes && (
          <div className="text-xs text-gray-500 truncate">
            {transaction.notes}
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-gray-500 pt-1">
          <div className="flex items-center gap-1 truncate">
            <BookOpen className="h-3 w-3 flex-shrink-0" />
            <span className="truncate">{transaction.ledger?.name || '-'}</span>
          </div>
          {showBalance ? (
            <div className="flex flex-col items-end flex-shrink-0">
              <span className="font-medium text-gray-700">
                Bal: {(transaction.runningBalance || 0).toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
              {transaction.balanceCurrency && (
                <span className="text-xs text-gray-500">{transaction.balanceCurrency}</span>
              )}
            </div>
          ) : (
            <span className="text-xs text-gray-400 italic flex-shrink-0">—</span>
          )}
        </div>
      </div>
    </SwipeableCard>
  );
}
