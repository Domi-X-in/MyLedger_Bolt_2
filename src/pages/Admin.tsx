import MainLayout from '../components/Layout/MainLayout';
import SystemStats from '../components/Admin/SystemStats';
import UserManagement from '../components/Admin/UserManagement';
import CurrencyManagement from '../components/Admin/CurrencyManagement';
import ExchangeRateManagement from '../components/Admin/ExchangeRateManagement';
import CategoryManagement from '../components/Admin/CategoryManagement';

export default function Admin() {
  return (
    <MainLayout
      pageTitle="Admin Panel"
      pageSubtitle="Manage users and settings"
    >
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-gray-900 hidden md:block">Admin Panel</h1>

        <SystemStats />

        <UserManagement />

        <CategoryManagement />

        <CurrencyManagement />

        <ExchangeRateManagement />
      </div>
    </MainLayout>
  );
}
