import MainLayout from '../components/Layout/MainLayout';
import SystemStats from '../components/Admin/SystemStats';
import UserManagement from '../components/Admin/UserManagement';

export default function Admin() {
  return (
    <MainLayout>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-gray-900">Admin Panel</h1>

        <SystemStats />

        <UserManagement />
      </div>
    </MainLayout>
  );
}
