import { useState } from 'react';
import SidebarNav from '../components/Dashboard/SidebarNav';
import AdminHeader from '../components/Admin/AdminHeader';
import SystemStats from '../components/Admin/SystemStats';
import UserManagement from '../components/Admin/UserManagement';
import CurrencyManagement from '../components/Admin/CurrencyManagement';
import ExchangeRateManagement from '../components/Admin/ExchangeRateManagement';
import CategoryManagement from '../components/Admin/CategoryManagement';
import CollapsibleSection from '../components/Admin/CollapsibleSection';
import { Users, Tag, Coins, TrendingUp } from 'lucide-react';

export default function Admin() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6 text-slate-900 transition-colors dark:bg-ledger-charcoal dark:text-white">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 pb-12 md:flex-row">
        <SidebarNav isOpen={isSidebarOpen} onToggle={() => setIsSidebarOpen((prev) => !prev)} />

        <div className="flex-1 space-y-6">
          <AdminHeader onToggleSidebar={() => setIsSidebarOpen(true)} />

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
            description="Organize ledgers with reusable category presets"
            icon={<Tag className="h-5 w-5" />}
            defaultExpanded={false}
          >
            <CategoryManagement />
          </CollapsibleSection>

          <CollapsibleSection
            title="Currency Management"
            description="Control supported currencies and metadata"
            icon={<Coins className="h-5 w-5" />}
            defaultExpanded={false}
          >
            <CurrencyManagement />
          </CollapsibleSection>

          <CollapsibleSection
            title="Exchange Rate Management"
            description="Maintain the base USD conversion rates"
            icon={<TrendingUp className="h-5 w-5" />}
            defaultExpanded={false}
          >
            <ExchangeRateManagement />
          </CollapsibleSection>
        </div>
      </div>
    </div>
  );
}
