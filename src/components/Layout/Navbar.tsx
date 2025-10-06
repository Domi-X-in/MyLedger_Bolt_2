import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { Wallet, LayoutDashboard, BookOpen, CreditCard, DollarSign, Settings, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';

interface NavbarProps {
  pageTitle?: string;
  pageSubtitle?: string;
}

export default function Navbar({ pageTitle, pageSubtitle }: NavbarProps = {}) {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navigation = [
    { name: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { name: 'Ledgers', to: '/ledgers', icon: BookOpen },
    { name: 'Transactions', to: '/transactions', icon: CreditCard },
    { name: 'Loans', to: '/loans', icon: DollarSign },
  ];

  if (profile?.is_admin) {
    navigation.push({ name: 'Admin', to: '/admin', icon: Settings });
  }

  const handleSignOut = async () => {
    await signOut();
  };

  return (
    <nav className="bg-white shadow-sm border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center flex-1 md:flex-initial">
            <Link to="/dashboard" className="flex items-center md:flex-shrink-0">
              <Wallet className="h-8 w-8 text-primary-600 flex-shrink-0 md:block hidden" />
              <span className="ml-2 text-xl font-bold text-gray-900 hidden md:inline">MyLedger</span>
            </Link>
            <div className="flex-1 md:hidden text-center">
              {pageTitle ? (
                <div>
                  <div className="text-base font-bold text-gray-900 leading-tight">{pageTitle}</div>
                  {pageSubtitle && (
                    <div className="text-xs text-gray-600 leading-tight">{pageSubtitle}</div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-center">
                  <Wallet className="h-6 w-6 text-primary-600 mr-2" />
                  <span className="text-lg font-bold text-gray-900">MyLedger</span>
                </div>
              )}
            </div>

            <div className="hidden md:ml-10 md:flex md:space-x-8">
              {navigation.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname.startsWith(item.to);
                return (
                  <Link
                    key={item.name}
                    to={item.to}
                    className={`inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium transition ${
                      isActive
                        ? 'border-primary-500 text-gray-900'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <Icon className="h-4 w-4 mr-2" />
                    {item.name}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="hidden md:flex md:items-center md:space-x-4">
            <div className="text-sm">
              <div className="font-medium text-gray-900">{profile?.full_name || 'User'}</div>
              <div className="text-gray-500 text-xs">{profile?.email}</div>
            </div>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-lg text-white bg-primary-600 hover:bg-primary-700 transition"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </button>
          </div>

          <div className="flex items-center md:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="inline-flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 transition"
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-gray-200">
          <div className="pt-2 pb-3 space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname.startsWith(item.to);
              return (
                <Link
                  key={item.name}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block pl-3 pr-4 py-2 border-l-4 text-base font-medium transition ${
                    isActive
                      ? 'bg-primary-50 border-primary-500 text-primary-700'
                      : 'border-transparent text-gray-600 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-800'
                  }`}
                >
                  <Icon className="h-5 w-5 inline mr-3" />
                  {item.name}
                </Link>
              );
            })}
          </div>
          <div className="pt-4 pb-3 border-t border-gray-200">
            <div className="flex items-center px-4">
              <div className="flex-1">
                <div className="text-base font-medium text-gray-800">{profile?.full_name || 'User'}</div>
                <div className="text-sm font-medium text-gray-500">{profile?.email}</div>
              </div>
            </div>
            <div className="mt-3 px-2">
              <button
                onClick={handleSignOut}
                className="w-full flex items-center px-4 py-2 text-base font-medium text-white bg-primary-600 hover:bg-primary-700 rounded-lg transition"
              >
                <LogOut className="h-5 w-5 mr-3" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
