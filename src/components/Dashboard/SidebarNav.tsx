import { Fragment } from 'react';
import {
  LayoutDashboard,
  BookText,
  ReceiptText,
  Landmark,
  UploadCloud,
  ShieldCheck,
  Menu,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import HeaderControls from '../Layout/HeaderControls';

const navItems = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Ledgers', href: '/ledgers', icon: BookText },
  { label: 'Transactions', href: '/transactions', icon: ReceiptText },
  { label: 'Loan', href: '/loans', icon: Landmark },
  { label: 'Imports', href: '/import-history', icon: UploadCloud },
  { label: 'Admin', href: '/admin', icon: ShieldCheck },
];

interface SidebarNavProps {
  isOpen: boolean;
  onToggle: () => void;
}

export default function SidebarNav({ isOpen, onToggle }: SidebarNavProps) {
  return (
    <Fragment>
      <div
        className={`fixed inset-0 z-30 bg-black/60 backdrop-blur-sm transition-opacity duration-300 md:hidden ${
          isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onToggle}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-white px-5 py-6 text-slate-900 transition-transform duration-300 dark:bg-[#1F1F23] dark:text-white md:static md:translate-x-0 md:rounded-3xl md:bg-white/90 md:shadow-2xl md:shadow-black/20 dark:md:bg-[#1F1F23]/95 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="mb-10 space-y-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.4em] text-ledger-purple">Personal Finance</p>
              <h1 className="mt-2 text-2xl font-semibold">MyLedger</h1>
            </div>
            <button
              className="rounded-full bg-black/10 p-2 text-slate-900 transition hover:bg-black/20 dark:bg-white/10 dark:text-white dark:hover:bg-white/20 md:hidden"
              onClick={onToggle}
              aria-label="Toggle sidebar"
            >
              {isOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>

          <HeaderControls className="justify-between" />
        </div>

        <nav className="space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.href}
                to={item.href}
                onClick={() => {
                  if (isOpen) onToggle();
                }}
                className={({ isActive }) =>
                  `flex items-center gap-4 rounded-2xl px-4 py-3 text-base font-medium transition duration-200 ${
                    isActive
                      ? 'bg-gradient-to-r from-ledger-accent to-ledger-purple text-white shadow-glow'
                      : 'text-slate-500 hover:bg-black/5 hover:text-slate-900 dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white'
                  }`
                }
              >
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-2xl bg-black/5 text-slate-700 dark:bg-black/20 dark:text-white"
                  style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.1)' }}
                >
                  <Icon size={20} />
                </span>
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-auto rounded-3xl bg-gradient-to-br from-ledger-purple/30 to-ledger-accent/30 p-4 text-xs text-white/70">
          <p className="font-semibold text-white">Built by Domingo Diaz</p>
          <p className="mt-1">
            All rights reserved. Contact Domingo Diaz for support requests or to share feedback.
          </p>
        </div>
      </aside>
    </Fragment>
  );
}
