import { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  ChevronRight,
  FolderPlus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Language, VaultAsset, VaultCategory } from '../types/vault';
import { copy, getBsdaLabel, getNomineeLabel, getSubtypeLabel } from '../lib/i18n';
import { daysSince, daysUntil, formatInr } from '../lib/cryptoVault';
import { maskRefDisplay } from '../lib/privacyGuard';
import { CATEGORY_COLOR_MAP, COLOR_KEY_OPTIONS } from './colorTokens';

interface AssetVaultViewProps {
  lang: Language;
  categories: VaultCategory[];
  assets: VaultAsset[];
  hideValues: boolean;
  initialCategoryFilter?: string;
  initialStatusFilter?: string;
  onAddAsset: (defaultCategoryId?: string) => void;
  onEditAsset: (asset: VaultAsset) => void;
  onToggleArchive: (assetId: string) => void;
  onDeleteAsset: (assetId: string) => void;
  onVerifyToday: (assetId: string) => void;
  onAddCategory: (category: VaultCategory) => void;
  onDeleteCategory: (categoryId: string) => void;
  selectedAsset: VaultAsset | null;
  onSelectAsset: (asset: VaultAsset | null) => void;
}

export function AssetVaultView({
  lang,
  categories,
  assets,
  hideValues,
  initialCategoryFilter = 'all',
  initialStatusFilter = 'active',
  onAddAsset,
  onEditAsset,
  onToggleArchive,
  onDeleteAsset,
  onVerifyToday,
  onAddCategory,
  onDeleteCategory,
  selectedAsset,
  onSelectAsset,
}: AssetVaultViewProps) {
  const t = copy[lang];
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(initialCategoryFilter);
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [sortBy, setSortBy] = useState<'value' | 'verified' | 'maturity' | 'name'>('value');
  const [showNewCatModal, setShowNewCatModal] = useState(false);
  const [catNameEn, setCatNameEn] = useState('');
  const [catNameHi, setCatNameHi] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catColor, setCatColor] = useState<VaultCategory['colorKey']>('emerald');
  const [catError, setCatError] = useState('');

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets
      .filter((a) => {
        if (categoryFilter !== 'all' && a.categoryId !== categoryFilter) return false;
        if (statusFilter === 'active' && a.archived) return false;
        if (statusFilter === 'archived' && !a.archived) return false;
        if (
          statusFilter === 'nominee' &&
          (a.archived || (a.nomineeStatus !== 'pending' && a.nomineeStatus !== 'verify'))
        ) {
          return false;
        }
        if (statusFilter === 'review' && (a.archived || daysSince(a.lastVerifiedDate) <= 90)) {
          return false;
        }
        if (!q) return true;
        const hay = [
          a.institution,
          a.titleEn,
          a.titleHi,
          a.maskedRef,
          a.secondaryRef,
          a.nomineeName,
          a.statementLocation,
          a.handoverNotes,
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        if (sortBy === 'value') return (b.currentValueInr || 0) - (a.currentValueInr || 0);
        if (sortBy === 'verified') {
          return a.lastVerifiedDate.localeCompare(b.lastVerifiedDate);
        }
        if (sortBy === 'maturity') {
          const da = daysUntil(a.maturityDate) ?? 99999;
          const db = daysUntil(b.maturityDate) ?? 99999;
          return da - db;
        }
        return `${a.institution} ${a.titleEn}`.localeCompare(`${b.institution} ${b.titleEn}`);
      });
  }, [assets, search, categoryFilter, statusFilter, sortBy]);

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catNameEn.trim()) return;
    const id = `custom_${catNameEn
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')}_${Date.now().toString(36).slice(-3)}`;
    onAddCategory({
      id,
      nameEn: catNameEn.trim(),
      nameHi: catNameHi.trim() || catNameEn.trim(),
      descriptionEn: catDesc.trim(),
      descriptionHi: catDesc.trim(),
      colorKey: catColor,
      isSystem: false,
      sortOrder: categories.length + 1,
    });
    setCatNameEn('');
    setCatNameHi('');
    setCatDesc('');
    setShowNewCatModal(false);
  };

  const getCategory = (id: string) => categories.find((c) => c.id === id);

  const selectedCategory = selectedAsset ? getCategory(selectedAsset.categoryId) : null;

  return (
    <div className="space-y-5">
      {/* Search & Controls */}
      <div className="rounded-3xl border border-line bg-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.vault.searchPlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-line bg-canvas pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort entries"
            className="min-h-[44px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
          >
            <option value="value">{t.vault.sortValue}</option>
            <option value="verified">{t.vault.sortVerified}</option>
            <option value="maturity">{t.vault.sortMaturity}</option>
            <option value="name">{t.vault.sortName}</option>
          </select>
          <button
            type="button"
            onClick={() => setShowNewCatModal(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-line bg-surface-elevated px-4 text-sm font-medium text-ink hover:bg-canvas transition-colors whitespace-nowrap shrink-0"
          >
            <FolderPlus className="h-4 w-4" />
            <span>{t.actions.addCategory}</span>
          </button>
        </div>

        {/* Category segmented filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              categoryFilter === 'all'
                ? 'bg-accent text-white dark:text-slate-950'
                : 'bg-surface-elevated text-ink-muted hover:text-ink'
            }`}
          >
            {t.vault.allCategories} ({assets.filter((a) => !a.archived).length})
          </button>
          {categories
            .slice()
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((cat) => {
              const count = assets.filter((a) => !a.archived && a.categoryId === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat.id
                      ? 'bg-accent text-white dark:text-slate-950'
                      : 'bg-surface-elevated text-ink-muted hover:text-ink'
                  }`}
                >
                  {lang === 'hi' ? cat.nameHi : cat.nameEn} ({count})
                </button>
              );
            })}
        </div>

        {/* Status quick filter & custom category delete */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'active', label: t.vault.activeOnly },
              { id: 'nominee', label: t.vault.needsNominee },
              { id: 'review', label: t.vault.needsReview },
              { id: 'archived', label: t.vault.archivedOnly },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStatusFilter(item.id)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  statusFilter === item.id
                    ? 'bg-ink text-canvas'
                    : 'text-ink-muted hover:bg-surface-elevated hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {categoryFilter !== 'all' && !getCategory(categoryFilter)?.isSystem && (
            <button
              type="button"
              onClick={() => {
                const hasAssets = assets.some((a) => a.categoryId === categoryFilter);
                if (hasAssets) {
                  setCatError(t.vault.noCustomDelete);
                  return;
                }
                setCatError('');
                onDeleteCategory(categoryFilter);
                setCategoryFilter('all');
              }}
              className="text-xs font-medium text-rose-500 hover:underline whitespace-nowrap"
            >
              {lang === 'hi' ? 'यह कस्टम श्रेणी हटाएँ' : 'Remove custom category'}
            </button>
          )}
        </div>
        {catError && (
          <p className="text-xs text-rose-500">{catError}</p>
        )}
      </div>

      {/* Asset List */}
      <div className="rounded-3xl border border-line bg-surface overflow-hidden">
        {filteredAssets.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h3 className="text-base font-semibold text-ink">{t.vault.emptyTitle}</h3>
            <p className="mt-1.5 text-sm text-ink-muted">{t.vault.emptySubtitle}</p>
            <button
              type="button"
              onClick={() => onAddAsset(categoryFilter === 'all' ? undefined : categoryFilter)}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white dark:text-slate-950"
            >
              <Plus className="h-4 w-4" />
              <span>{t.vault.addFirst}</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {filteredAssets.map((asset) => {
              const cat = getCategory(asset.categoryId);
              const color = cat ? CATEGORY_COLOR_MAP[cat.colorKey] : CATEGORY_COLOR_MAP.slate;
              const stale = daysSince(asset.lastVerifiedDate) > 90;
              const metalGrams = (asset.metalLogs || []).reduce((s, l) => s + l.grams, 0);

              return (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => onSelectAsset(asset)}
                  className="w-full min-h-[72px] px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-surface-elevated/60 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-sm sm:text-base font-semibold text-ink">
                        {asset.institution}
                      </span>
                      <span className="text-sm text-ink-muted truncate">
                        {lang === 'hi' ? asset.titleHi : asset.titleEn}
                      </span>
                    </div>

                    {/* Zero-pill unboxed metadata line */}
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
                      <span className={color.text}>
                        {cat ? (lang === 'hi' ? cat.nameHi : cat.nameEn) : asset.categoryId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{maskRefDisplay(asset.maskedRef)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          asset.nomineeStatus === 'registered'
                            ? 'text-teal-700 dark:text-teal-300'
                            : asset.nomineeStatus === 'pending' || asset.nomineeStatus === 'verify'
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-ink-muted'
                        }
                      >
                        {lang === 'hi' ? 'नॉमिनी:' : 'Nominee:'}{' '}
                        {getNomineeLabel(asset.nomineeStatus, lang)}
                      </span>
                      {asset.categoryId === 'demat' && asset.bsdaStatus !== 'not_applicable' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{getBsdaLabel(asset.bsdaStatus, lang)}</span>
                        </>
                      )}
                      {metalGrams > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{metalGrams.toFixed(2)}g</span>
                        </>
                      )}
                      {stale && !asset.archived && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700 dark:text-amber-300 font-medium">
                            {lang === 'hi' ? 'सत्यापन बाकी' : 'Review due'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right tabular-nums">
                      <p className="text-sm sm:text-base font-bold text-ink">
                        {formatInr(asset.currentValueInr, hideValues)}
                      </p>
                      <p className="text-[11px] font-mono text-ink-muted">
                        {asset.lastVerifiedDate}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-ink-muted" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Slide-over Asset Detail Drawer */}
      {selectedAsset && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm no-print">
          <div className="w-full max-w-lg h-full bg-surface border-l border-line flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4 shrink-0">
              <div className="min-w-0">
                <p className="text-xs font-medium text-ink-muted">
                  {selectedCategory
                    ? lang === 'hi'
                      ? selectedCategory.nameHi
                      : selectedCategory.nameEn
                    : selectedAsset.categoryId}{' '}
                  · {getSubtypeLabel(selectedAsset.subtype, lang)}
                </p>
                <h2 className="text-lg font-bold text-ink truncate">
                  {selectedAsset.institution}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectAsset(null)}
                aria-label={t.actions.close}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-elevated hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              <div>
                <p className="text-sm text-ink-muted">
                  {lang === 'hi' ? selectedAsset.titleHi : selectedAsset.titleEn}
                </p>
                <p className="mt-1 text-3xl font-bold tabular-nums text-ink">
                  {formatInr(selectedAsset.currentValueInr, hideValues)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 border-y border-line py-4 text-sm">
                <div>
                  <p className="text-xs text-ink-muted">{t.form.maskedRef}</p>
                  <p className="mt-1 font-mono font-semibold text-ink">
                    {maskRefDisplay(selectedAsset.maskedRef)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">{t.form.lastVerified}</p>
                  <p className="mt-1 font-mono font-semibold text-ink tabular-nums">
                    {selectedAsset.lastVerifiedDate}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-xs text-ink-muted">{t.form.secondaryRef}</p>
                  <p className="mt-1 text-ink">{selectedAsset.secondaryRef || '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">{t.form.nomineeStatus}</p>
                  <p className="mt-1 font-semibold text-ink">
                    {getNomineeLabel(selectedAsset.nomineeStatus, lang)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-muted">{t.form.nomineeName}</p>
                  <p className="mt-1 text-ink">{selectedAsset.nomineeName || '—'}</p>
                </div>
                {selectedAsset.maturityDate && (
                  <div>
                    <p className="text-xs text-ink-muted">{t.form.maturityDate}</p>
                    <p className="mt-1 font-mono text-ink tabular-nums">
                      {selectedAsset.maturityDate}
                    </p>
                  </div>
                )}
                {selectedAsset.interestRate !== undefined && (
                  <div>
                    <p className="text-xs text-ink-muted">{t.form.interestRate}</p>
                    <p className="mt-1 font-mono text-ink tabular-nums">
                      {selectedAsset.interestRate}%
                    </p>
                  </div>
                )}
                {selectedAsset.sipAmount !== undefined && (
                  <div>
                    <p className="text-xs text-ink-muted">{t.form.sipAmount}</p>
                    <p className="mt-1 font-mono text-ink tabular-nums">
                      {formatInr(selectedAsset.sipAmount, hideValues)}
                      {selectedAsset.sipDate ? ` (Day ${selectedAsset.sipDate})` : ''}
                    </p>
                  </div>
                )}
                {selectedAsset.categoryId === 'demat' && (
                  <div>
                    <p className="text-xs text-ink-muted">{t.form.bsdaStatus}</p>
                    <p className="mt-1 font-semibold text-ink">
                      {getBsdaLabel(selectedAsset.bsdaStatus, lang)}
                    </p>
                  </div>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold text-ink-muted">
                  {t.form.statementLocation}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink">
                  {selectedAsset.statementLocation || '—'}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-ink-muted">
                  {t.form.handoverNotes}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink whitespace-pre-line">
                  {selectedAsset.handoverNotes || '—'}
                </p>
              </div>

              {selectedAsset.redemptionInstructions && (
                <div>
                  <p className="text-xs font-semibold text-ink-muted">
                    {t.form.redemptionInstructions}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink whitespace-pre-line">
                    {selectedAsset.redemptionInstructions}
                  </p>
                </div>
              )}

              {selectedAsset.metalLogs && selectedAsset.metalLogs.length > 0 && (
                <div className="border-t border-line pt-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-ink">{t.form.metalLogs}</h3>
                    <span className="text-xs font-mono font-semibold text-accent tabular-nums">
                      {selectedAsset.metalLogs
                        .reduce((s, l) => s + l.grams, 0)
                        .toFixed(2)}
                      g total
                    </span>
                  </div>
                  <div className="mt-2 divide-y divide-line">
                    {selectedAsset.metalLogs.map((log) => (
                      <div key={log.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-medium text-ink">
                            {log.date} · {log.grams}g ({log.metal === 'gold' ? '24K Au' : '999 Ag'})
                          </p>
                          {log.platformNote && (
                            <p className="text-ink-muted mt-0.5">{log.platformNote}</p>
                          )}
                        </div>
                        <span className="font-mono tabular-nums font-semibold text-ink">
                          {formatInr(log.amountInr, hideValues)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-line p-4 shrink-0 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onVerifyToday(selectedAsset.id)}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-white dark:text-slate-950 hover:opacity-90 whitespace-nowrap"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{t.actions.verifyToday}</span>
              </button>
              <button
                type="button"
                onClick={() => onEditAsset(selectedAsset)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-elevated px-4 text-xs font-semibold text-ink hover:bg-canvas whitespace-nowrap"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{t.actions.edit}</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleArchive(selectedAsset.id)}
                title={selectedAsset.archived ? t.actions.restore : t.actions.archive}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface-elevated text-ink-muted hover:text-ink"
              >
                {selectedAsset.archived ? (
                  <RotateCcw className="h-4 w-4" />
                ) : (
                  <Archive className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteAsset(selectedAsset.id);
                  onSelectAsset(null);
                }}
                title={t.actions.delete}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface-elevated text-rose-500 hover:bg-rose-500/10"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Category Modal */}
      {showNewCatModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm no-print">
          <form
            onSubmit={handleCreateCategory}
            className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-ink">{t.vault.newCategoryTitle}</h2>
              <button
                type="button"
                onClick={() => setShowNewCatModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-elevated"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">
                {t.vault.catNameEn} *
              </label>
              <input
                type="text"
                required
                value={catNameEn}
                onChange={(e) => setCatNameEn(e.target.value)}
                placeholder="e.g. PPF & EPF, Term Insurance"
                className="mt-1.5 w-full min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">
                {t.vault.catNameHi}
              </label>
              <input
                type="text"
                value={catNameHi}
                onChange={(e) => setCatNameHi(e.target.value)}
                placeholder="जैसे PPF और EPF, टर्म बीमा"
                className="mt-1.5 w-full min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">
                {t.vault.catDesc}
              </label>
              <input
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Long-term retirement or protection policies"
                className="mt-1.5 w-full min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted">
                {t.vault.catColor}
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {COLOR_KEY_OPTIONS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCatColor(key)}
                    aria-label={key}
                    className={`h-8 w-8 rounded-lg ${CATEGORY_COLOR_MAP[key].bar} ${
                      catColor === key ? 'ring-2 ring-offset-2 ring-ink ring-offset-surface' : ''
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewCatModal(false)}
                className="min-h-[42px] rounded-xl border border-line px-4 text-sm text-ink hover:bg-surface-elevated"
              >
                {t.actions.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-accent px-5 text-sm font-semibold text-white dark:text-slate-950"
              >
                {t.actions.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
