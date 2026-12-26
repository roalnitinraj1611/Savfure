import { useCallback, useEffect, useState } from 'react';
import {
  Delete,
  Fingerprint,
  Lock,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import type { Language, VaultMetaRecord } from '../types/vault';
import { copy } from '../lib/i18n';

interface LockScreenProps {
  mode: 'setup' | 'unlock';
  lang: Language;
  theme: 'dark' | 'light';
  meta: VaultMetaRecord | null;
  biometricAvailable: boolean;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onCreateVault: (pin: string, seedMode: 'clean' | 'starter') => Promise<void>;
  onUnlockWithPin: (pin: string) => Promise<boolean>;
  onUnlockWithBiometric: () => Promise<boolean>;
  onResetVault: () => Promise<void>;
}

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'];

export function LockScreen({
  mode,
  lang,
  theme,
  meta,
  biometricAvailable,
  onToggleLang,
  onToggleTheme,
  onCreateVault,
  onUnlockWithPin,
  onUnlockWithBiometric,
  onResetVault,
}: LockScreenProps) {
  const t = copy[lang];
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [step, setStep] = useState<'enter' | 'confirm'>('enter');
  const [seedMode, setSeedMode] = useState<'clean' | 'starter'>('clean');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const maxLength = mode === 'unlock' && meta?.pinLength ? meta.pinLength : 6;
  const currentInput = step === 'confirm' ? confirmPin : pin;

  const formatCryptoError = useCallback(
    (err: unknown): string => {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'CRYPTO_UNAVAILABLE') {
        return lang === 'hi'
          ? 'इस ब्राउज़र/WebView में एन्क्रिप्शन उपलब्ध नहीं है। कृपया HTTPS लिंक या Chrome का उपयोग करें।'
          : 'Encryption requires a secure context (HTTPS or localhost). Open in Chrome or over HTTPS.';
      }
      return lang === 'hi'
        ? 'लोकल स्टोरेज में समस्या आई। कृपया पुनः प्रयास करें।'
        : 'Could not access local encrypted storage. Please try again.';
    },
    [lang]
  );

  const handleSubmit = useCallback(
    async (explicitPin?: string, silentOnLegacyShort = false) => {
      setError('');
      if (mode === 'setup') {
        if (step === 'enter') {
          if ((explicitPin ?? pin).length < 4) {
            setError(t.lock.lengthErr);
            return;
          }
          setStep('confirm');
          return;
        }
        const confirmVal = explicitPin ?? confirmPin;
        if (confirmVal !== pin) {
          setError(t.lock.mismatchErr);
          setConfirmPin('');
          return;
        }
        setBusy(true);
        try {
          await onCreateVault(pin, seedMode);
        } catch (err) {
          setError(formatCryptoError(err));
        } finally {
          setBusy(false);
        }
      } else {
        const attempt = explicitPin ?? pin;
        if (attempt.length < 4) {
          setError(t.lock.lengthErr);
          return;
        }
        setBusy(true);
        try {
          const ok = await onUnlockWithPin(attempt);
          if (!ok && !silentOnLegacyShort) {
            setError(t.lock.wrongPinErr);
            setPin('');
          }
        } catch (err) {
          setError(formatCryptoError(err));
          setPin('');
        } finally {
          setBusy(false);
        }
      }
    },
    [
      mode,
      step,
      pin,
      confirmPin,
      seedMode,
      t.lock.lengthErr,
      t.lock.mismatchErr,
      t.lock.wrongPinErr,
      onCreateVault,
      onUnlockWithPin,
      formatCryptoError,
    ]
  );

  const handleDigit = useCallback(
    (digit: string) => {
      if (busy) return;
      setError('');
      if (digit === 'back') {
        if (step === 'confirm') {
          setConfirmPin((prev) => prev.slice(0, -1));
        } else {
          setPin((prev) => prev.slice(0, -1));
        }
        return;
      }

      if (step === 'confirm') {
        if (confirmPin.length >= maxLength) return;
        const next = (confirmPin + digit).slice(0, maxLength);
        setConfirmPin(next);
        // Auto-submit setup confirm when exact length matches chosen PIN
        if (mode === 'setup' && next.length === pin.length) {
          void handleSubmit(next);
        }
      } else {
        if (pin.length >= maxLength) return;
        const next = (pin + digit).slice(0, maxLength);
        setPin(next);
        // Auto-unlock as soon as the final PIN digit is entered
        if (mode === 'unlock') {
          if (meta?.pinLength && next.length === meta.pinLength) {
            void handleSubmit(next, false);
          } else if (!meta?.pinLength && next.length === 4) {
            void handleSubmit(next, true);
          } else if (!meta?.pinLength && next.length === 6) {
            void handleSubmit(next, false);
          }
        }
      }
    },
    [busy, step, confirmPin, pin, maxLength, mode, meta?.pinLength, handleSubmit]
  );

  // Support physical / Android soft keyboard typing (0-9, Backspace, Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showResetConfirm) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleDigit('back');
      } else if (e.key === 'Enter' && currentInput.length >= 4 && !busy) {
        e.preventDefault();
        void handleSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showResetConfirm, handleDigit, handleSubmit, currentInput.length, busy]);

  const handleBiometric = async () => {
    setError('');
    setBusy(true);
    try {
      const ok = await onUnlockWithBiometric();
      if (!ok) {
        setError(t.lock.biometricUnavailable);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-canvas text-ink flex flex-col">
      {/* Compact top controls */}
      <header className="flex items-center justify-between px-5 py-4 lg:px-10">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <span className="text-base font-bold tracking-tight whitespace-nowrap shrink-0">
            {t.brand}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-[40px] rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-elevated transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'en' ? 'हिन्दी' : 'English'}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink-muted hover:bg-surface-elevated hover:text-ink transition-colors"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main split layout on desktop, single thumb-friendly flow on mobile */}
      <main className="flex-1 flex items-center justify-center px-5 py-6 lg:px-10">
        <div className="w-full max-w-5xl grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* Left narrative / privacy contract */}
          <div className="lg:col-span-6 flex flex-col justify-between rounded-3xl border border-line bg-surface p-7 lg:p-10">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-medium text-accent">
                <Lock className="h-3.5 w-3.5" />
                <span>
                  {lang === 'hi'
                    ? 'ऑफलाइन · AES-256-GCM · कोई क्लाउड लॉगिन नहीं'
                    : 'Offline-first · AES-256-GCM · No cloud login'}
                </span>
              </div>

              <h1 className="mt-4 text-3xl lg:text-4xl font-bold tracking-tight leading-tight text-balance">
                {mode === 'setup' ? t.lock.setupTitle : t.lock.unlockTitle}
              </h1>
              <p className="mt-3 text-sm lg:text-base leading-relaxed text-ink-muted max-w-md">
                {mode === 'setup' ? t.lock.setupSubtitle : t.lock.unlockSubtitle}
              </p>

              {mode === 'setup' && (
                <div className="mt-7 space-y-3">
                  <p className="text-xs font-semibold text-ink-muted">
                    {t.lock.seedModeLabel}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSeedMode('clean')}
                    className={`w-full text-left rounded-2xl border p-4 transition-colors ${
                      seedMode === 'clean'
                        ? 'border-accent bg-accent-soft text-ink'
                        : 'border-line bg-canvas/40 text-ink-muted hover:text-ink'
                    }`}
                  >
                    <p className="text-sm font-semibold text-ink">
                      {lang === 'hi'
                        ? 'साफ़ खाली वॉल्ट (शून्य डमी डेटा)'
                        : 'Clean empty vault (no dummy data)'}
                    </p>
                    <p className="mt-1 text-xs text-ink-muted leading-relaxed">
                      {lang === 'hi'
                        ? 'अपनी पसंद का कोई भी कस्टम बैंक, ब्रोकर या ऐप नाम खुद जोड़ें।'
                        : 'Start fresh and add any custom bank, broker, or app name yourself.'}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSeedMode('starter')}
                    className={`w-full text-left rounded-2xl border p-4 transition-colors ${
                      seedMode === 'starter'
                        ? 'border-accent bg-accent-soft text-ink'
                        : 'border-line bg-canvas/40 text-ink-muted hover:text-ink'
                    }`}
                  >
                    <p className="text-sm font-semibold text-ink">
                      {lang === 'hi'
                        ? 'संपादन योग्य 6-खाता टेम्पलेट (₹0)'
                        : 'Editable 6-account starter (₹0)'}
                    </p>
                    <p className="mt-1 text-xs text-ink-muted leading-relaxed">
                      {lang === 'hi'
                        ? 'सभी नाम और राशि ₹0 से शुरू — किसी भी बैंक का नाम बदलें या हटाएँ।'
                        : 'All entries begin at ₹0 — rename, edit, or delete any bank freely.'}
                    </p>
                  </button>
                </div>
              )}

              {mode === 'unlock' && (
                <div className="mt-8 space-y-3 text-sm text-ink-muted">
                  <div className="flex items-start gap-3 border-t border-line pt-4">
                    <span className="font-mono text-xs text-accent tabular-nums">01</span>
                    <p>
                      {lang === 'hi'
                        ? 'पूरी तरह कस्टम बैंक, म्यूचुअल फ़ंड, डीमैट, गोल्ड/सिल्वर और कस्टम श्रेणियाँ।'
                        : 'Fully custom banks, mutual funds, demat, gold/silver, and custom categories.'}
                    </p>
                  </div>
                  <div className="flex items-start gap-3 border-t border-line pt-4">
                    <span className="font-mono text-xs text-accent tabular-nums">02</span>
                    <p>
                      {lang === 'hi'
                        ? 'एक-पेज प्रिंटेबल परिवार हैंडओवर शीट — बिना पासवर्ड या पूरे आईडी नंबर के।'
                        : 'Printable 1-page family handover sheet — strictly without credentials or full IDs.'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-7 flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <span>{t.lock.strictWarning}</span>
            </div>
          </div>

          {/* Right PIN Pad */}
          <div className="lg:col-span-6 flex flex-col justify-center rounded-3xl border border-line bg-surface p-7 lg:p-10">
            <div className="text-center">
              <p className="text-sm font-semibold text-ink">
                {mode === 'setup'
                  ? step === 'enter'
                    ? t.lock.pinLabel
                    : t.lock.confirmPinLabel
                  : t.lock.enterPinLabel}
              </p>

              {/* Masked PIN dots */}
              <div
                className="mt-5 flex items-center justify-center gap-3 min-h-[36px]"
                aria-label={`${currentInput.length} digits entered`}
              >
                {Array.from({
                  length:
                    mode === 'unlock' && meta?.pinLength
                      ? meta.pinLength
                      : mode === 'setup' && step === 'confirm'
                      ? pin.length
                      : 6,
                }).map((_, idx) => {
                  const filled = idx < currentInput.length;
                  const optional =
                    idx >= 4 &&
                    !filled &&
                    !(mode === 'unlock' && meta?.pinLength) &&
                    !(mode === 'setup' && step === 'confirm');
                  return (
                    <span
                      key={idx}
                      className={`h-3.5 w-3.5 rounded-full transition-transform ${
                        filled
                          ? 'bg-accent scale-110'
                          : optional
                          ? 'border border-dashed border-line bg-transparent'
                          : 'border border-line bg-surface-elevated'
                      }`}
                    />
                  );
                })}
              </div>

              {error ? (
                <p role="alert" className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400 min-h-[18px]">
                  {error}
                </p>
              ) : (
                <p className="mt-3 text-xs text-ink-muted min-h-[18px]">
                  {mode === 'setup' && step === 'confirm'
                    ? lang === 'hi'
                      ? 'पिछला पिन फिर से दर्ज करें'
                      : 'Re-enter the same PIN to confirm'
                    : lang === 'hi'
                    ? '4 से 6 अंकों का पिन'
                    : '4 to 6 numeric digits'}
                </p>
              )}
            </div>

            {/* Numeric keypad */}
            <div className="mx-auto mt-6 grid w-full max-w-[290px] grid-cols-3 gap-3">
              {KEYPAD.map((k, idx) => {
                if (k === '') {
                  if (mode === 'unlock' && meta?.biometricEnabled && biometricAvailable) {
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={handleBiometric}
                        disabled={busy}
                        aria-label={t.actions.biometricUnlock}
                        className="flex h-14 items-center justify-center rounded-2xl border border-line bg-surface-elevated text-accent hover:bg-accent-soft transition-colors"
                      >
                        <Fingerprint className="h-6 w-6" />
                      </button>
                    );
                  }
                  return <div key={idx} className="h-14" />;
                }
                if (k === 'back') {
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleDigit('back')}
                      disabled={busy || currentInput.length === 0}
                      aria-label="Backspace"
                      className="flex h-14 items-center justify-center rounded-2xl border border-line bg-surface-elevated text-ink-muted hover:text-ink disabled:opacity-40 transition-colors"
                    >
                      <Delete className="h-5 w-5" />
                    </button>
                  );
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleDigit(k)}
                    disabled={busy}
                    className="flex h-14 items-center justify-center rounded-2xl border border-line bg-canvas/50 text-xl font-semibold tabular-nums text-ink hover:bg-surface-elevated active:scale-95 transition-transform"
                  >
                    {k}
                  </button>
                );
              })}
            </div>

            {/* Action buttons */}
            <div className="mx-auto mt-6 flex w-full max-w-[290px] flex-col gap-2.5">
              <button
                type="button"
                onClick={() => handleSubmit()}
                disabled={busy || currentInput.length < 4}
                className="min-h-[48px] w-full rounded-xl bg-accent px-5 text-sm font-semibold text-white dark:text-slate-950 transition-opacity hover:opacity-90 disabled:opacity-40 whitespace-nowrap"
              >
                {busy
                  ? lang === 'hi'
                    ? 'प्रक्रिया जारी...'
                    : 'Encrypting...'
                  : mode === 'setup'
                  ? step === 'enter'
                    ? lang === 'hi'
                      ? 'आगे बढ़ें'
                      : 'Continue'
                    : t.actions.createVault
                  : t.actions.unlock}
              </button>

              {mode === 'setup' && step === 'confirm' && (
                <button
                  type="button"
                  onClick={() => {
                    setStep('enter');
                    setConfirmPin('');
                    setError('');
                  }}
                  className="min-h-[40px] w-full rounded-xl text-xs font-medium text-ink-muted hover:text-ink"
                >
                  {lang === 'hi' ? 'पिन बदलें' : 'Change PIN'}
                </button>
              )}

              {mode === 'unlock' && meta?.biometricEnabled && biometricAvailable && (
                <button
                  type="button"
                  onClick={handleBiometric}
                  disabled={busy}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface-elevated px-4 text-xs font-semibold text-accent hover:bg-accent-soft transition-colors"
                >
                  <Fingerprint className="h-4 w-4" />
                  <span>{t.actions.biometricUnlock}</span>
                </button>
              )}

              {mode === 'unlock' && (
                <button
                  type="button"
                  onClick={() => setShowResetConfirm(true)}
                  className="mt-2 inline-flex min-h-[36px] items-center justify-center text-xs font-medium text-ink-muted hover:text-rose-500 transition-colors"
                >
                  {t.lock.resetPrompt}
                </button>
              )}
            </div>
          </div>
        </div>
      </main>

      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6">
            <div className="flex items-center gap-3 text-rose-500">
              <Trash2 className="h-5 w-5" />
              <h2 className="text-base font-semibold text-ink">
                {t.backup.wipeVault}
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              {t.lock.resetConfirm}
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="min-h-[42px] rounded-xl border border-line px-4 text-sm font-medium text-ink hover:bg-surface-elevated"
              >
                {t.actions.cancel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowResetConfirm(false);
                  await onResetVault();
                }}
                className="min-h-[42px] rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white hover:bg-rose-700"
              >
                {t.backup.wipeVault}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
