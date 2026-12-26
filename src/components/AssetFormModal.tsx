import { useMemo, useState } from 'react';
import { Plus, ShieldAlert, Trash2, X } from 'lucide-react';
import type {
  AssetSubtype,
  BSDAStatus,
  Language,
  MetalPurchaseLog,
  NomineeStatus,
  VaultAsset,
  VaultCategory,
} from '../types/vault';
import { copy, getBsdaLabel, getNomineeLabel, getSubtypeLabel } from '../lib/i18n';
import { autoMaskSensitiveText, scanTextForSensitiveData } from '../lib/privacyGuard';

interface AssetFormModalProps {
  lang: Language;
  categories: VaultCategory[];
  initialAsset?: VaultAsset | null;
  defaultCategoryId?: string;
  onSave: (asset: VaultAsset) => void;
  onClose: () => void;
}

const SUBTYPES: AssetSubtype[] = [
  'savings',
  'fd',
  'rd',
  'mf_growth',
  'mf_midcap',
  'mf_smallcap',
  'mf_index',
  'demat_equity',
  'digital_gold',
  'digital_silver',
  'other',
];

const NOMINEE_STATUSES: NomineeStatus[] = [
  'registered',
  'pending',
  'verify',
  'not_applicable',
];

const BSDA_STATUSES: BSDAStatus[] = [
  'eligible',
  'non_bsda',
  'unknown',
  'not_applicable',
];

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function AssetFormModal({
  lang,
  categories,
  initialAsset,
  defaultCategoryId,
  onSave,
  onClose,
}: AssetFormModalProps) {
  const t = copy[lang];
  const today = new Date().toISOString().slice(0, 10);

  const [categoryId, setCategoryId] = useState(
    initialAsset?.categoryId || defaultCategoryId || categories[0]?.id || 'bank'
  );
  const [subtype, setSubtype] = useState<AssetSubtype>(
    initialAsset?.subtype ||
      (categoryId === 'mutual_fund'
        ? 'mf_growth'
        : categoryId === 'demat'
        ? 'demat_equity'
        : categoryId === 'metals'
        ? 'digital_gold'
        : 'savings')
  );
  const [institution, setInstitution] = useState(initialAsset?.institution || '');
  const [titleEn, setTitleEn] = useState(initialAsset?.titleEn || '');
  const [titleHi, setTitleHi] = useState(initialAsset?.titleHi || '');
  const [currentValueInr, setCurrentValueInr] = useState(
    initialAsset ? String(initialAsset.currentValueInr) : '0'
  );
  const [maskedRef, setMaskedRef] = useState(initialAsset?.maskedRef || '');
  const [secondaryRef, setSecondaryRef] = useState(initialAsset?.secondaryRef || '');
  const [nomineeStatus, setNomineeStatus] = useState<NomineeStatus>(
    initialAsset?.nomineeStatus || 'verify'
  );
  const [nomineeName, setNomineeName] = useState(initialAsset?.nomineeName || '');
  const [maturityDate, setMaturityDate] = useState(initialAsset?.maturityDate || '');
  const [interestRate, setInterestRate] = useState(
    initialAsset?.interestRate !== undefined ? String(initialAsset.interestRate) : ''
  );
  const [sipAmount, setSipAmount] = useState(
    initialAsset?.sipAmount !== undefined ? String(initialAsset.sipAmount) : ''
  );
  const [sipDate, setSipDate] = useState(
    initialAsset?.sipDate !== undefined ? String(initialAsset.sipDate) : ''
  );
  const [bsdaStatus, setBsdaStatus] = useState<BSDAStatus>(
    initialAsset?.bsdaStatus || (categoryId === 'demat' ? 'unknown' : 'not_applicable')
  );
  const [lastVerifiedDate, setLastVerifiedDate] = useState(
    initialAsset?.lastVerifiedDate || today
  );
  const [statementLocation, setStatementLocation] = useState(
    initialAsset?.statementLocation || ''
  );
  const [handoverNotes, setHandoverNotes] = useState(initialAsset?.handoverNotes || '');
  const [redemptionInstructions, setRedemptionInstructions] = useState(
    initialAsset?.redemptionInstructions || ''
  );
  const [metalLogs, setMetalLogs] = useState<MetalPurchaseLog[]>(
    initialAsset?.metalLogs || []
  );
  const [saveError, setSaveError] = useState('');

  // Quick metal log adder state
  const [logDate, setLogDate] = useState(today);
  const [logMetal, setLogMetal] = useState<'gold' | 'silver'>(
    subtype === 'digital_silver' ? 'silver' : 'gold'
  );
  const [logGrams, setLogGrams] = useState('');
  const [logAmount, setLogAmount] = useState('');
  const [logNote, setLogNote] = useState('');

  const privacyIssues = useMemo(() => {
    return [
      ...scanTextForSensitiveData('maskedRef', maskedRef),
      ...scanTextForSensitiveData('secondaryRef', secondaryRef),
      ...scanTextForSensitiveData('nomineeName', nomineeName),
      ...scanTextForSensitiveData('statementLocation', statementLocation),
      ...scanTextForSensitiveData('handoverNotes', handoverNotes),
      ...scanTextForSensitiveData('redemptionInstructions', redemptionInstructions),
    ];
  }, [
    maskedRef,
    secondaryRef,
    nomineeName,
    statementLocation,
    handoverNotes,
    redemptionInstructions,
  ]);

  const hasBlockIssue = privacyIssues.some((i) => i.severity === 'block');

  const handleAutoMaskAll = () => {
    setMaskedRef(autoMaskSensitiveText(maskedRef));
    setSecondaryRef(autoMaskSensitiveText(secondaryRef));
    setNomineeName(autoMaskSensitiveText(nomineeName));
    setStatementLocation(autoMaskSensitiveText(statementLocation));
    setHandoverNotes(autoMaskSensitiveText(handoverNotes));
    setRedemptionInstructions(autoMaskSensitiveText(redemptionInstructions));
    setSaveError('');
  };

  const handleAddMetalLog = () => {
    const g = parseFloat(logGrams);
    const amt = parseFloat(logAmount);
    if (!Number.isFinite(g) || g <= 0) return;
    const entry: MetalPurchaseLog = {
      id: createId('ml'),
      date: logDate || today,
      metal: logMetal,
      grams: g,
      amountInr: Number.isFinite(amt) && amt >= 0 ? amt : 0,
      platformNote: logNote.trim(),
    };
    setMetalLogs((prev) => [entry, ...prev]);
    setLogGrams('');
    setLogAmount('');
    setLogNote('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (hasBlockIssue) {
      setSaveError(t.form.privacyBlocked);
      return;
    }
    const cleanInst = institution.trim();
    const cleanEn = titleEn.trim() || titleHi.trim();
    if (!cleanInst || !cleanEn) {
      setSaveError(
        lang === 'hi'
          ? 'कृपया संस्था और खाते का नाम दर्ज करें।'
          : 'Please enter both institution and account label.'
      );
      return;
    }

    const asset: VaultAsset = {
      id: initialAsset?.id || createId('asset'),
      categoryId,
      subtype,
      institution: cleanInst,
      titleEn: cleanEn,
      titleHi: titleHi.trim() || cleanEn,
      currentValueInr: Math.max(0, Number(currentValueInr) || 0),
      maskedRef: maskedRef.trim() || 'XXXX-',
      secondaryRef: secondaryRef.trim(),
      nomineeStatus,
      nomineeName: nomineeName.trim(),
      maturityDate: maturityDate || undefined,
      interestRate: interestRate ? Number(interestRate) : undefined,
      sipAmount: sipAmount ? Number(sipAmount) : undefined,
      sipDate: sipDate ? Number(sipDate) : undefined,
      bsdaStatus: categoryId === 'demat' ? bsdaStatus : 'not_applicable',
      metalLogs: categoryId === 'metals' ? metalLogs : initialAsset?.metalLogs,
      statementLocation: statementLocation.trim(),
      handoverNotes: handoverNotes.trim(),
      redemptionInstructions: redemptionInstructions.trim() || undefined,
      lastVerifiedDate: lastVerifiedDate || today,
      archived: initialAsset?.archived || false,
      isSample: false,
      updatedAt: new Date().toISOString(),
    };
    onSave(asset);
  };

  const isMetal = categoryId === 'metals' || subtype === 'digital_gold' || subtype === 'digital_silver';
  const isMf = categoryId === 'mutual_fund' || subtype.startsWith('mf_');
  const isDemat = categoryId === 'demat' || subtype === 'demat_equity';

  const inputClass =
    'mt-1.5 w-full min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted/60 focus:border-accent';
  const labelClass = 'block text-xs font-medium text-ink-muted';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4 backdrop-blur-sm no-print">
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-line bg-surface overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4 shrink-0">
          <h2 className="text-lg font-semibold text-ink">
            {initialAsset ? t.form.editTitle : t.form.newTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.actions.close}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-elevated hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Privacy rule banner */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>{t.form.privacyRuleBanner}</span>
          </div>

          {/* Live sensitive-data warnings */}
          {privacyIssues.length > 0 && (
            <div
              role="alert"
              className={`rounded-2xl border p-4 text-xs space-y-2 ${
                hasBlockIssue
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200'
              }`}
            >
              {privacyIssues.map((issue, i) => (
                <p key={i} className="leading-relaxed">
                  <strong>{issue.severity === 'block' ? 'BLOCKED: ' : 'WARNING: '}</strong>
                  {lang === 'hi' ? issue.messageHi : issue.messageEn}
                </p>
              ))}
              {privacyIssues.some((i) => i.code !== 'credential') && (
                <button
                  type="button"
                  onClick={handleAutoMaskAll}
                  className="mt-1 inline-flex items-center rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-canvas hover:opacity-90"
                >
                  {t.actions.autoMask}
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>{t.form.category}</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={inputClass}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'hi' ? `${c.nameHi} (${c.nameEn})` : c.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>{t.form.subtype}</label>
              <select
                value={subtype}
                onChange={(e) => setSubtype(e.target.value as AssetSubtype)}
                className={inputClass}
              >
                {SUBTYPES.map((st) => (
                  <option key={st} value={st}>
                    {getSubtypeLabel(st, lang)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>{t.form.institution} *</label>
              <input
                type="text"
                list="custom-platform-suggestions"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'कोई भी बैंक, ब्रोकर या ऐप नाम लिखें'
                    : 'Type any bank, broker, or app name'
                }
                className={inputClass}
                required
              />
              <datalist id="custom-platform-suggestions">
                <option value="HDFC Bank" />
                <option value="SBI" />
                <option value="PNB" />
                <option value="ICICI Bank" />
                <option value="Axis Bank" />
                <option value="slice" />
                <option value="Kotak Mahindra Bank" />
                <option value="Bank of Baroda" />
                <option value="Post Office" />
                <option value="5paisa (BSDA)" />
                <option value="Zerodha" />
                <option value="Groww" />
                <option value="Nippon / PhonePe Wealth" />
                <option value="PhonePe Gold/Silver" />
              </datalist>
            </div>
            <div>
              <label className={labelClass}>{t.form.currentValue}</label>
              <input
                type="number"
                min="0"
                step="1"
                value={currentValueInr}
                onChange={(e) => setCurrentValueInr(e.target.value)}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>{t.form.titleEn} *</label>
              <input
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="e.g. Savings Account / FD / SIP"
                className={inputClass}
                required
              />
            </div>
            <div>
              <label className={labelClass}>{t.form.titleHi}</label>
              <input
                type="text"
                value={titleHi}
                onChange={(e) => setTitleHi(e.target.value)}
                placeholder="जैसे बचत खाता / FD / SIP"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>{t.form.maskedRef}</label>
              <input
                type="text"
                value={maskedRef}
                onChange={(e) => setMaskedRef(e.target.value)}
                placeholder="XXXX-4821"
                className={`${inputClass} font-mono`}
              />
              <p className="mt-1 text-[11px] text-ink-muted">{t.form.maskedRefHint}</p>
            </div>
            <div>
              <label className={labelClass}>{t.form.secondaryRef}</label>
              <input
                type="text"
                value={secondaryRef}
                onChange={(e) => setSecondaryRef(e.target.value)}
                placeholder="IFSC / Branch / Folio / DP label"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>{t.form.nomineeStatus}</label>
              <select
                value={nomineeStatus}
                onChange={(e) => setNomineeStatus(e.target.value as NomineeStatus)}
                className={inputClass}
              >
                {NOMINEE_STATUSES.map((ns) => (
                  <option key={ns} value={ns}>
                    {getNomineeLabel(ns, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>{t.form.nomineeName}</label>
              <input
                type="text"
                value={nomineeName}
                onChange={(e) => setNomineeName(e.target.value)}
                placeholder="Spouse / Parent (Relation only — no Aadhaar/PAN)"
                className={inputClass}
              />
            </div>
          </div>

          {/* Conditional category fields */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>{t.form.lastVerified}</label>
              <input
                type="date"
                value={lastVerifiedDate}
                onChange={(e) => setLastVerifiedDate(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass}>{t.form.maturityDate}</label>
              <input
                type="date"
                value={maturityDate}
                onChange={(e) => setMaturityDate(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass}>{t.form.interestRate}</label>
              <input
                type="number"
                step="0.05"
                min="0"
                value={interestRate}
                onChange={(e) => setInterestRate(e.target.value)}
                placeholder="7.10"
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          {isMf && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>{t.form.sipAmount}</label>
                <input
                  type="number"
                  min="0"
                  value={sipAmount}
                  onChange={(e) => setSipAmount(e.target.value)}
                  placeholder="5000"
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClass}>{t.form.sipDate}</label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={sipDate}
                  onChange={(e) => setSipDate(e.target.value)}
                  placeholder="10"
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            </div>
          )}

          {isDemat && (
            <div>
              <label className={labelClass}>{t.form.bsdaStatus}</label>
              <select
                value={bsdaStatus}
                onChange={(e) => setBsdaStatus(e.target.value as BSDAStatus)}
                className={inputClass}
              >
                {BSDA_STATUSES.map((b) => (
                  <option key={b} value={b}>
                    {getBsdaLabel(b, lang)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className={labelClass}>{t.form.statementLocation}</label>
            <input
              type="text"
              value={statementLocation}
              onChange={(e) => setStatementLocation(e.target.value)}
              placeholder="Blue folder shelf 1 · Monthly PDF in email"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>{t.form.handoverNotes}</label>
            <textarea
              rows={3}
              value={handoverNotes}
              onChange={(e) => setHandoverNotes(e.target.value)}
              placeholder="Clear claim / contact steps for family members (NO passwords, PINs, or OTPs)"
              className={inputClass}
            />
          </div>

          {isMetal && (
            <>
              <div>
                <label className={labelClass}>{t.form.redemptionInstructions}</label>
                <textarea
                  rows={2}
                  value={redemptionInstructions}
                  onChange={(e) => setRedemptionInstructions(e.target.value)}
                  placeholder="Steps to sell or redeem inside PhonePe app to linked bank account"
                  className={inputClass}
                />
              </div>

              <div className="border-t border-line pt-4">
                <h3 className="text-sm font-semibold text-ink">{t.form.metalLogs}</h3>
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <input
                    type="date"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    className="min-h-[40px] rounded-xl border border-line bg-canvas px-2.5 text-xs text-ink font-mono"
                  />
                  <select
                    value={logMetal}
                    onChange={(e) => setLogMetal(e.target.value as 'gold' | 'silver')}
                    className="min-h-[40px] rounded-xl border border-line bg-canvas px-2.5 text-xs text-ink"
                  >
                    <option value="gold">{lang === 'hi' ? 'सोना' : 'Gold'}</option>
                    <option value="silver">{lang === 'hi' ? 'चांदी' : 'Silver'}</option>
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Grams"
                    value={logGrams}
                    onChange={(e) => setLogGrams(e.target.value)}
                    className="min-h-[40px] rounded-xl border border-line bg-canvas px-2.5 text-xs text-ink font-mono"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="₹ Paid"
                    value={logAmount}
                    onChange={(e) => setLogAmount(e.target.value)}
                    className="min-h-[40px] rounded-xl border border-line bg-canvas px-2.5 text-xs text-ink font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleAddMetalLog}
                    className="col-span-2 sm:col-span-1 inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-surface-elevated border border-line text-xs font-semibold text-ink hover:bg-accent-soft hover:text-accent"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{lang === 'hi' ? 'जोड़ें' : 'Add'}</span>
                  </button>
                </div>
                <input
                  type="text"
                  placeholder={
                    lang === 'hi' ? 'वैकल्पिक नोट (जैसे दीपावली खरीद)' : 'Optional note (e.g. Diwali buy)'
                  }
                  value={logNote}
                  onChange={(e) => setLogNote(e.target.value)}
                  className="mt-2 w-full min-h-[38px] rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                />

                {metalLogs.length > 0 && (
                  <div className="mt-3 divide-y divide-line border-t border-line">
                    {metalLogs.map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between gap-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-ink">
                            {log.metal === 'gold'
                              ? lang === 'hi'
                                ? 'सोना'
                                : 'Gold'
                              : lang === 'hi'
                              ? 'चांदी'
                              : 'Silver'}{' '}
                            · <span className="font-mono tabular-nums">{log.grams}g</span>
                          </span>
                          <span className="mx-2 text-ink-muted">·</span>
                          <span className="font-mono tabular-nums text-ink-muted">
                            {log.date} · ₹{log.amountInr.toLocaleString('en-IN')}
                          </span>
                          {log.platformNote && (
                            <p className="text-[11px] text-ink-muted truncate">
                              {log.platformNote}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setMetalLogs((prev) => prev.filter((item) => item.id !== log.id))
                          }
                          aria-label="Remove log"
                          className="p-2 text-ink-muted hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {saveError && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {saveError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-line pt-4 pb-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-line px-5 text-sm font-medium text-ink hover:bg-surface-elevated"
            >
              {t.actions.cancel}
            </button>
            <button
              type="submit"
              disabled={hasBlockIssue}
              className="min-h-[44px] rounded-xl bg-accent px-5 text-sm font-semibold text-white dark:text-slate-950 hover:opacity-90 disabled:opacity-40"
            >
              {t.actions.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
