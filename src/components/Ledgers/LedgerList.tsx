import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Database } from '../../lib/database.types';
import { ShieldCheck, Wallet, Plus, CreditCard as Edit, Archive, Users, Trash2, Share2, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getCryptoUsdSpotPrice, SupportedCryptoSymbol } from '../../utils/currencyConverter';

type Ledger = Database['public']['Tables']['ledgers']['Row'];

interface LedgerWithBalance extends Ledger {
  balance: number;
}

interface LedgerListProps {
  onEdit: (ledger: Ledger) => void;
  onNew: () => void;
  onShare: (ledger: Ledger) => void;
}

const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formatUsd = (value: number) => usdFormatter.format(value);

const normalizeCurrencyCode = (value?: string | null) => (value || '').toUpperCase();

const getCurrencyDisplayLabel = (currency?: string | null) => {
  const normalized = normalizeCurrencyCode(currency);
  if (normalized === 'BTC') return '₿';
  if (normalized === 'ETH') return 'Ξ';
  return currency || 'USD';
};

const isCryptoCurrency = (currency?: string | null): currency is SupportedCryptoSymbol => {
  if (!currency) return false;
  const normalized = currency.toUpperCase();
  return normalized === 'BTC' || normalized === 'ETH';
};

export default function LedgerList({ onEdit, onNew, onShare }: LedgerListProps) {
  const [ledgers, setLedgers] = useState<LedgerWithBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [showArchived, setShowArchived] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [cryptoPrices, setCryptoPrices] = useState<Partial<Record<SupportedCryptoSymbol, number>>>({});
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchLedgers();
  }, [showArchived]);

  useEffect(() => {
    const symbols = new Set<SupportedCryptoSymbol>();
    ledgers.forEach((ledger) => {
      if (ledger.is_crypto && isCryptoCurrency(ledger.currency_code)) {
        symbols.add(normalizeCurrencyCode(ledger.currency_code) as SupportedCryptoSymbol);
      }
    });

    if (symbols.size === 0) {
      return;
    }

    let isMounted = true;

    (async () => {
      try {
        const entries = await Promise.all(
          Array.from(symbols).map(async (symbol) => {
            const price = await getCryptoUsdSpotPrice(symbol);
            return [symbol, price] as const;
          })
        );

        if (!isMounted) return;

        setCryptoPrices((prev) => {
          const next = { ...prev };
          entries.forEach(([symbol, price]) => {
            next[symbol] = price;
          });
          return next;
        });
      } catch (error) {
        console.error('Failed to fetch crypto prices for ledgers', error);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [ledgers]);

  const fetchLedgers = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        setLedgers([]);
        setLoading(false);
        return;
      }

      setCurrentUserId(user.id);

      const { data: ownedLedgers, error: ownedError } = await supabase
        .from('ledgers')
        .select('*')
        .eq('owner_id', user.id)
        .eq('is_archived', showArchived);

      if (ownedError) throw ownedError;

      const { data: sharedPermissions, error: sharedError } = await supabase
        .from('ledger_permissions')
        .select('ledger_id')
        .eq('user_id', user.id);

      if (sharedError) throw sharedError;

      const sharedLedgerIds = sharedPermissions?.map(p => p.ledger_id) || [];
      let sharedLedgers: any[] = [];

      if (sharedLedgerIds.length > 0) {
        const { data: sharedLedgersData, error: sharedLedgersError } = await supabase
          .from('ledgers')
          .select('*')
          .in('id', sharedLedgerIds)
          .eq('is_archived', showArchived);

        if (sharedLedgersError) throw sharedLedgersError;
        sharedLedgers = sharedLedgersData || [];
      }

      const allLedgers = [...(ownedLedgers || []), ...sharedLedgers];
      const uniqueLedgers = allLedgers.filter((ledger, index, self) =>
        index === self.findIndex((l) => l.id === ledger.id)
      );

      const ledgersData = uniqueLedgers;

      const ledgerIds = ledgersData?.map(l => l.id) || [];
      const { data: balancesData } = await supabase
        .from('ledger_balances')
        .select('*')
        .in('ledger_id', ledgerIds);

      const ledgersWithBalances = ledgersData?.map(ledger => {
        const balance = balancesData?.find(b => b.ledger_id === ledger.id);
        return {
          ...ledger,
          balance: Number(balance?.balance || 0),
        };
      }) || [];

      setLedgers(ledgersWithBalances);
    } catch (error: any) {
      toast.error('Failed to load ledgers');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleArchive = async (ledger: Ledger) => {
    if (!confirm(`Are you sure you want to ${ledger.is_archived ? 'restore' : 'archive'} "${ledger.name}"?`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('ledgers')
        .update({ is_archived: !ledger.is_archived })
        .eq('id', ledger.id);

      if (error) throw error;

      toast.success(`Ledger ${ledger.is_archived ? 'restored' : 'archived'} successfully`);
      fetchLedgers();
    } catch (error: any) {
      toast.error('Failed to update ledger');
      console.error(error);
    }
  };

  const handleDelete = async (ledger: Ledger) => {
    if (!confirm(`Are you sure you want to permanently delete "${ledger.name}"? This cannot be undone.`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('ledgers')
        .delete()
        .eq('id', ledger.id);

      if (error) throw error;

      toast.success('Ledger deleted successfully');
      fetchLedgers();
    } catch (error: any) {
      toast.error('Failed to delete ledger. It may have associated transactions.');
      console.error(error);
    }
  };

  if (loading) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/80 px-6 py-12 text-center text-slate-500 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-ledger-slate/80 dark:text-white/70">
        Syncing ledgers...
      </div>
    );
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredLedgers = normalizedQuery
    ? ledgers.filter((ledger) => ledger.name?.toLowerCase().includes(normalizedQuery))
    : ledgers;
  const hasLedgers = ledgers.length > 0;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-white/10 bg-white/75 px-5 py-4 shadow-inner shadow-black/5 dark:border-white/5 dark:bg-white/5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-ledger-purple">Ledger visibility</p>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {showArchived ? 'Viewing archived ledgers' : 'Viewing active ledgers'}
            </p>
          </div>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-end">
            <div className="relative flex-1 lg:max-w-xs">
              <label htmlFor="ledger-search" className="sr-only">
                Search ledgers
              </label>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="ledger-search"
                type="search"
                placeholder="Search ledgers"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="w-full rounded-2xl border border-white/20 bg-white/80 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-ledger-purple dark:border-white/10 dark:bg-ledger-slate/60 dark:text-white"
              />
            </div>
            <button
              onClick={() => setShowArchived(!showArchived)}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/70 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:bg-white/5 dark:text-white/80 dark:hover:text-ledger-purple"
            >
              {showArchived ? 'Show active ledgers' : 'Show archived ledgers'}
            </button>
            <button
              onClick={onNew}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-ledger-accent px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition hover:opacity-90"
            >
              <Plus size={16} />
              New Ledger
            </button>
          </div>
        </div>
      </div>

      {!hasLedgers ? (
        <div className="rounded-3xl border border-dashed border-ledger-purple/40 bg-white/90 p-10 text-center text-slate-600 shadow-inner shadow-black/5 dark:border-white/20 dark:bg-ledger-slate/70 dark:text-white/70">
          <Wallet className="mx-auto mb-4 h-16 w-16 text-ledger-purple" />
          <h3 className="mb-2 text-xl font-semibold text-slate-900 dark:text-white">
            {showArchived ? 'No archived ledgers' : 'No ledgers yet'}
          </h3>
          <p className="mb-6 text-sm">
            {showArchived
              ? 'You have no archived ledgers.'
              : 'Create your first ledger to start tracking your finances.'}
          </p>
          {!showArchived && (
            <button
              onClick={onNew}
              className="inline-flex items-center gap-2 rounded-2xl bg-ledger-accent px-5 py-3 text-sm font-semibold text-white shadow-glow transition hover:opacity-90"
            >
              <Plus className="h-5 w-5" />
              Create Ledger
            </button>
          )}
        </div>
      ) : filteredLedgers.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-ledger-purple/40 bg-white/90 p-10 text-center text-slate-600 shadow-inner shadow-black/5 dark:border-white/20 dark:bg-ledger-slate/70 dark:text-white/70">
          <Search className="mx-auto mb-4 h-12 w-12 text-ledger-purple" />
          <h3 className="mb-2 text-xl font-semibold text-slate-900 dark:text-white">No matches found</h3>
          <p className="text-sm text-slate-500 dark:text-white/70">
            Try adjusting your search to find a ledger by name.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {filteredLedgers.map((ledger) => {
            const isCryptoLedger = ledger.is_crypto && isCryptoCurrency(ledger.currency_code);
            const normalizedCurrency = normalizeCurrencyCode(ledger.currency_code);
            const balanceFractionDigits = isCryptoLedger ? 8 : 2;
            const balanceDisplay = Math.abs(ledger.balance).toLocaleString('en-US', {
              minimumFractionDigits: balanceFractionDigits,
              maximumFractionDigits: balanceFractionDigits,
            });
            const cryptoUsdValue =
              isCryptoLedger && normalizedCurrency
                ? (cryptoPrices[normalizedCurrency as SupportedCryptoSymbol] ?? null)
                : null;
            const usdEquivalent =
              cryptoUsdValue !== null && cryptoUsdValue !== undefined ? ledger.balance * cryptoUsdValue : null;
            const currencyLabel = getCurrencyDisplayLabel(ledger.currency_code);

            return (
              <div
                key={ledger.id}
                className={`rounded-3xl border border-white/10 bg-white/95 p-6 text-slate-900 shadow-inner shadow-black/5 transition hover:-translate-y-0.5 hover:shadow-black/10 dark:border-white/5 dark:bg-ledger-slate/80 dark:text-white ${ledger.is_archived ? 'opacity-75' : ''
                  }`}
              >
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <Link
                    to={`/transactions?ledger=${ledger.id}`}
                    className="group inline-flex cursor-pointer"
                  >
                    <div className="inline-flex items-center gap-2 rounded-full border border-ledger-purple/30 bg-ledger-purple/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-ledger-purple transition-colors group-hover:border-ledger-purple group-hover:bg-ledger-purple/20">
                      <ShieldCheck size={20} />
                      {ledger.name}
                    </div>
                  </Link>
                  <div className="flex flex-col items-end text-right">
                    <span
                      className={`text-2xl font-semibold sm:text-xl ${ledger.balance >= 0 ? 'text-income-500' : 'text-expense-500'
                        }`}
                    >
                      {isCryptoLedger ? (
                        <>
                          {balanceDisplay}{' '}
                          <span className="text-sm font-medium text-slate-500 dark:text-white/70">
                            {currencyLabel}
                            {currencyLabel !== ledger.currency_code ? ` ${ledger.currency_code}` : ''}
                          </span>
                        </>
                      ) : (
                        <>
                          ${balanceDisplay}{' '}
                          <span className="text-xs uppercase tracking-wider text-slate-500">
                            {ledger.currency_code}
                          </span>
                        </>
                      )}
                    </span>
                    {isCryptoLedger && usdEquivalent !== null && (
                      <span className="text-xs text-slate-500 dark:text-white/70">
                        ≈ {formatUsd(usdEquivalent)} USD
                      </span>
                    )}
                  </div>
                </div>

                {ledger.description && (
                  <p className="mb-4 line-clamp-2 text-sm text-slate-500">{ledger.description}</p>
                )}

                <div className="flex items-center justify-between border-t border-white/10 pt-4 text-sm">
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => onEdit(ledger)}
                      className="rounded-2xl border border-white/20 p-2 text-slate-500 transition hover:border-ledger-purple hover:text-ledger-purple dark:border-white/10 dark:text-white/70"
                      title="Edit"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    {!showArchived && ledger.owner_id === currentUserId && (
                      <button
                        onClick={() => onShare(ledger)}
                        className="rounded-2xl border border-white/20 p-2 text-slate-500 transition hover:border-blue-500 hover:text-blue-500 dark:border-white/10 dark:text-white/70"
                        title="Share"
                      >
                        <Share2 className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      onClick={() => handleArchive(ledger)}
                      className="rounded-2xl border border-white/20 p-2 text-slate-500 transition hover:border-amber-500 hover:text-amber-500 dark:border-white/10 dark:text-white/70"
                      title={ledger.is_archived ? 'Restore' : 'Archive'}
                    >
                      <Archive className="h-4 w-4" />
                    </button>
                    {showArchived && (
                      <button
                        onClick={() => handleDelete(ledger)}
                        className="rounded-2xl border border-white/20 p-2 text-slate-500 transition hover:border-red-500 hover:text-red-500 dark:border-white/10 dark:text-white/70"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    {ledger.is_shared && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-ledger-purple/10 px-2 py-1 text-ledger-purple">
                        <Users className="h-3.5 w-3.5" />
                        Shared
                      </span>
                    )}
                    {ledger.is_archived && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/60 px-2 py-1 text-slate-600 dark:bg-white/10 dark:text-white/70">
                        <Archive className="h-3.5 w-3.5" />
                        Archived
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
