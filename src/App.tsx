import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FileText,
  LayoutDashboard,
  Lock,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  Vault,
} from 'lucide-react';
import type {
  ActiveTab,
  Language,
  VaultAsset,
  VaultCategory,
  VaultMetaRecord,
  VaultOwnerProfile,
  VaultPayload,
} from './types/vault';
import { copy } from './lib/i18n';
import {
  changeVaultPin,
  clearVaultDB,
  initializeVault,
  isBiometricAvailable,
  loadVaultMeta,
  promptLocalBiometric,
  saveEncryptedPayload,
  saveVaultMeta,
  verifyAndUnlockVault,
} from './lib/cryptoVault';
import {
  buildCleanEmptyPayload,
  buildStarterTemplatePayload,
} from './data/seedData';
import { LockScreen } from './components/LockScreen';
import { DashboardView } from './components/DashboardView';
import { AssetVaultView } from './components/AssetVaultView';
import { AssetFormModal } from './components/AssetFormModal';
import { HandoverSheetView } from './components/HandoverSheetView';
import { BackupSecurityView } from './components/BackupSecurityView';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';

export default function App() {
  const [booting, setBooting] = useState(true);
  const [meta, setMeta] = useState<VaultMetaRecord | null>(null);
  const [cryptoKey, setCryptoKey] = useState<CryptoKey | null>(null);
  const [payload, setPayload] = useState<VaultPayload | null>(null);
  const [lang, setLang] = useState<Language>('en');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [biometricAvailable, setBiometricAvailable] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [hideValues, setHideValues] = useState(false);
  const [vaultCategoryFilter, setVaultCategoryFilter] = useState('all');
  const [vaultStatusFilter, setVaultStatusFilter] = useState('active');
  const [selectedAsset, setSelectedAsset] = useState<VaultAsset | null>(null);

  // Asset add/edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<VaultAsset | null>(null);
  const [defaultFormCategory, setDefaultFormCategory] = useState<string | undefined>(
    undefined
  );

  // Track last PIN used for biometric re-unlock convenience in current tab session only (never persisted)
  const sessionPinRef = useRef<string | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const t = copy[lang];

  // Sync dark/light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', theme === 'dark' ? '#0D1117' : '#F4F6F8');
    }
  }, [theme]);

  // Boot: read encrypted vault metadata from IndexedDB (no network calls)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [storedMeta, bioOk] = await Promise.all([
          loadVaultMeta(),
          isBiometricAvailable(),
        ]);
        if (!active) return;
        setBiometricAvailable(bioOk);
        if (storedMeta) {
          setMeta(storedMeta);
          setLang(storedMeta.language);
          setTheme(storedMeta.theme);
        }
      } catch {
        // Fallback gracefully to setup screen if storage API is unavailable
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleLockVault = useCallback(() => {
    setCryptoKey(null);
    setPayload(null);
    setSelectedAsset(null);
    setFormOpen(false);
    setEditingAsset(null);
  }, []);

  // Idle auto-lock timer
  useEffect(() => {
    if (!cryptoKey || !meta || meta.autoLockMinutes <= 0) return;
    const ms = meta.autoLockMinutes * 60 * 1000;

    const resetTimer = () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        handleLockVault();
      }, ms);
    };

    resetTimer();
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [cryptoKey, meta, handleLockVault]);

  const persistPayload = useCallback(
    async (next: VaultPayload) => {
      if (!cryptoKey) return;
      const stamped: VaultPayload = {
        ...next,
        lastUpdatedAt: new Date().toISOString(),
      };
      setPayload(stamped);
      await saveEncryptedPayload(cryptoKey, stamped);
    },
    [cryptoKey]
  );

  const handleToggleLang = async () => {
    const next: Language = lang === 'en' ? 'hi' : 'en';
    setLang(next);
    if (meta) {
      const nextMeta = { ...meta, language: next };
      setMeta(nextMeta);
      await saveVaultMeta(nextMeta);
    }
  };

  const handleToggleTheme = async () => {
    const next: 'dark' | 'light' = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (meta) {
      const nextMeta = { ...meta, theme: next };
      setMeta(nextMeta);
      await saveVaultMeta(nextMeta);
    }
  };

  const handleCreateVault = async (
    pin: string,
    seedMode: 'clean' | 'starter'
  ) => {
    const initialPayload =
      seedMode === 'starter'
        ? buildStarterTemplatePayload()
        : buildCleanEmptyPayload();
    const result = await initializeVault(pin, initialPayload, {
      language: lang,
      theme,
    });
    sessionPinRef.current = pin;
    setMeta(result.meta);
    setCryptoKey(result.key);
    setPayload(initialPayload);
    setActiveTab('dashboard');
  };

  const handleLoadStarterIntoVault = async () => {
    if (!payload) return;
    const starter = buildStarterTemplatePayload();
    await persistPayload({
      ...payload,
      assets: starter.assets,
    });
  };

  const handleUnlockWithPin = async (pin: string): Promise<boolean> => {
    if (!meta) return false;
    const res = await verifyAndUnlockVault(pin, meta);
    if (!res) {
      const nextMeta = { ...meta, failedAttempts: (meta.failedAttempts || 0) + 1 };
      setMeta(nextMeta);
      await saveVaultMeta(nextMeta);
      return false;
    }
    sessionPinRef.current = pin;
    if (meta.failedAttempts > 0) {
      const cleared = { ...meta, failedAttempts: 0 };
      setMeta(cleared);
      await saveVaultMeta(cleared);
    }
    setCryptoKey(res.key);
    setPayload(res.payload);
    return true;
  };

  const handleUnlockWithBiometric = async (): Promise<boolean> => {
    if (!meta?.biometricEnabled || !meta.biometricCredentialId) return false;
    const ok = await promptLocalBiometric(meta.biometricCredentialId);
    if (!ok) return false;
    if (sessionPinRef.current) {
      return handleUnlockWithPin(sessionPinRef.current);
    }
    return false;
  };

  const handleResetVault = async () => {
    await clearVaultDB();
    sessionPinRef.current = null;
    setMeta(null);
    setCryptoKey(null);
    setPayload(null);
    setSelectedAsset(null);
    setFormOpen(false);
    setEditingAsset(null);
  };

  const handleSaveAsset = async (asset: VaultAsset) => {
    if (!payload) return;
    const exists = payload.assets.some((a) => a.id === asset.id);
    const nextAssets = exists
      ? payload.assets.map((a) => (a.id === asset.id ? asset : a))
      : [asset, ...payload.assets];
    await persistPayload({ ...payload, assets: nextAssets });
    setSelectedAsset(exists ? asset : null);
    setFormOpen(false);
    setEditingAsset(null);
  };

  const handleToggleArchive = async (assetId: string) => {
    if (!payload) return;
    const nextAssets = payload.assets.map((a) =>
      a.id === assetId
        ? { ...a, archived: !a.archived, updatedAt: new Date().toISOString() }
        : a
    );
    await persistPayload({ ...payload, assets: nextAssets });
    const updated = nextAssets.find((a) => a.id === assetId) || null;
    setSelectedAsset(updated);
  };

  const handleDeleteAsset = async (assetId: string) => {
    if (!payload) return;
    const nextAssets = payload.assets.filter((a) => a.id !== assetId);
    await persistPayload({ ...payload, assets: nextAssets });
  };

  const handleVerifyToday = async (assetId: string) => {
    if (!payload) return;
    const today = new Date().toISOString().slice(0, 10);
    const nextAssets = payload.assets.map((a) =>
      a.id === assetId
        ? { ...a, lastVerifiedDate: today, updatedAt: new Date().toISOString() }
        : a
    );
    await persistPayload({ ...payload, assets: nextAssets });
    const updated = nextAssets.find((a) => a.id === assetId) || null;
    setSelectedAsset(updated);
  };

  const handleAddCategory = async (category: VaultCategory) => {
    if (!payload) return;
    await persistPayload({
      ...payload,
      categories: [...payload.categories, category],
    });
  };

  const handleDeleteCategory = async (categoryId: string) => {
    if (!payload) return;
    await persistPayload({
      ...payload,
      categories: payload.categories.filter((c) => c.id !== categoryId),
    });
  };

  const handleUpdateOwner = async (owner: VaultOwnerProfile) => {
    if (!payload) return;
    await persistPayload({ ...payload, owner });
  };

  const handleRestorePayload = async (
    incoming: VaultPayload,
    mode: 'replace' | 'merge'
  ) => {
    if (!payload) return;
    if (mode === 'replace') {
      await persistPayload(incoming);
      return;
    }
    const catMap = new Map(payload.categories.map((c) => [c.id, c]));
    incoming.categories.forEach((c) => {
      if (!catMap.has(c.id)) catMap.set(c.id, c);
    });
    const assetMap = new Map(payload.assets.map((a) => [a.id, a]));
    incoming.assets.forEach((a) => {
      assetMap.set(a.id, a);
    });
    await persistPayload({
      ...payload,
      owner: incoming.owner.ownerName ? incoming.owner : payload.owner,
      categories: Array.from(catMap.values()),
      assets: Array.from(assetMap.values()),
    });
  };

  const handleChangePin = async (newPin: string) => {
    if (!meta || !payload) return;
    const res = await changeVaultPin(newPin, meta, payload);
    sessionPinRef.current = newPin;
    setMeta(res.meta);
    setCryptoKey(res.key);
  };

  const handleUpdateMeta = async (nextMeta: VaultMetaRecord) => {
    setMeta(nextMeta);
    await saveVaultMeta(nextMeta);
  };

  if (booting) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-canvas text-ink">
        <div className="flex items-center gap-3 text-sm text-ink-muted">
          <ShieldCheck className="h-5 w-5 text-accent" />
          <span>{lang === 'hi' ? 'वॉल्ट लोड हो रहा है...' : 'Opening local vault...'}</span>
        </div>
      </div>
    );
  }

  // Gate app behind real local PIN Setup / Unlock screen
  if (!meta || !cryptoKey || !payload) {
    return (
      <>
        <LockScreen
          mode={meta ? 'unlock' : 'setup'}
          lang={lang}
          theme={theme}
          meta={meta}
          biometricAvailable={biometricAvailable && !!sessionPinRef.current}
          onToggleLang={handleToggleLang}
          onToggleTheme={handleToggleTheme}
          onCreateVault={handleCreateVault}
          onUnlockWithPin={handleUnlockWithPin}
          onUnlockWithBiometric={handleUnlockWithBiometric}
          onResetVault={handleResetVault}
        />
        <OfflineBanner lang={lang} />
      </>
    );
  }

  const navItems: {
    id: ActiveTab;
    label: string;
    shortLabel: string;
    icon: typeof LayoutDashboard;
  }[] = [
    {
      id: 'dashboard',
      label: t.nav.dashboard,
      shortLabel: lang === 'hi' ? 'होम' : 'Home',
      icon: LayoutDashboard,
    },
    {
      id: 'vault',
      label: t.nav.vault,
      shortLabel: lang === 'hi' ? 'वॉल्ट' : 'Vault',
      icon: Vault,
    },
    {
      id: 'handover',
      label: t.nav.handover,
      shortLabel: lang === 'hi' ? 'शीट' : 'Handover',
      icon: FileText,
    },
    {
      id: 'backup',
      label: t.nav.backup,
      shortLabel: lang === 'hi' ? 'सुरक्षा' : 'Security',
      icon: ShieldCheck,
    },
  ];

  const activeNav = navItems.find((n) => n.id === activeTab) || navItems[0];

  const openAddForm = (defaultCat?: string) => {
    setEditingAsset(null);
    setDefaultFormCategory(defaultCat);
    setFormOpen(true);
  };

  return (
    <div className="min-h-dvh bg-canvas text-ink flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-line bg-surface px-4 py-5">
        <div className="flex items-center gap-2.5 px-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <span className="text-base font-bold tracking-tight text-ink whitespace-nowrap truncate">
            {t.brand}
          </span>
        </div>

        <nav className="mt-8 flex-1 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[44px] flex items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-accent-soft text-accent font-semibold'
                    : 'text-ink-muted hover:bg-surface-elevated hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-line pt-4">
          <PWAInstallButton lang={lang} />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleToggleLang}
              className="min-h-[40px] rounded-xl border border-line bg-canvas text-xs font-semibold text-ink hover:bg-surface-elevated transition-colors"
            >
              {lang === 'en' ? 'हिन्दी' : 'English'}
            </button>
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Toggle theme"
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas text-xs font-medium text-ink hover:bg-surface-elevated transition-colors"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={handleLockVault}
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface-elevated text-xs font-semibold text-ink hover:bg-canvas transition-colors"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>{t.actions.lockVault}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-dvh">
        {/* Compact Top Bar (<= 56px mobile height) */}
        <header className="no-print sticky top-0 z-30 h-14 border-b border-line bg-surface/90 backdrop-blur-md px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="lg:hidden flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <h1 className="text-base lg:text-lg font-bold tracking-tight text-ink truncate">
              {activeNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleLang}
              className="lg:hidden min-h-[36px] rounded-lg border border-line bg-canvas px-2.5 text-xs font-semibold text-ink whitespace-nowrap"
            >
              {lang === 'en' ? 'हि' : 'EN'}
            </button>
            <button
              type="button"
              onClick={handleLockVault}
              aria-label={t.actions.lockVault}
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-canvas text-ink-muted hover:text-ink"
            >
              <Lock className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => openAddForm()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-accent px-3.5 sm:px-4 text-xs sm:text-sm font-semibold text-white dark:text-slate-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>{t.actions.addAsset}</span>
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-5 pb-24 lg:px-8 lg:py-7 lg:pb-10">
          {activeTab === 'dashboard' && (
            <DashboardView
              lang={lang}
              categories={payload.categories}
              assets={payload.assets}
              lastUpdatedAt={payload.lastUpdatedAt}
              hideValues={hideValues}
              onToggleHideValues={() => setHideValues((h) => !h)}
              onAddAsset={() => openAddForm()}
              onLoadStarter={handleLoadStarterIntoVault}
              onNavigateVault={(catFilter = 'all', statusFilter = 'active') => {
                setVaultCategoryFilter(catFilter);
                setVaultStatusFilter(statusFilter);
                setActiveTab('vault');
              }}
              onSelectAsset={(asset) => {
                setSelectedAsset(asset);
                setActiveTab('vault');
              }}
            />
          )}

          {activeTab === 'vault' && (
            <AssetVaultView
              key={`${vaultCategoryFilter}-${vaultStatusFilter}`}
              lang={lang}
              categories={payload.categories}
              assets={payload.assets}
              hideValues={hideValues}
              initialCategoryFilter={vaultCategoryFilter}
              initialStatusFilter={vaultStatusFilter}
              onAddAsset={openAddForm}
              onEditAsset={(asset) => {
                setEditingAsset(asset);
                setDefaultFormCategory(asset.categoryId);
                setFormOpen(true);
              }}
              onToggleArchive={handleToggleArchive}
              onDeleteAsset={handleDeleteAsset}
              onVerifyToday={handleVerifyToday}
              onAddCategory={handleAddCategory}
              onDeleteCategory={handleDeleteCategory}
              selectedAsset={selectedAsset}
              onSelectAsset={setSelectedAsset}
            />
          )}

          {activeTab === 'handover' && (
            <HandoverSheetView
              lang={lang}
              owner={payload.owner}
              categories={payload.categories}
              assets={payload.assets}
              lastUpdatedAt={payload.lastUpdatedAt}
              onUpdateOwner={handleUpdateOwner}
            />
          )}

          {activeTab === 'backup' && (
            <BackupSecurityView
              lang={lang}
              meta={meta}
              payload={payload}
              biometricAvailable={biometricAvailable}
              onRestorePayload={handleRestorePayload}
              onChangePin={handleChangePin}
              onUpdateMeta={handleUpdateMeta}
              onLockVault={handleLockVault}
              onWipeVault={handleResetVault}
            />
          )}

        </main>
      </div>

      {/* Mobile Bottom Thumb Navigation (4 tabs, 64px height) */}
      <nav
        aria-label="Primary navigation"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe border-t border-line bg-surface/95 backdrop-blur-md grid grid-cols-4 items-center"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                isActive ? 'text-accent' : 'text-ink-muted'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[10px] font-medium tracking-tight truncate max-w-full px-1">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Add / Edit Asset Modal */}
      {formOpen && (
        <AssetFormModal
          lang={lang}
          categories={payload.categories}
          initialAsset={editingAsset}
          defaultCategoryId={defaultFormCategory}
          onSave={handleSaveAsset}
          onClose={() => {
            setFormOpen(false);
            setEditingAsset(null);
          }}
        />
      )}

      <OfflineBanner lang={lang} />
    </div>
  );
}
