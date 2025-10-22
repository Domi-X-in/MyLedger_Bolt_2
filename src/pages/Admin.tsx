import MainLayout from '../components/Layout/MainLayout';
import SystemStats from '../components/Admin/SystemStats';
import UserManagement from '../components/Admin/UserManagement';
import CurrencyManagement from '../components/Admin/CurrencyManagement';
import ExchangeRateManagement from '../components/Admin/ExchangeRateManagement';
import CategoryManagement from '../components/Admin/CategoryManagement';
import CollapsibleSection from '../components/Admin/CollapsibleSection';
import { Users, Tag, Coins, TrendingUp } from 'lucide-react';

export default function Admin() {
  return (
    <MainLayout
      pageTitle="Admin Panel"
      pageSubtitle="Manage users and settings"
    >
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-gray-900 hidden md:block">Admin Panel</h1>

        <SystemStats />

        <CollapsibleSection
          title="User Management"
          description="Manage user accounts and roles"
          icon={<Users className="h-5 w-5" />}
          defaultExpanded={false}
        >
          <UserManagement />
        </CollapsibleSection>

        <CollapsibleSection
          title="Transaction Categories"
          description="Manage categories for organizing transactions"
          icon={<Tag className="h-5 w-5" />}
          defaultExpanded={false}
        >
          <CategoryManagement />
        </CollapsibleSection>

        <CollapsibleSection
          title="Currency Management"
          description="Manage supported currencies"
          icon={<Coins className="h-5 w-5" />}
          defaultExpanded={false}
        >
          <CurrencyManagement />
        </CollapsibleSection>

        <CollapsibleSection
          title="Exchange Rate Management"
          description="Manage currency exchange rates"
          icon={<TrendingUp className="h-5 w-5" />}
          defaultExpanded={false}
        >
          <ExchangeRateManagement />
        </CollapsibleSection>
      </div>
    </MainLayout>
  );
}
