import MainLayout from '../components/Layout/MainLayout';

export default function Admin() {
  return (
    <MainLayout>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-gray-900">Admin Panel</h1>
        <div className="bg-white rounded-lg shadow p-8 text-center">
          <p className="text-gray-600">Admin features coming soon...</p>
        </div>
      </div>
    </MainLayout>
  );
}
