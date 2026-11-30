/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { AdminDashboard } from './components/AdminDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MarketplaceHome } from './components/MarketplaceHome';
import { MemberPortal } from './components/MemberPortal';
import { Navbar } from './components/Navbar';
import { MarketplaceProvider, useMarketplace } from './context/MarketplaceContext';

function AppShell() {
  const { activeView, setActiveView, platformSettings } = useMarketplace();

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Navbar />

      <main className="flex-1">
        {(activeView === 'marketplace' || activeView === 'commission-model') && (
          <MarketplaceHome />
        )}
        {activeView === 'member-portal' && <MemberPortal />}
        {activeView === 'admin' && <AdminDashboard />}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1">
            <p className="font-display font-semibold text-slate-900">
              RIGHTEOUS REFERRAL NETWORK
            </p>
            <p>
              Digital Products & Online Services Marketplace ·{' '}
              {platformSettings.paymentsActive
                ? 'Live Payment Settlement'
                : 'Compliance Staging Mode (Real Payments Inactive)'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveView('marketplace')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Marketplace
            </button>
            <button
              type="button"
              onClick={() => setActiveView('commission-model')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Commission Model
            </button>
            <button
              type="button"
              onClick={() => setActiveView('member-portal')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Member Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MarketplaceProvider>
        <AppShell />
      </MarketplaceProvider>
    </ErrorBoundary>
  );
}
