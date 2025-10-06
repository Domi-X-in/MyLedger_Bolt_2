import { useSearchParams } from 'react-router-dom';
import MainLayout from '../components/Layout/MainLayout';
import TransactionList from '../components/Transactions/TransactionList';

interface TransactionsProps {
  showNew?: boolean;
}

export default function Transactions({ showNew = false }: TransactionsProps) {
  const [searchParams] = useSearchParams();
  const ledgerId = searchParams.get('ledger');

  return (
    <MainLayout
      pageTitle="Transactions"
      pageSubtitle="Track your income and expenses"
    >
      <div className="space-y-4 md:space-y-6">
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
