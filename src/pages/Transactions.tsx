import { useSearchParams } from 'react-router-dom';
import MainLayout from '../components/Layout/MainLayout';
import TransactionList from '../components/Transactions/TransactionList';

interface TransactionsProps {
  showNew?: boolean;
}

export default function Transactions({ showNew = false }: TransactionsProps) {
  const [searchParams] = useSearchParams();
  const ledgerId = searchParams.get('ledger');

  console.log('[Transactions Page] Rendering with:', {
    showNew,
    ledgerId,
    allParams: Object.fromEntries(searchParams.entries()),
    timestamp: new Date().toISOString()
  });

  return (
    <MainLayout
      pageTitle="Transactions"
      pageSubtitle="Account activity"
    >
      <div className="space-y-3 md:space-y-6">
        <div className="hidden md:block">
          <h1 className="text-3xl font-bold text-gray-900">Transactions</h1>
          <p className="mt-2 text-gray-600">
            Track your income and expenses
          </p>
        </div>

        <TransactionList
          initialLedgerId={ledgerId}
          initialShowNew={showNew}
        />
      </div>
    </MainLayout>
  );
}
