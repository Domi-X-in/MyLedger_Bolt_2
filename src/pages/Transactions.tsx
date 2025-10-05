import MainLayout from '../components/Layout/MainLayout';
import TransactionList from '../components/Transactions/TransactionList';

export default function Transactions() {
  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Transactions</h1>
          <p className="mt-2 text-gray-600">
            Track your income and expenses
          </p>
        </div>

        <TransactionList onNew={() => {}} />
      </div>
    </MainLayout>
  );
}
