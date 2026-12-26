import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import type { Language, VaultAsset, VaultCategory } from '../types/vault';
import { copy, getNomineeLabel } from '../lib/i18n';
import { daysSince, daysUntil, formatInr } from '../lib/cryptoVault';
import { CATEGORY_COLOR_MAP } from './colorTokens';

interface DashboardViewProps {
  lang: Language;
  categories: VaultCategory[];
  assets: VaultAsset[];
  lastUpdatedAt: string;
  hideValues: boolean;
  onToggleHideValues: () => void;
  onAddAsset: () => void;
  onLoadStarter: () => void;
  onNavigateVault: (categoryFilter?: string, statusFilter?: string) => void;
  onSelectAsset: (asset: VaultAsset) => void;
}

export function DashboardView({
  lang,
  categories,
  assets,
  lastUpdatedAt,
  hideValues,
  onToggleHideValues,
  onAddAsset,
  onLoadStarter,
  onNavigateVault,
  onSelectAsset,
}: DashboardViewProps) {
  const t = copy[lang];
  const activeAssets = assets.filter((a) => !a.archived);
  const totalValue = activeAssets.reduce((sum, a) => sum + (a.currentValueInr || 0), 0);

  const categoryTotals = categories
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((cat) => {
      const items = activeAssets.filter((a) => a.categoryId === cat.id);
      const value = items.reduce((s, a) => s + (a.currentValueInr || 0), 0);
      const pct = totalValue > 0 ? (value / totalValue) * 100 : 0;
      return { category: cat, count: items.length, value, pct };
    });

  const nomineeRegisteredCount = activeAssets.filter(
    (a) => a.nomineeStatus === 'registered'
  ).length;
  const nomineePendingAssets = activeAssets.filter(
    (a) => a.nomineeStatus === 'pending' || a.nomineeStatus === 'verify'
  );
  const staleAssets = activeAssets.filter((a) => daysSince(a.lastVerifiedDate) > 90);
  const upcomingMaturities = activeAssets
    .map((a) => ({ asset: a, days: daysUntil(a.maturityDate) }))
    .filter((x) => x.days !== null && x.days <= 90)
    .sort((a, b) => (a.days ?? 999) - (b.days ?? 999));

  const totalMonthlySip = activeAssets.reduce((s, a) => s + (a.sipAmount || 0), 0);
  const metalWeights = activeAssets.reduce(
    (acc, a) => {
      (a.metalLogs || []).forEach((log) => {
        if (log.metal === 'gold') acc.gold += log.grams;
        if (log.metal === 'silver') acc.silver += log.grams;
      });
      return acc;
    },
    { gold: 0, silver: 0 }
  );

  // Donut chart SVG geometry
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const nonZeroSegments = categoryTotals.filter((c) => c.value > 0);
  let cumulativeOffset = 0;

  if (activeAssets.length === 0) {
    return (
      <div className="rounded-3xl border border-line bg-surface px-6 py-16 text-center max-w-2xl mx-auto">
        <p className="text-xs font-medium text-accent">
          {lang === 'hi'
            ? 'ऑफलाइन · AES-256-GCM सुरक्षित'
            : 'Offline-first · AES-256-GCM encrypted'}
        </p>
        <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink text-balance">
          {lang === 'hi'
            ? 'अपना पहला बैंक या निवेश खाता जोड़ें'
            : 'Add your first bank or investment account'}
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-ink-muted max-w-md mx-auto">
          {lang === 'hi'
            ? 'कोई भी कस्टम बैंक, म्यूचुअल फ़ंड, डीमैट या गोल्ड/सिल्वर खाता अपनी मर्ज़ी के नाम से जोड़ें। कोई डमी डेटा नहीं।'
            : 'Enter any custom bank, mutual fund, demat, or gold/silver name. No locked banks and no fake sample balances.'}
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onAddAsset}
            className="min-h-[46px] rounded-xl bg-accent px-6 text-sm font-semibold text-white dark:text-slate-950 hover:opacity-90 whitespace-nowrap"
          >
            {t.actions.addAsset}
          </button>
          <button
            type="button"
            onClick={onLoadStarter}
            className="min-h-[46px] rounded-xl border border-line bg-surface-elevated px-5 text-sm font-medium text-ink hover:bg-canvas whitespace-nowrap"
          >
            {lang === 'hi' ? '6-खाता खाली टेम्पलेट भरें' : 'Load 6-account ₹0 starter'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Hero Net Worth Split */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-3xl border border-line bg-surface p-6 lg:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-ink-muted">
                {t.dashboard.totalNetWorth}
              </p>
              <button
                type="button"
                onClick={onToggleHideValues}
                aria-label={hideValues ? t.actions.showValues : t.actions.hideValues}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-line bg-surface-elevated px-3 text-xs font-medium text-ink hover:bg-canvas transition-colors whitespace-nowrap"
              >
                {hideValues ? (
                  <Eye className="h-3.5 w-3.5" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" />
                )}
                <span>{hideValues ? t.actions.showValues : t.actions.hideValues}</span>
              </button>
            </div>

            <div className="mt-3 text-4xl sm:text-5xl font-bold tracking-tight tabular-nums text-ink">
              {formatInr(totalValue, hideValues)}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-ink-muted">
              <span className="tabular-nums">
                {activeAssets.length} {t.dashboard.activeAssets}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {categories.length} {lang === 'hi' ? 'श्रेणियाँ' : 'categories'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {t.dashboard.lastUpdated}:{' '}
                {new Date(lastUpdatedAt).toLocaleDateString(
                  lang === 'hi' ? 'hi-IN' : 'en-IN',
                  { day: 'numeric', month: 'short', year: 'numeric' }
                )}
              </span>
            </div>
          </div>

          {/* Secondary inline metrics separated by hairline divider */}
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-5 border-t border-line pt-6">
            <div>
              <p className="text-xs text-ink-muted">{t.dashboard.monthlySip}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-ink">
                {formatInr(totalMonthlySip, hideValues)}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">{t.dashboard.metalsWeight}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-ink">
                {metalWeights.gold.toFixed(2)}g Au · {metalWeights.silver.toFixed(1)}g Ag
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">{t.dashboard.nomineeRegistered}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-ink">
                {nomineeRegisteredCount} / {activeAssets.length}
              </p>
            </div>
          </div>
        </div>

        {/* Allocation Donut Chart */}
        <div className="lg:col-span-5 rounded-3xl border border-line bg-surface p-6 lg:p-8 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">
              {t.dashboard.allocationTitle}
            </h2>
            <span className="text-xs text-ink-muted">INR</span>
          </div>

          <div className="mt-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-6">
            <div className="relative h-36 w-36 shrink-0">
              <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="16"
                  className="text-surface-elevated"
                />
                {nonZeroSegments.map(({ category, pct }) => {
                  const dash = (pct / 100) * circumference;
                  const gap = nonZeroSegments.length > 1 ? 2.5 : 0;
                  const strokeDasharray = `${Math.max(dash - gap, 0)} ${circumference}`;
                  const strokeDashoffset = -cumulativeOffset;
                  cumulativeOffset += dash;
                  return (
                    <circle
                      key={category.id}
                      cx="72"
                      cy="72"
                      r={radius}
                      fill="none"
                      stroke={CATEGORY_COLOR_MAP[category.colorKey].stroke}
                      strokeWidth="16"
                      strokeDasharray={strokeDasharray}
                      strokeDashoffset={strokeDashoffset}
                      strokeLinecap="butt"
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xs text-ink-muted">
                  {lang === 'hi' ? 'कुल' : 'Total'}
                </span>
                <span className="text-sm font-bold tabular-nums text-ink">
                  {formatInr(totalValue, hideValues, true)}
                </span>
              </div>
            </div>

            <div className="w-full space-y-2.5">
              {categoryTotals.map(({ category, value, pct }) => {
                const colors = CATEGORY_COLOR_MAP[category.colorKey];
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => onNavigateVault(category.id, 'active')}
                    className="w-full flex items-center justify-between gap-3 text-left rounded-lg py-1 px-1.5 -mx-1.5 hover:bg-surface-elevated transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`h-2.5 w-2.5 rounded-sm shrink-0 ${colors.bar}`} />
                      <span className="text-xs font-medium text-ink truncate">
                        {lang === 'hi' ? category.nameHi : category.nameEn}
                      </span>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <span className="text-xs font-semibold text-ink">
                        {formatInr(value, hideValues, true)}
                      </span>
                      <span className="ml-2 text-xs text-ink-muted">
                        {pct.toFixed(0)}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Family Handover Readiness & Category Bars */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-3xl border border-line bg-surface p-6">
          <h2 className="text-base font-semibold text-ink">
            {t.dashboard.readinessTitle}
          </h2>
          <div className="mt-4 divide-y divide-line">
            <button
              type="button"
              onClick={() => onNavigateVault('all', 'active')}
              className="w-full flex items-center justify-between py-3.5 text-left hover:opacity-80 transition-opacity"
            >
              <div className="flex items-center gap-2.5 text-sm text-ink">
                <CheckCircle2 className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0" />
                <span>{t.dashboard.nomineeRegistered}</span>
              </div>
              <span className="text-sm font-semibold tabular-nums text-ink">
                {nomineeRegisteredCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateVault('all', 'nominee')}
              className="w-full flex items-center justify-between py-3.5 text-left hover:opacity-80 transition-opacity"
            >
              <div className="flex items-center gap-2.5 text-sm text-ink">
                <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>{t.dashboard.nomineePending}</span>
              </div>
              <span className="text-sm font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                {nomineePendingAssets.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateVault('all', 'review')}
              className="w-full flex items-center justify-between py-3.5 text-left hover:opacity-80 transition-opacity"
            >
              <div className="flex items-center gap-2.5 text-sm text-ink">
                <CalendarClock className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>{t.dashboard.staleReviews}</span>
              </div>
              <span className="text-sm font-semibold tabular-nums text-ink">
                {staleAssets.length}
              </span>
            </button>
          </div>
        </div>

        {/* Upcoming Maturities */}
        <div className="lg:col-span-7 rounded-3xl border border-line bg-surface p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">
              {t.dashboard.upcomingMaturity}
            </h2>
            <button
              type="button"
              onClick={() => onNavigateVault('bank', 'active')}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              <span>{t.dashboard.viewAll}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {upcomingMaturities.length === 0 ? (
            <p className="mt-5 text-sm text-ink-muted">{t.dashboard.noMaturities}</p>
          ) : (
            <div className="mt-4 divide-y divide-line">
              {upcomingMaturities.map(({ asset, days }) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => onSelectAsset(asset)}
                  className="w-full flex items-center justify-between gap-4 py-3.5 text-left hover:bg-surface-elevated/60 px-2 -mx-2 rounded-xl transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">
                      {asset.institution} — {lang === 'hi' ? asset.titleHi : asset.titleEn}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted font-mono tabular-nums">
                      {asset.maskedRef} · {asset.maturityDate}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="text-sm font-semibold text-ink">
                      {formatInr(asset.currentValueInr, hideValues)}
                    </p>
                    <p className="text-xs text-amber-700 dark:text-amber-300 font-medium">
                      {days !== null && days < 0
                        ? t.dashboard.matured
                        : `${days} ${t.dashboard.daysLeft}`}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {staleAssets.length > 0 && (
            <div className="mt-6 border-t border-line pt-5">
              <h3 className="text-sm font-semibold text-ink">
                {t.dashboard.reviewNeeded}
              </h3>
              <div className="mt-2 divide-y divide-line">
                {staleAssets.slice(0, 3).map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => onSelectAsset(asset)}
                    className="w-full flex items-center justify-between gap-3 py-2.5 text-left hover:bg-surface-elevated/60 px-2 -mx-2 rounded-xl transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink truncate">
                        {asset.institution} · {lang === 'hi' ? asset.titleHi : asset.titleEn}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {getNomineeLabel(asset.nomineeStatus, lang)} ·{' '}
                        <span className="tabular-nums">
                          {daysSince(asset.lastVerifiedDate)} {t.dashboard.daysAgo}
                        </span>
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-accent whitespace-nowrap shrink-0">
                      {t.dashboard.editAction}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
