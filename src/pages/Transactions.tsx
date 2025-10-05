import MainLayout from '../components/Layout/MainLayout';
import { Plus } from 'lucide-react';

export default function Transactions() {
  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold text-gray-900">Transactions</h1>
          <button className="inline-flex items-center px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition">
            <Plus className="h-5 w-5 mr-2" />
            New Transaction
          </button>
        </div>
        <div className="bg-white rounded-lg shadow p-8 text-center">
          <p className="text-gray-600">Transaction management coming soon...</p>
        </div>
      </div>
    </MainLayout>
  );
}
