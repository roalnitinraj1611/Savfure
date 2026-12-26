import { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from './usePWAInstall';
import type { Language } from '../types/vault';

export function PWAInstallButton({
  lang,
  compact = false,
}: {
  lang: Language;
  compact?: boolean;
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white dark:text-slate-950 transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 ${
          compact ? 'min-h-[40px]' : 'w-full min-h-[44px]'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{lang === 'hi' ? 'ऐप इंस्टॉल करें' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface-elevated px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-canvas whitespace-nowrap shrink-0 ${
            compact ? 'min-h-[40px]' : 'w-full min-h-[44px]'
          }`}
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>{lang === 'hi' ? 'iPhone पर इंस्टॉल करें' : 'Install on iOS'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm no-print">
            <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 text-ink">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-base font-semibold">
                  {lang === 'hi'
                    ? 'iPhone / iPad पर इंस्टॉल करें'
                    : 'Install on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-elevated hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                {lang === 'hi' ? (
                  <>
                    1. Safari टूलबार में <strong>Share</strong> बटन दबाएँ।
                    <br />
                    2. नीचे स्क्रॉल करें और <strong>Add to Home Screen</strong> चुनें।
                  </>
                ) : (
                  <>
                    1. Tap the <strong>Share</strong> button in the Safari toolbar.
                    <br />
                    2. Scroll down and tap <strong>Add to Home Screen</strong>.
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-surface-elevated px-4 py-2 text-sm font-semibold text-ink hover:opacity-90"
              >
                {lang === 'hi' ? 'बंद करें' : 'Close'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineBanner({ lang }: { lang: Language }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print fixed bottom-20 left-4 right-4 z-40 flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-surface px-4 py-2.5 text-xs font-medium text-amber-700 dark:text-amber-300 shadow-lg lg:bottom-5 lg:left-auto lg:right-5"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>
        {lang === 'hi'
          ? 'ऑफलाइन मोड सक्रिय — स्थानीय एन्क्रिप्टेड डेटा सुरक्षित रूप से उपलब्ध है।'
          : 'Offline mode — local encrypted vault data remains available.'}
      </span>
    </div>
  );
}
