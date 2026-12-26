import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Fingerprint,
  KeyRound,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  EncryptedBackupFile,
  Language,
  VaultMetaRecord,
  VaultPayload,
} from '../types/vault';
import { copy, getBsdaLabel, getNomineeLabel } from '../lib/i18n';
import {
  decryptBackupFile,
  exportEncryptedBackup,
  registerLocalBiometric,
} from '../lib/cryptoVault';
import { maskRefDisplay } from '../lib/privacyGuard';
import { PWAInstallButton } from './PWAInstallButton';

interface BackupSecurityViewProps {
  lang: Language;
  meta: VaultMetaRecord;
  payload: VaultPayload;
  biometricAvailable: boolean;
  onRestorePayload: (incoming: VaultPayload, mode: 'replace' | 'merge') => Promise<void>;
  onChangePin: (newPin: string) => Promise<void>;
  onUpdateMeta: (nextMeta: VaultMetaRecord) => Promise<void>;
  onLockVault: () => void;
  onWipeVault: () => Promise<void>;
}

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function BackupSecurityView({
  lang,
  meta,
  payload,
  biometricAvailable,
  onRestorePayload,
  onChangePin,
  onUpdateMeta,
  onLockVault,
  onWipeVault,
}: BackupSecurityViewProps) {
  const t = copy[lang];
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Encrypted export
  const [exportPass, setExportPass] = useState('');
  const [exportMsg, setExportMsg] = useState('');
  const [exportErr, setExportErr] = useState('');

  // Import restore
  const [importFileObj, setImportFileObj] = useState<EncryptedBackupFile | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importPass, setImportPass] = useState('');
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const [previewPayload, setPreviewPayload] = useState<VaultPayload | null>(null);
  const [importErr, setImportErr] = useState('');
  const [importMsg, setImportMsg] = useState('');

  // PIN change
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [pinErr, setPinErr] = useState('');

  // Biometric & wipe
  const [bioMsg, setBioMsg] = useState('');
  const [showWipeConfirm, setShowWipeConfirm] = useState(false);

  const handleExportEncrypted = async () => {
    setExportErr('');
    setExportMsg('');
    if (exportPass.trim().length < 6) {
      setExportErr(
        lang === 'hi'
          ? 'कम से कम 6 अक्षरों का पासफ़्रेज़ दर्ज करें।'
          : 'Enter a passphrase with at least 6 characters.'
      );
      return;
    }
    const backup = await exportEncryptedBackup(payload, exportPass.trim());
    const dateTag = new Date().toISOString().slice(0, 10);
    downloadBlob(
      JSON.stringify(backup, null, 2),
      `savfure-${dateTag}.vault.json`,
      'application/json'
    );
    setExportMsg(
      lang === 'hi'
        ? 'एन्क्रिप्टेड बैकअप डाउनलोड हो गया। पासफ़्रेज़ सुरक्षित रखें।'
        : 'Encrypted backup downloaded. Keep the passphrase safe offline.'
    );
    setExportPass('');
  };

  const handleExportCsv = () => {
    const header = [
      'Category',
      'Institution',
      'Label (EN)',
      'Label (HI)',
      'Masked Ref',
      'Branch / Folio / DP',
      'Snapshot INR',
      'Nominee Status',
      'Nominee Name',
      'BSDA Status',
      'Maturity Date',
      'Last Verified',
      'Statement Location',
      'Handover Notes',
      'Archived',
    ];
    const rows = payload.assets.map((a) => {
      const cat = payload.categories.find((c) => c.id === a.categoryId);
      return [
        cat?.nameEn || a.categoryId,
        a.institution,
        a.titleEn,
        a.titleHi,
        maskRefDisplay(a.maskedRef),
        a.secondaryRef,
        a.currentValueInr,
        getNomineeLabel(a.nomineeStatus, 'en'),
        a.nomineeName,
        getBsdaLabel(a.bsdaStatus, 'en'),
        a.maturityDate || '',
        a.lastVerifiedDate,
        a.statementLocation,
        a.handoverNotes,
        a.archived ? 'Yes' : 'No',
      ]
        .map(escapeCsvCell)
        .join(',');
    });
    // Add UTF-8 BOM so Excel renders Hindi Devanagari cleanly
    const csv = '\uFEFF' + [header.map(escapeCsvCell).join(','), ...rows].join('\r\n');
    const dateTag = new Date().toISOString().slice(0, 10);
    downloadBlob(
      csv,
      `savfure-masked-${dateTag}.csv`,
      'text/csv;charset=utf-8'
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportErr('');
    setImportMsg('');
    setPreviewPayload(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as EncryptedBackupFile;
      if (parsed.format !== 'my-financial-vault-backup') {
        setImportErr(t.backup.wrongPassphrase);
        return;
      }
      setImportFileObj(parsed);
      setImportFileName(file.name);
    } catch {
      setImportErr(t.backup.wrongPassphrase);
    }
  };

  const handleVerifyBackup = async () => {
    if (!importFileObj) return;
    setImportErr('');
    setPreviewPayload(null);
    try {
      const decrypted = await decryptBackupFile(importFileObj, importPass.trim());
      setPreviewPayload(decrypted);
    } catch {
      setImportErr(t.backup.wrongPassphrase);
    }
  };

  const handleConfirmRestore = async () => {
    if (!previewPayload) return;
    await onRestorePayload(previewPayload, importMode);
    setImportMsg(
      lang === 'hi'
        ? 'बैकअप सफलतापूर्वक रिस्टोर और पुनः एन्क्रिप्ट हो गया।'
        : 'Backup restored and re-encrypted locally.'
    );
    setPreviewPayload(null);
    setImportFileObj(null);
    setImportFileName('');
    setImportPass('');
  };

  const handlePinUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinErr('');
    setPinMsg('');
    if (!/^\d{4,6}$/.test(newPin)) {
      setPinErr(t.lock.lengthErr);
      return;
    }
    if (newPin !== confirmNewPin) {
      setPinErr(t.lock.mismatchErr);
      return;
    }
    await onChangePin(newPin);
    setNewPin('');
    setConfirmNewPin('');
    setPinMsg(t.backup.pinUpdated);
  };

  const handleToggleBiometric = async () => {
    setBioMsg('');
    if (meta.biometricEnabled) {
      await onUpdateMeta({
        ...meta,
        biometricEnabled: false,
        biometricCredentialId: undefined,
      });
      setBioMsg(lang === 'hi' ? 'बायोमेट्रिक लॉक बंद किया गया।' : 'Biometric unlock disabled.');
      return;
    }
    const credId = await registerLocalBiometric();
    if (!credId) {
      setBioMsg(t.lock.biometricUnavailable);
      return;
    }
    await onUpdateMeta({
      ...meta,
      biometricEnabled: true,
      biometricCredentialId: credId,
    });
    setBioMsg(
      lang === 'hi' ? 'बायोमेट्रिक अनलॉक सक्षम हो गया।' : 'Biometric unlock enabled on this device.'
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Encrypted JSON Backup */}
        <section className="rounded-3xl border border-line bg-surface p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Download className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-ink">
                {t.backup.encryptedExportTitle}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                {t.backup.encryptedExportDesc}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-muted">
              {t.backup.backupPassphrase}
            </label>
            <input
              type="password"
              value={exportPass}
              onChange={(e) => setExportPass(e.target.value)}
              placeholder="Minimum 6 characters"
              className="mt-1.5 w-full min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
            />
          </div>

          {exportErr && <p className="text-xs text-rose-500">{exportErr}</p>}
          {exportMsg && (
            <p className="inline-flex items-center gap-1.5 text-xs text-teal-600 dark:text-teal-400">
              <CheckCircle2 className="h-4 w-4" />
              <span>{exportMsg}</span>
            </p>
          )}

          <button
            type="button"
            onClick={handleExportEncrypted}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-white dark:text-slate-950 hover:opacity-90"
          >
            <Download className="h-4 w-4" />
            <span>{t.actions.exportEncrypted}</span>
          </button>

          <div className="border-t border-line pt-4">
            <h3 className="text-sm font-semibold text-ink">{t.backup.csvExportTitle}</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              {t.backup.csvExportDesc}
            </p>
            <button
              type="button"
              onClick={handleExportCsv}
              className="mt-3 w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface-elevated px-4 text-sm font-medium text-ink hover:bg-canvas"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{t.actions.exportCsv}</span>
            </button>
          </div>
        </section>

        {/* Restore from Encrypted Backup */}
        <section className="rounded-3xl border border-line bg-surface p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-ink">{t.backup.importTitle}</h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                {t.backup.importDesc}
              </p>
            </div>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept=".json,.vault.json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full min-h-[48px] rounded-xl border border-dashed border-line bg-canvas px-4 text-sm text-ink-muted hover:text-ink hover:border-accent transition-colors"
          >
            {importFileName ||
              (lang === 'hi'
                ? '.vault.json फ़ाइल चुनने के लिए क्लिक करें'
                : 'Choose .vault.json backup file')}
          </button>

          {importFileObj && (
            <div className="space-y-3">
              <input
                type="password"
                value={importPass}
                onChange={(e) => setImportPass(e.target.value)}
                placeholder={t.backup.backupPassphrase}
                className="w-full min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink"
              />
              <button
                type="button"
                onClick={handleVerifyBackup}
                className="w-full min-h-[42px] rounded-xl bg-surface-elevated border border-line text-sm font-semibold text-ink hover:bg-canvas"
              >
                {lang === 'hi' ? 'फ़ाइल डिक्रिप्ट और जाँचें' : 'Decrypt & Preview Backup'}
              </button>
            </div>
          )}

          {previewPayload && (
            <div className="rounded-2xl border border-teal-500/30 bg-teal-500/10 p-4 space-y-3 text-xs">
              <p className="font-semibold text-teal-800 dark:text-teal-200">
                {t.backup.importPreview}: {previewPayload.categories.length} categories ·{' '}
                {previewPayload.assets.length} assets
              </p>
              <div className="flex flex-wrap gap-4 text-ink">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                  />
                  <span>{t.backup.importModeReplace}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'merge'}
                    onChange={() => setImportMode('merge')}
                  />
                  <span>{t.backup.importModeMerge}</span>
                </label>
              </div>
              <button
                type="button"
                onClick={handleConfirmRestore}
                className="w-full min-h-[42px] rounded-xl bg-accent px-4 text-sm font-semibold text-white dark:text-slate-950"
              >
                {t.backup.importBtn}
              </button>
            </div>
          )}

          {importErr && <p className="text-xs text-rose-500">{importErr}</p>}
          {importMsg && (
            <p className="inline-flex items-center gap-1.5 text-xs text-teal-600 dark:text-teal-400">
              <CheckCircle2 className="h-4 w-4" />
              <span>{importMsg}</span>
            </p>
          )}
        </section>
      </div>

      {/* Security & Lock Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-3xl border border-line bg-surface p-6 space-y-5">
          <div className="flex items-center gap-3">
            <KeyRound className="h-5 w-5 text-accent" />
            <h2 className="text-base font-semibold text-ink">{t.backup.changePinTitle}</h2>
          </div>

          <form onSubmit={handlePinUpdate} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder={t.backup.newPin}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink font-mono"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder={t.backup.confirmNewPin}
                value={confirmNewPin}
                onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, ''))}
                className="min-h-[42px] rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink font-mono"
              />
            </div>
            {pinErr && <p className="text-xs text-rose-500">{pinErr}</p>}
            {pinMsg && <p className="text-xs text-teal-600 dark:text-teal-400">{pinMsg}</p>}
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-surface-elevated border border-line px-5 text-sm font-semibold text-ink hover:bg-canvas"
            >
              {t.backup.updatePinBtn}
            </button>
          </form>

          <div className="border-t border-line pt-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-ink inline-flex items-center gap-2">
                <Fingerprint className="h-4 w-4 text-accent" />
                <span>{t.backup.biometricTitle}</span>
              </p>
              <p className="mt-0.5 text-xs text-ink-muted max-w-sm">
                {t.backup.biometricDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleBiometric}
              disabled={!biometricAvailable && !meta.biometricEnabled}
              className={`min-h-[40px] rounded-xl px-4 text-xs font-semibold transition-colors disabled:opacity-40 ${
                meta.biometricEnabled
                  ? 'bg-accent text-white dark:text-slate-950'
                  : 'border border-line bg-surface-elevated text-ink'
              }`}
            >
              {meta.biometricEnabled
                ? lang === 'hi'
                  ? 'सक्रिय'
                  : 'Enabled'
                : lang === 'hi'
                ? 'सक्षम करें'
                : 'Enable'}
            </button>
          </div>
          {bioMsg && <p className="text-xs text-ink-muted">{bioMsg}</p>}

          <div className="border-t border-line pt-4 flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-ink">{t.backup.autoLockTitle}</span>
            <select
              value={meta.autoLockMinutes}
              onChange={(e) =>
                onUpdateMeta({ ...meta, autoLockMinutes: Number(e.target.value) })
              }
              className="min-h-[40px] rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
            >
              <option value={1}>1 {t.backup.minutesLabel}</option>
              <option value={5}>5 {t.backup.minutesLabel}</option>
              <option value={15}>15 {t.backup.minutesLabel}</option>
              <option value={0}>{t.backup.manualOnly}</option>
            </select>
          </div>
        </section>

        {/* Offline PWA & Danger Zone */}
        <section className="rounded-3xl border border-line bg-surface p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-accent shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-semibold text-ink">{t.backup.offlineTitle}</h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {t.backup.offlineReady}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onLockVault}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-surface-elevated px-4 text-sm font-semibold text-ink hover:bg-canvas"
              >
                <Lock className="h-4 w-4" />
                <span>{t.actions.lockVault}</span>
              </button>
              <PWAInstallButton lang={lang} compact />
            </div>
          </div>

          <div className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-4 space-y-3">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4" />
              <h3 className="text-sm font-semibold">{t.backup.dangerTitle}</h3>
            </div>
            <p className="text-xs text-ink-muted">{t.backup.wipeWarning}</p>
            <button
              type="button"
              onClick={() => setShowWipeConfirm(true)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-rose-500/40 px-4 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t.backup.wipeVault}</span>
            </button>
          </div>
        </section>
      </div>

      {showWipeConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm no-print">
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6">
            <h3 className="text-base font-semibold text-ink">{t.backup.wipeVault}</h3>
            <p className="mt-2 text-sm text-ink-muted">{t.lock.resetConfirm}</p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowWipeConfirm(false)}
                className="min-h-[42px] rounded-xl border border-line px-4 text-sm text-ink"
              >
                {t.actions.cancel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowWipeConfirm(false);
                  await onWipeVault();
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
