import { ReactNode } from 'react';
import Navbar from './Navbar';

interface MainLayoutProps {
  children: ReactNode;
  pageTitle?: string;
  pageSubtitle?: string;
}

export default function MainLayout({ children, pageTitle, pageSubtitle }: MainLayoutProps) {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar pageTitle={pageTitle} pageSubtitle={pageSubtitle} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 md:py-8">
        {children}
      </main>
    </div>
  );
}
