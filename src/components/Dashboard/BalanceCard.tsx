import DashboardCard from './DashboardCard';
import { creditCardData } from '../../data/dashboardData';

export default function BalanceCard() {
  return (
    <DashboardCard>
      <div className="rounded-3xl bg-gradient-to-br from-[#5A5DE6] via-ledger-purple to-ledger-accent p-6 text-white shadow-inner shadow-black/30">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.4em] text-white/70">Virtual Card</p>
            <p className="mt-6 text-2xl font-semibold tracking-wide">{creditCardData.masked}</p>
          </div>
          <div className="h-12 w-[72px] rounded-full bg-white/30">
            <div className="flex h-full items-center justify-center gap-2">
              <span className="h-10 w-10 rounded-full bg-white/80" />
              <span className="h-10 w-10 rounded-full border-4 border-white/60" />
            </div>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-between">
          <div>
            <p className="text-sm text-white/70">{creditCardData.label}</p>
            <p className="text-3xl font-semibold">${creditCardData.balance.toFixed(2)}</p>
          </div>
          <div className="rounded-2xl bg-white/20 px-4 py-2 text-sm font-semibold uppercase tracking-wide">Master</div>
        </div>
      </div>
    </DashboardCard>
  );
}
