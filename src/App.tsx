import { ComponentType, useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Download,
  ExternalLink,
  Maximize2,
  Minimize2,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import {
  IconCalculator,
  IconEquations,
  IconGraphing,
  IconHistory,
  IconMathAi,
  IconSettings,
  IconToolsHub,
} from './components/AppIcons';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallBanner';
import {
  AppAnnouncement,
  AppSettings,
  AppTab,
  HistoryCategory,
  HistoryItem,
  RemoteAppConfig,
  SavedFormula,
} from './types/calculator';
import { getLanguageDir, getTranslation } from './i18n/translations';
import {
  APP_CLIENT_VERSION,
  DEFAULT_SETTINGS,
  INITIAL_FORMULAS,
  dismissNotificationPrompt,
  getOrCreateClientId,
  isFirstInstallRecorded,
  isNotificationPromptDismissed,
  loadCachedRemoteConfig,
  loadHistory,
  loadSavedFormulas,
  loadSeenAnnouncementIds,
  loadSettings,
  markInstallRecorded,
  saveCachedRemoteConfig,
  saveFormulas,
  saveHistory,
  saveSeenAnnouncementIds,
  saveSettings,
  wipeAllLocalData,
} from './utils/storage';
import { CalculatorView } from './components/CalculatorView';
import { GraphingView } from './components/GraphingView';
import { MathLabView } from './components/MathLabView';
import { ToolsHubView } from './components/ToolsHubView';
import { MathAiView } from './components/MathAiView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { OwnerLoginModal } from './components/OwnerLoginModal';
import { OwnerDashboardView } from './components/OwnerDashboardView';
import { apiUrl } from './utils/apiClient';

const APP_ICON_URL = '/assets/aistudio/file_00000000977c82108eb7fa39a32d5511_7ba75041.png';

interface ActiveReleaseInfo {
  id: string;
  version: string;
  buildNumber: number;
  fileType: 'apk' | 'zip';
  sizeBytes: number;
  sha256: string;
  changelog: string;
  mandatory: boolean;
  downloadUrl: string;
}

function isSafeExternalLink(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeTab, setActiveTab] = useState<AppTab>('calculator');
  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistory());
  const [savedFormulas, setSavedFormulas] = useState<SavedFormula[]>(() =>
    loadSavedFormulas()
  );
  const [pendingCalcExpr, setPendingCalcExpr] = useState<string | undefined>(undefined);
  const [pendingEquation, setPendingEquation] = useState<string | undefined>(undefined);
  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | undefined>(undefined);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Remote config, updates & announcements state
  const [remoteConfig, setRemoteConfig] = useState<RemoteAppConfig>(() =>
    loadCachedRemoteConfig()
  );
  const [activeRelease, setActiveRelease] = useState<ActiveReleaseInfo | null>(null);
  const [releaseBannerDismissed, setReleaseBannerDismissed] = useState(false);
  const [activeAnnouncements, setActiveAnnouncements] = useState<AppAnnouncement[]>([]);
  const [showNotifOptIn, setShowNotifOptIn] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    return Notification.permission === 'default' && !isNotificationPromptDismissed();
  });

  // Secret Owner Portal state (token strictly in JS memory, never persisted in storage)
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [showOwnerLogin, setShowOwnerLogin] = useState(false);
  const [ownerViewOpen, setOwnerViewOpen] = useState(false);
  const settingsTapCountRef = useRef(0);
  const settingsTapTimerRef = useRef<number | null>(null);
  const clientIdRef = useRef<string>(getOrCreateClientId());

  const t = getTranslation(settings.language);
  const dir = getLanguageDir(settings.language);
  const isFa = settings.language === 'fa' || settings.language === 'ar';

  // Sync HTML attributes for dark/light theme, RTL/LTR direction, accent, and font
  useEffect(() => {
    const root = document.documentElement;
    root.lang = settings.language;
    root.dir = dir;
    root.dataset.accent = settings.accent;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveSettings(settings);
  }, [dir, settings]);

  const sendTelemetry = useCallback(
    (
      eventType:
        | 'install'
        | 'first_launch'
        | 'session_start'
        | 'heartbeat'
        | 'calc_use'
        | 'error'
        | 'notification_permission',
      errorMessage?: string
    ) => {
      const notifPerm: 'default' | 'granted' | 'denied' =
        typeof window !== 'undefined' && 'Notification' in window
          ? Notification.permission
          : 'default';
      fetch(apiUrl('/api/telemetry/event'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: clientIdRef.current,
          eventType,
          version: APP_CLIENT_VERSION,
          language: settings.language,
          platform: navigator.userAgent.includes('Mobile') ? 'mobile-web' : 'web',
          notificationPermission: notifPerm,
          errorMessage,
        }),
      }).catch(() => undefined);
    },
    [settings.language]
  );

  // Initial telemetry lifecycle + global error tracking
  useEffect(() => {
    if (!isFirstInstallRecorded()) {
      markInstallRecorded();
      sendTelemetry('first_launch');
    } else {
      sendTelemetry('session_start');
    }

    const heartbeatTimer = window.setInterval(() => {
      sendTelemetry('heartbeat');
    }, 60_000);

    const onErr = (ev: ErrorEvent) => {
      sendTelemetry('error', ev.message || 'Unhandled script error');
    };
    window.addEventListener('error', onErr);
    return () => {
      window.clearInterval(heartbeatTimer);
      window.removeEventListener('error', onErr);
    };
  }, [sendTelemetry]);

  // Fetch & sync remote configuration + targeted notifications
  const syncRemoteState = useCallback(async () => {
    try {
      const cfgRes = await fetch(apiUrl('/api/remote-config'));
      if (cfgRes.ok) {
        const data = (await cfgRes.json()) as {
          config?: RemoteAppConfig;
          activeRelease?: ActiveReleaseInfo | null;
        };
        if (data.config) {
          setRemoteConfig(data.config);
          saveCachedRemoteConfig(data.config);
        }
        setActiveRelease(data.activeRelease ?? null);
      }

      const notifUrl = apiUrl(
        `/api/notifications/feed?clientId=${encodeURIComponent(
          clientIdRef.current
        )}&language=${encodeURIComponent(settings.language)}&version=${encodeURIComponent(
          APP_CLIENT_VERSION
        )}`
      );
      const notifRes = await fetch(notifUrl);
      if (notifRes.ok) {
        const notifData = (await notifRes.json()) as { notifications?: AppAnnouncement[] };
        const incoming = notifData.notifications ?? [];
        const seen = new Set(loadSeenAnnouncementIds());
        const unseen = incoming.filter((n) => !seen.has(n.id));
        if (unseen.length > 0) {
          setActiveAnnouncements(unseen);
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            for (const item of unseen.slice(0, 2)) {
              try {
                new Notification(item.title, {
                  body: item.message,
                  icon: APP_ICON_URL,
                });
              } catch {
                // ignore blocked browser notification constructors
              }
            }
          }
        }
      }
    } catch {
      // Offline mode continues using cached remoteConfig
    }
  }, [settings.language]);

  useEffect(() => {
    syncRemoteState();
    const timer = window.setInterval(syncRemoteState, 30_000);
    return () => window.clearInterval(timer);
  }, [syncRemoteState]);

  const handleMarkAnnouncementOpened = (id: string) => {
    fetch(apiUrl('/api/notifications/opened'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        announcementId: id,
        clientId: clientIdRef.current,
      }),
    }).catch(() => undefined);
  };

  const handleDismissAnnouncement = (id: string) => {
    handleMarkAnnouncementOpened(id);
    const seen = loadSeenAnnouncementIds();
    if (!seen.includes(id)) {
      saveSeenAnnouncementIds([...seen, id]);
    }
    setActiveAnnouncements((prev) => prev.filter((a) => a.id !== id));
  };

  const handleEnableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setShowNotifOptIn(false);
      return;
    }
    try {
      await Notification.requestPermission();
      sendTelemetry('notification_permission');
    } finally {
      dismissNotificationPrompt();
      setShowNotifOptIn(false);
    }
  };

  const handleDismissNotifPrompt = () => {
    dismissNotificationPrompt();
    setShowNotifOptIn(false);
  };

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const addHistoryItem = useCallback(
    (item: Omit<HistoryItem, 'id' | 'timestamp' | 'favorite'>) => {
      setHistory((prev) => {
        const next: HistoryItem[] = [
          {
            ...item,
            id: `h-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: Date.now(),
            favorite: false,
          },
          ...prev,
        ].slice(0, 300);
        saveHistory(next);
        return next;
      });
      sendTelemetry('calc_use');
    },
    [sendTelemetry]
  );

  const handleToggleFavorite = (id: string) => {
    setHistory((prev) => {
      const next = prev.map((h) => (h.id === id ? { ...h, favorite: !h.favorite } : h));
      saveHistory(next);
      return next;
    });
  };

  const handleDeleteHistoryItem = (id: string) => {
    setHistory((prev) => {
      const next = prev.filter((h) => h.id !== id);
      saveHistory(next);
      return next;
    });
  };

  const handleClearHistory = () => {
    setHistory([]);
    saveHistory([]);
  };

  const handleSaveFormula = (name: string, expression: string) => {
    setSavedFormulas((prev) => {
      const next: SavedFormula[] = [
        {
          id: `sf-${Date.now()}`,
          name,
          expression,
          category: 'Custom',
          createdAt: Date.now(),
        },
        ...prev,
      ];
      saveFormulas(next);
      return next;
    });
  };

  const handleDeleteFormula = (id: string) => {
    setSavedFormulas((prev) => {
      const next = prev.filter((f) => f.id !== id);
      saveFormulas(next);
      return next;
    });
  };

  const handleWipeAllData = () => {
    wipeAllLocalData();
    setHistory([]);
    setSavedFormulas(INITIAL_FORMULAS);
    setSettings(DEFAULT_SETTINGS);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // ignore if browser blocks fullscreen
    }
  };

  // Secret 15-consecutive-tap trigger on Settings icon
  const selectTab = (tabId: AppTab) => {
    setOwnerViewOpen(false);
    if (tabId !== 'settings') {
      settingsTapCountRef.current = 0;
      if (settingsTapTimerRef.current) {
        window.clearTimeout(settingsTapTimerRef.current);
        settingsTapTimerRef.current = null;
      }
      setActiveTab(tabId);
      return;
    }

    setActiveTab('settings');
    if (settingsTapTimerRef.current) {
      window.clearTimeout(settingsTapTimerRef.current);
    }
    settingsTapCountRef.current += 1;
    if (settingsTapCountRef.current >= 15) {
      settingsTapCountRef.current = 0;
      settingsTapTimerRef.current = null;
      if (ownerToken) {
        setOwnerViewOpen(true);
      } else {
        setShowOwnerLogin(true);
      }
      return;
    }

    settingsTapTimerRef.current = window.setTimeout(() => {
      settingsTapCountRef.current = 0;
      settingsTapTimerRef.current = null;
    }, 3000);
  };

  const fontClass =
    settings.fontFamily === 'mono'
      ? 'font-calc-mono'
      : settings.fontFamily === 'editorial'
        ? 'font-calc-editorial'
        : '';

  const navItems: Array<{
    id: AppTab;
    label: string;
    icon: ComponentType<{ className?: string }>;
  }> = [
    { id: 'calculator', label: t.navCalculator, icon: IconCalculator },
    { id: 'graphing', label: t.navGraphing, icon: IconGraphing },
    { id: 'solver', label: t.navSolver, icon: IconEquations },
    { id: 'tools', label: t.navTools, icon: IconToolsHub },
    ...(remoteConfig.features.aiEnabled
      ? [{ id: 'ai' as AppTab, label: t.navAi, icon: IconMathAi }]
      : []),
    { id: 'history', label: t.navHistory, icon: IconHistory },
    { id: 'settings', label: t.navSettings, icon: IconSettings },
  ];

  const mobileBottomTabs: AppTab[] = ['calculator', 'graphing', 'solver', 'tools', 'history'];

  const updateAvailable =
    activeRelease && activeRelease.version !== APP_CLIENT_VERSION && !releaseBannerDismissed;

  return (
    <div
      className={`min-h-[100dvh] bg-slate-50 dark:bg-[#060B18] text-slate-900 dark:text-slate-100 transition-colors duration-200 ${fontClass}`}
    >
      <div className="max-w-[1440px] mx-auto flex min-h-[100dvh]">
        {/* Desktop Sidebar Rail */}
        <aside className="hidden lg:flex flex-col w-64 shrink-0 border-e border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-[#070D1D] p-4 justify-between">
          <div className="space-y-6">
            <div className="px-2 pt-1 flex items-center gap-3">
              <img
                src={APP_ICON_URL}
                alt={t.appName}
                className="w-10 h-10 rounded-xl object-cover shadow-md border border-amber-500/40 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
                  {t.appName}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {t.appTagline}
                </div>
              </div>
            </div>

            <nav aria-label="Primary Navigation" className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = !ownerViewOpen && activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    style={active ? { backgroundColor: 'var(--calc-accent)' } : undefined}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-2 pt-4 border-t border-slate-200 dark:border-slate-800/80">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
                }
                aria-label={settings.theme === 'dark' ? t.themeLight : t.themeDark}
                className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500/40"
              >
                {settings.theme === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5" />
                    <span>{t.themeLight}</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5" />
                    <span>{t.themeDark}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? t.exitFullscreen : t.fullscreen}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500/40"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </aside>

        {/* Main Workspace Container */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Compact Top Header with Safe Area Top Inset */}
          <header className="sticky top-0 z-30 pt-safe bg-white/85 dark:bg-[#050811]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80">
            <div className="h-[52px] px-4 sm:px-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={APP_ICON_URL}
                  alt={t.appName}
                  className="lg:hidden w-8 h-8 rounded-lg object-cover border border-amber-500/40 shrink-0"
                />
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                  {ownerViewOpen
                    ? isFa
                      ? 'پنل مدیریت مالک'
                      : 'Owner Console'
                    : navItems.find((n) => n.id === activeTab)?.label ?? t.appName}
                </h1>
              </div>

              <div className="flex items-center gap-2 shrink-0 lg:hidden">
                <PWAInstallButton isFa={isFa} />
                {remoteConfig.features.aiEnabled && (
                  <button
                    type="button"
                    aria-label={t.navAi}
                    onClick={() => selectTab('ai')}
                    className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors ${
                      !ownerViewOpen && activeTab === 'ai'
                        ? 'text-white border-transparent'
                        : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                    style={
                      !ownerViewOpen && activeTab === 'ai'
                        ? { backgroundColor: 'var(--calc-accent)' }
                        : undefined
                    }
                  >
                    <IconMathAi className="w-5 h-5" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={t.navSettings}
                  onClick={() => selectTab('settings')}
                  className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors ${
                    !ownerViewOpen && activeTab === 'settings'
                      ? 'text-white border-transparent'
                      : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                  style={
                    !ownerViewOpen && activeTab === 'settings'
                      ? { backgroundColor: 'var(--calc-accent)' }
                      : undefined
                  }
                >
                  <IconSettings className="w-5 h-5" />
                </button>
              </div>

              {/* Desktop Secondary Quick Controls */}
              <div className="hidden lg:flex items-center gap-3">
                <PWAInstallButton isFa={isFa} />
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {t.offlineReady}
                </span>
              </div>
            </div>
          </header>

          {/* Main Active Content */}
          <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 space-y-4">
            <OfflineIndicator isFa={isFa} />
            {/* Remote Banners, Maintenance, Notifications & Release Updates */}
            {remoteConfig.maintenanceNotice && (
              <div className="rounded-2xl bg-amber-950/70 border border-amber-500/40 px-4 py-2.5 text-xs text-amber-200">
                {remoteConfig.maintenanceNotice}
              </div>
            )}

            {remoteConfig.bannerMessage && (
              <div className="rounded-2xl bg-blue-950/70 border border-blue-500/40 px-4 py-2.5 text-xs text-blue-100">
                {remoteConfig.bannerMessage}
              </div>
            )}

            {remoteConfig.welcomeMessage && activeTab === 'calculator' && !ownerViewOpen && (
              <div className="rounded-2xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 px-4 py-2 text-xs text-slate-600 dark:text-slate-300">
                {remoteConfig.welcomeMessage}
              </div>
            )}

            {showNotifOptIn && !ownerViewOpen && (
              <div className="rounded-2xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                  <Bell className="w-4 h-4 text-blue-500 shrink-0" />
                  <span>
                    {isFa
                      ? 'برای دریافت اعلان‌های به‌روزرسانی و پیام‌های مهم، اعلان مرورگر را فعال کنید.'
                      : 'Enable notifications to receive update alerts and important announcements.'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleEnableNotifications}
                    className="px-3 py-1 rounded-lg bg-blue-600 text-white font-semibold"
                  >
                    {isFa ? 'فعال‌سازی' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissNotifPrompt}
                    className="px-2 py-1 rounded-lg text-slate-400 hover:text-slate-200"
                  >
                    {isFa ? 'بعداً' : 'Later'}
                  </button>
                </div>
              </div>
            )}

            {updateAvailable && activeRelease && (
              <div className="rounded-2xl bg-emerald-950/75 border border-emerald-500/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-100">
                <div>
                  <div className="font-bold">
                    {isFa
                      ? `نسخه جدید v${activeRelease.version} آماده دانلود است`
                      : `New Release v${activeRelease.version} Available`}
                  </div>
                  {activeRelease.changelog && (
                    <div className="text-emerald-200/80 mt-0.5">{activeRelease.changelog}</div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={
                      activeRelease.downloadUrl.startsWith('/')
                        ? apiUrl(activeRelease.downloadUrl)
                        : activeRelease.downloadUrl
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isFa ? 'دانلود بسته' : 'Download'}</span>
                  </a>
                  {!activeRelease.mandatory && (
                    <button
                      type="button"
                      onClick={() => setReleaseBannerDismissed(true)}
                      aria-label="Dismiss update"
                      className="p-1 text-emerald-300"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeAnnouncements.map((ann) => (
              <div
                key={ann.id}
                className="rounded-2xl bg-indigo-950/80 border border-indigo-500/40 px-4 py-3 flex items-start justify-between gap-3 text-xs text-indigo-100"
              >
                <div className="space-y-1">
                  <div className="font-bold flex items-center gap-2">
                    <Bell className="w-3.5 h-3.5 text-indigo-300" />
                    <span>{ann.title}</span>
                  </div>
                  <p className="text-indigo-200/90">{ann.message}</p>
                  {isSafeExternalLink(ann.linkUrl) && (
                    <a
                      href={ann.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleMarkAnnouncementOpened(ann.id)}
                      className="inline-flex items-center gap-1 text-indigo-300 underline"
                    >
                      <span>{isFa ? 'مشاهده لینک' : 'Open Link'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDismissAnnouncement(ann.id)}
                  aria-label="Dismiss announcement"
                  className="p-1 text-indigo-300 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}

            {ownerViewOpen && ownerToken ? (
              <OwnerDashboardView
                token={ownerToken}
                language={settings.language}
                remoteConfig={remoteConfig}
                onConfigPublished={(cfg) => {
                  setRemoteConfig(cfg);
                  saveCachedRemoteConfig(cfg);
                }}
                onExit={() => {
                  setOwnerToken(null);
                  setOwnerViewOpen(false);
                }}
              />
            ) : (
              <>
                {activeTab === 'calculator' && (
                  <CalculatorView
                    settings={settings}
                    onUpdateSettings={updateSettings}
                    onAddHistory={addHistoryItem}
                    onSaveFormula={handleSaveFormula}
                    onAskAi={(expr) => {
                      setPendingAiPrompt(expr);
                      setActiveTab('ai');
                    }}
                    onOpenSolver={(eq) => {
                      setPendingEquation(eq);
                      setActiveTab('solver');
                    }}
                    recentHistory={history}
                    savedFormulas={savedFormulas}
                    initialExpression={pendingCalcExpr}
                    onClearInitialExpression={() => setPendingCalcExpr(undefined)}
                    displayBackground={remoteConfig.displayBackground}
                  />
                )}

                {activeTab === 'graphing' && (
                  <GraphingView
                    settings={settings}
                    allow3D={remoteConfig.features.graphing3DEnabled}
                  />
                )}

                {activeTab === 'solver' && (
                  <MathLabView
                    settings={settings}
                    onAddHistory={addHistoryItem}
                    initialEquation={pendingEquation}
                  />
                )}

                {activeTab === 'tools' && (
                  <ToolsHubView
                    settings={settings}
                    onOpenMatrixLab={() => setActiveTab('solver')}
                    onOpenGraphing={() => setActiveTab('graphing')}
                    onOpenSolver={() => setActiveTab('solver')}
                  />
                )}

                {activeTab === 'ai' && remoteConfig.features.aiEnabled && (
                  <MathAiView
                    settings={settings}
                    onSaveFormula={handleSaveFormula}
                    initialPrompt={pendingAiPrompt}
                    onClearInitialPrompt={() => setPendingAiPrompt(undefined)}
                    onSendToSolver={(formula) => {
                      setPendingEquation(formula);
                      setActiveTab('solver');
                    }}
                    onSendToCalculator={(formula) => {
                      setPendingCalcExpr(formula);
                      setActiveTab('calculator');
                    }}
                  />
                )}

                {activeTab === 'history' && (
                  <HistoryView
                    settings={settings}
                    history={history}
                    savedFormulas={savedFormulas}
                    onToggleFavorite={handleToggleFavorite}
                    onDeleteItem={handleDeleteHistoryItem}
                    onClearAll={handleClearHistory}
                    onDeleteFormula={handleDeleteFormula}
                    onRunExpression={(expr, cat: HistoryCategory) => {
                      if (cat === 'solver') {
                        setPendingEquation(expr);
                        setActiveTab('solver');
                      } else {
                        setPendingCalcExpr(expr);
                        setActiveTab('calculator');
                      }
                    }}
                  />
                )}

                {activeTab === 'settings' && (
                  <SettingsView
                    settings={settings}
                    onUpdateSettings={updateSettings}
                    onWipeLocalData={handleWipeAllData}
                    helpTextOverride={remoteConfig.helpTextOverride}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Mobile Fixed Bottom Tab Bar with Safe Area Bottom Clearance */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bottom-nav-safe bg-white/90 dark:bg-[#070D1D]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center"
      >
        {mobileBottomTabs.map((tabId) => {
          const item = navItems.find((n) => n.id === tabId)!;
          const Icon = item.icon;
          const active = !ownerViewOpen && activeTab === tabId;
          const mobileLabel =
            tabId === 'solver' && settings.language === 'fa' ? 'حل‌مسئله' : item.label;
          return (
            <button
              key={tabId}
              type="button"
              onClick={() => selectTab(tabId)}
              className={`h-14 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[74px]">{mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Secret Owner Login Modal (strictly hidden until 15 consecutive Settings taps) */}
      <OwnerLoginModal
        open={showOwnerLogin}
        language={settings.language}
        onClose={() => setShowOwnerLogin(false)}
        onAuthenticated={(token) => {
          setOwnerToken(token);
          setShowOwnerLogin(false);
          setOwnerViewOpen(true);
        }}
      />
    </div>
  );
}
