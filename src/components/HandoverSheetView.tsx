import { useState } from 'react';
import { Printer, ShieldCheck } from 'lucide-react';
import type {
  Language,
  VaultAsset,
  VaultCategory,
  VaultOwnerProfile,
} from '../types/vault';
import { copy, getBsdaLabel, getNomineeLabel } from '../lib/i18n';
import { formatInr } from '../lib/cryptoVault';
import { maskRefDisplay } from '../lib/privacyGuard';

interface HandoverSheetViewProps {
  lang: Language;
  owner: VaultOwnerProfile;
  categories: VaultCategory[];
  assets: VaultAsset[];
  lastUpdatedAt: string;
  onUpdateOwner: (owner: VaultOwnerProfile) => void;
}

export function HandoverSheetView({
  lang,
  owner,
  categories,
  assets,
  lastUpdatedAt,
  onUpdateOwner,
}: HandoverSheetViewProps) {
  const t = copy[lang];
  const [showValues, setShowValues] = useState(true);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [sheetLang, setSheetLang] = useState<'bilingual' | 'en' | 'hi'>('bilingual');

  const displayAssets = assets.filter((a) => includeArchived || !a.archived);
  const totalActive = assets
    .filter((a) => !a.archived)
    .reduce((s, a) => s + (a.currentValueInr || 0), 0);

  const grouped = categories
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((cat) => ({
      category: cat,
      items: displayAssets.filter((a) => a.categoryId === cat.id),
    }))
    .filter((g) => g.items.length > 0);

  const formattedDate = new Date(lastUpdatedAt).toLocaleString(
    lang === 'hi' ? 'hi-IN' : 'en-IN',
    { dateStyle: 'medium', timeStyle: 'short' }
  );

  return (
    <div className="space-y-6">
      {/* Controls bar (hidden on print) */}
      <div className="no-print rounded-3xl border border-line bg-surface p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-ink">{t.handover.title}</h2>
            <p className="mt-0.5 text-xs text-ink-muted">{t.handover.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white dark:text-slate-950 hover:opacity-90 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            <span>{t.actions.printPdf}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-line pt-4">
          <div>
            <label className="block text-xs font-medium text-ink-muted">
              {t.handover.ownerName}
            </label>
            <input
              type="text"
              value={owner.ownerName}
              onChange={(e) =>
                onUpdateOwner({ ...owner, ownerName: e.target.value })
              }
              placeholder="e.g. Nitin Kumar"
              className="mt-1.5 w-full min-h-[40px] rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">
              {t.handover.familyContact}
            </label>
            <input
              type="text"
              value={owner.familyContactNote}
              onChange={(e) =>
                onUpdateOwner({ ...owner, familyContactNote: e.target.value })
              }
              placeholder="Spouse / Parent (No phone PINs)"
              className="mt-1.5 w-full min-h-[40px] rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted">
              {t.handover.physicalLocation}
            </label>
            <input
              type="text"
              value={owner.handoverLocationNote}
              onChange={(e) =>
                onUpdateOwner({ ...owner, handoverLocationNote: e.target.value })
              }
              placeholder="Blue folder in home safe"
              className="mt-1.5 w-full min-h-[40px] rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 border-t border-line pt-4 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer text-ink">
            <input
              type="checkbox"
              checked={showValues}
              onChange={(e) => setShowValues(e.target.checked)}
              className="h-4 w-4 rounded accent-teal-500"
            />
            <span>{t.handover.showRupeeValues}</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer text-ink">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              className="h-4 w-4 rounded accent-teal-500"
            />
            <span>{t.handover.includeArchived}</span>
          </label>
          <div className="inline-flex items-center gap-2">
            <span className="text-ink-muted">{t.handover.sheetLang}:</span>
            <select
              value={sheetLang}
              onChange={(e) => setSheetLang(e.target.value as typeof sheetLang)}
              className="min-h-[34px] rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink"
            >
              <option value="bilingual">EN + हिन्दी</option>
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </select>
          </div>
        </div>
      </div>

      {/* Printable 1-page A4 sheet preview */}
      <article className="handover-sheet rounded-3xl border border-line bg-white text-slate-900 p-6 sm:p-10 shadow-sm">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              {sheetLang === 'hi'
                ? 'परिवार वित्तीय हैंडओवर सारांश'
                : sheetLang === 'en'
                ? 'Family Financial Handover Summary'
                : 'Family Financial Handover Summary · परिवार वित्तीय हैंडओवर सारांश'}
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              {owner.ownerName ? `${owner.ownerName} · ` : ''}
              {t.handover.generatedLocally}
            </p>
          </div>
          <div className="text-left sm:text-right text-xs text-slate-700 tabular-nums">
            <p className="font-semibold text-slate-900">
              {t.handover.lastUpdatedLabel}: {formattedDate}
            </p>
            {showValues && (
              <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                {t.handover.totalLabel}: {formatInr(totalActive, false)}
              </p>
            )}
          </div>
        </header>

        {(owner.familyContactNote || owner.handoverLocationNote) && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-b border-slate-200 pb-4">
            {owner.familyContactNote && (
              <div>
                <span className="font-semibold text-slate-700">
                  {t.handover.familyContact}:
                </span>{' '}
                <span className="text-slate-900">{owner.familyContactNote}</span>
              </div>
            )}
            {owner.handoverLocationNote && (
              <div>
                <span className="font-semibold text-slate-700">
                  {t.handover.physicalLocation}:
                </span>{' '}
                <span className="text-slate-900">{owner.handoverLocationNote}</span>
              </div>
            )}
          </div>
        )}

        <div className="mt-5 space-y-5">
          {grouped.map(({ category, items }) => (
            <section key={category.id} className="page-break-avoid">
              <h2 className="text-xs font-bold tracking-wide text-slate-800 border-b border-slate-300 pb-1.5 mb-2">
                {sheetLang === 'hi'
                  ? category.nameHi
                  : sheetLang === 'en'
                  ? category.nameEn
                  : `${category.nameEn} · ${category.nameHi}`}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-300 text-slate-600">
                      <th className="py-1.5 pr-3 font-semibold">{t.handover.colAccount}</th>
                      <th className="py-1.5 pr-3 font-semibold">{t.handover.colRef}</th>
                      <th className="py-1.5 pr-3 font-semibold">{t.handover.colNominee}</th>
                      <th className="py-1.5 pr-3 font-semibold">{t.handover.colNotes}</th>
                      {showValues && (
                        <th className="py-1.5 text-right font-semibold whitespace-nowrap">
                          {t.handover.colValue}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 align-top">
                    {items.map((asset) => {
                      const metalGrams = (asset.metalLogs || []).reduce(
                        (s, l) => s + l.grams,
                        0
                      );
                      const extras: string[] = [];
                      if (asset.maturityDate) extras.push(`Maturity: ${asset.maturityDate}`);
                      if (asset.sipAmount) extras.push(`SIP: ₹${asset.sipAmount.toLocaleString('en-IN')}/mo`);
                      if (asset.categoryId === 'demat' && asset.bsdaStatus !== 'not_applicable') {
                        extras.push(getBsdaLabel(asset.bsdaStatus, 'en'));
                      }
                      if (metalGrams > 0) extras.push(`Total: ${metalGrams.toFixed(2)}g`);

                      return (
                        <tr key={asset.id}>
                          <td className="py-2 pr-3 min-w-[140px]">
                            <p className="font-semibold text-slate-900">
                              {asset.institution}
                            </p>
                            <p className="text-[11px] text-slate-600">
                              {sheetLang === 'hi' ? asset.titleHi : asset.titleEn}
                            </p>
                          </td>
                          <td className="py-2 pr-3 font-mono text-[11px] text-slate-800 whitespace-nowrap">
                            <p>{maskRefDisplay(asset.maskedRef)}</p>
                            {asset.secondaryRef && (
                              <p className="font-sans text-slate-600 whitespace-normal max-w-[160px]">
                                {asset.secondaryRef}
                              </p>
                            )}
                          </td>
                          <td className="py-2 pr-3 text-[11px] min-w-[110px]">
                            <p className="font-medium text-slate-900">
                              {getNomineeLabel(asset.nomineeStatus, sheetLang === 'hi' ? 'hi' : 'en')}
                            </p>
                            {asset.nomineeName && (
                              <p className="text-slate-600">{asset.nomineeName}</p>
                            )}
                          </td>
                          <td className="py-2 pr-3 text-[11px] text-slate-700 leading-snug">
                            {asset.statementLocation && (
                              <p>
                                <span className="font-semibold text-slate-900">
                                  {lang === 'hi' ? 'स्टेटमेंट:' : 'Statements:'}
                                </span>{' '}
                                {asset.statementLocation}
                              </p>
                            )}
                            {asset.handoverNotes && (
                              <p className="mt-0.5">{asset.handoverNotes}</p>
                            )}
                            {extras.length > 0 && (
                              <p className="mt-0.5 font-mono text-[10px] text-slate-600">
                                {extras.join(' · ')}
                              </p>
                            )}
                          </td>
                          {showValues && (
                            <td className="py-2 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                              {formatInr(asset.currentValueInr, false)}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>

        {/* Strict privacy declaration footer */}
        <footer className="mt-6 border-t-2 border-slate-900 pt-3 flex items-start gap-2.5 text-[11px] leading-relaxed text-slate-700 page-break-avoid">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-slate-900" />
          <div>
            <strong className="text-slate-900">{t.handover.privacyFooterTitle}:</strong>{' '}
            {t.handover.privacyFooterBody}
          </div>
        </footer>
      </article>
    </div>
  );
}
