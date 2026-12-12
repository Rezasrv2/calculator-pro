import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  KeyRound,
  LogOut,
  PackagePlus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Sliders,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  AppAnnouncement,
  DisplayBackgroundConfig,
  LanguageCode,
  RemoteAppConfig,
} from '../types/calculator';
import { apiUrl } from '../utils/apiClient';

interface AnalyticsSummary {
  totals: {
    totalClients: number;
    totalInstalls: number;
    totalSessions: number;
    totalCalculations: number;
    onlineUsers: number;
    dailyActiveUsers: number;
    weeklyActiveUsers: number;
    monthlyActiveUsers: number;
    totalReleaseDownloads: number;
    optedInNotifications: number;
  };
  languageBreakdown: Record<string, number>;
  versionBreakdown: Record<string, number>;
  dailySeries: Array<{
    date: string;
    activeUsers: number;
    installs: number;
    sessions: number;
    calculations: number;
    downloads: number;
    errors: number;
  }>;
}

interface ReleaseItem {
  id: string;
  version: string;
  buildNumber: number;
  originalName: string;
  fileType: 'apk' | 'zip';
  kind?: 'source' | 'client';
  verifiedIntegrity?: boolean;
  sizeBytes: number;
  sha256: string;
  changelog: string;
  mandatory: boolean;
  active: boolean;
  downloadCount: number;
  uploadedAt: string;
}

interface ClientRecord {
  clientId: string;
  firstSeen: number;
  lastSeen: number;
  sessionCount: number;
  installRecorded: boolean;
  version: string;
  language: string;
  platform: string;
  notificationPermission: 'default' | 'granted' | 'denied';
  onlineAiAllowed: boolean;
  calcCount: number;
}

interface HealthInfo {
  uptimeSeconds: number;
  memoryRssMb: number;
  memoryHeapMb: number;
  activeOwnerSessions: number;
  hasPreviousRemoteConfig?: boolean;
  storageUsage?: {
    releasesBytes: number;
    backgroundsBytes: number;
    dbBytes: number;
    totalBytes: number;
  };
  errorLogs: Array<{ id: string; timestamp: string; source: string; message: string; clientId?: string }>;
  auditLogs: Array<{ id: string; timestamp: string; action: string; detail: string; ip: string }>;
}

interface OwnerDashboardViewProps {
  token: string;
  language: LanguageCode;
  remoteConfig: RemoteAppConfig;
  onConfigPublished: (cfg: RemoteAppConfig) => void;
  onExit: () => void;
}

type AdminSection =
  | 'overview'
  | 'releases'
  | 'display'
  | 'notifications'
  | 'features'
  | 'clients'
  | 'security';

export function OwnerDashboardView({
  token,
  language,
  remoteConfig,
  onConfigPublished,
  onExit,
}: OwnerDashboardViewProps) {
  const isFa = language === 'fa' || language === 'ar';
  const [section, setSection] = useState<AdminSection>('overview');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [releases, setReleases] = useState<ReleaseItem[]>([]);
  const [notifications, setNotifications] = useState<
    Array<AppAnnouncement & { deliveredCount?: number; openedCount?: number }>
  >([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [clientFilter, setClientFilter] = useState('');
  const [health, setHealth] = useState<HealthInfo | null>(null);

  // Release form state
  const [relVersion, setRelVersion] = useState('2.1.0');
  const [relBuild, setRelBuild] = useState('210');
  const [relChangelog, setRelChangelog] = useState('');
  const [relMandatory, setRelMandatory] = useState(false);
  const [relActivate, setRelActivate] = useState(false);
  const [relFile, setRelFile] = useState<{ name: string; base64: string } | null>(null);
  const [uploadingRelease, setUploadingRelease] = useState(false);
  const [buildingSourceZip, setBuildingSourceZip] = useState(false);

  // Remote config draft state
  const [bgDraft, setBgDraft] = useState<DisplayBackgroundConfig>(remoteConfig.displayBackground);
  const [featuresDraft, setFeaturesDraft] = useState(remoteConfig.features);
  const [welcomeDraft, setWelcomeDraft] = useState(remoteConfig.welcomeMessage);
  const [bannerDraft, setBannerDraft] = useState(remoteConfig.bannerMessage);
  const [maintDraft, setMaintDraft] = useState(remoteConfig.maintenanceNotice);
  const [helpDraft, setHelpDraft] = useState(remoteConfig.helpTextOverride);

  // Notification form state
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [notifLink, setNotifLink] = useState('');
  const [notifAudience, setNotifAudience] = useState<'all' | 'active' | 'version' | 'language'>('all');
  const [notifTargetVal, setNotifTargetVal] = useState('');
  const [notifSchedule, setNotifSchedule] = useState('');

  // Password change form
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');

  useEffect(() => {
    setBgDraft(remoteConfig.displayBackground);
    setFeaturesDraft(remoteConfig.features);
    setWelcomeDraft(remoteConfig.welcomeMessage);
    setBannerDraft(remoteConfig.bannerMessage);
    setMaintDraft(remoteConfig.maintenanceNotice);
    setHelpDraft(remoteConfig.helpTextOverride);
  }, [remoteConfig]);

  const authFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      const targetUrl = url.startsWith('/') ? apiUrl(url) : url;
      const res = await fetch(targetUrl, {
        ...init,
        headers: {
          ...(init?.headers ?? {}),
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.status === 401) {
        onExit();
        throw new Error('Session expired');
      }
      return res;
    },
    [onExit, token]
  );

  const loadAll = useCallback(async () => {
    try {
      const [aRes, rRes, nRes, cRes, hRes] = await Promise.all([
        authFetch('/api/owner/analytics'),
        authFetch('/api/owner/releases'),
        authFetch('/api/owner/notifications'),
        authFetch('/api/owner/clients'),
        authFetch('/api/owner/health'),
      ]);
      if (aRes.ok) setAnalytics((await aRes.json()) as AnalyticsSummary);
      if (rRes.ok) setReleases(((await rRes.json()) as { releases: ReleaseItem[] }).releases);
      if (nRes.ok)
        setNotifications(
          ((await nRes.json()) as { notifications: Array<AppAnnouncement & { deliveredCount?: number }> })
            .notifications
        );
      if (cRes.ok) setClients(((await cRes.json()) as { clients: ClientRecord[] }).clients);
      if (hRes.ok) setHealth((await hRes.json()) as HealthInfo);
    } catch {
      // handled in authFetch
    }
  }, [authFetch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
  };

  const showError = (msg: string) => {
    setStatusMsg(null);
    setErrorMsg(msg);
  };

  const handleReleaseFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setRelFile({ name: file.name, base64: String(reader.result || '') });
    };
    reader.readAsDataURL(file);
  };

  const handleUploadRelease = async (e: FormEvent) => {
    e.preventDefault();
    if (!relFile) {
      showError(isFa ? 'ابتدا فایل ZIP یا APK را انتخاب کنید.' : 'Select a ZIP or APK file first.');
      return;
    }
    setUploadingRelease(true);
    try {
      const res = await authFetch('/api/owner/releases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: relVersion,
          buildNumber: Number(relBuild),
          originalName: relFile.name,
          base64Data: relFile.base64,
          changelog: relChangelog,
          mandatory: relMandatory,
          activateImmediately: relActivate,
        }),
      });
      const data = (await res.json()) as { release?: ReleaseItem; error?: string };
      if (!res.ok) {
        showError(data.error || 'Upload failed');
        return;
      }
      setRelFile(null);
      setRelChangelog('');
      await loadAll();
      showToast(isFa ? 'نسخه جدید با موفقیت ثبت شد.' : 'Release uploaded.');
    } finally {
      setUploadingRelease(false);
    }
  };

  const handleToggleRelease = async (id: string, patch: { active?: boolean; mandatory?: boolean }) => {
    const res = await authFetch(`/api/owner/releases/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = (await res.json()) as { error?: string };
    if (res.ok) {
      await loadAll();
      showToast(isFa ? 'وضعیت نسخه به‌روزرسانی شد.' : 'Release updated.');
    } else {
      showError(data.error || 'Failed to update release');
    }
  };

  const handleBuildProjectZip = async () => {
    setBuildingSourceZip(true);
    try {
      const res = await authFetch('/api/owner/zip/build-project', { method: 'POST' });
      const data = (await res.json()) as { release?: ReleaseItem; fileCount?: number; error?: string };
      if (!res.ok || !data.release) {
        showError(data.error || 'Failed to build project ZIP');
        return;
      }
      await loadAll();
      showToast(
        isFa
          ? `فایل ZIP جدید پروژه با ${data.fileCount ?? 0} فایل ساخته شد.`
          : `Fresh project ZIP generated (${data.fileCount ?? 0} files).`
      );
    } finally {
      setBuildingSourceZip(false);
    }
  };

  const handleAuthenticatedDownload = async (rel: ReleaseItem) => {
    try {
      const res = await authFetch(`/api/owner/releases/${encodeURIComponent(rel.id)}/download`);
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        showError(data.error || 'Archive download failed');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = rel.originalName;
      a.click();
      URL.revokeObjectURL(url);
      await loadAll();
    } catch {
      showError(isFa ? 'خطا در دانلود فایل.' : 'Download failed.');
    }
  };

  const handleUploadBgImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const res = await authFetch('/api/owner/background-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base64Data: String(reader.result || ''),
          originalName: file.name,
        }),
      });
      const data = (await res.json()) as { imageUrl?: string; error?: string };
      if (!res.ok || !data.imageUrl) {
        showError(data.error || 'Failed to upload image');
        return;
      }
      setBgDraft((prev) => ({ ...prev, imageUrl: data.imageUrl! }));
      showToast(isFa ? 'تصویر آپلود شد؛ برای اعمال سراسری دکمه انتشار را بزنید.' : 'Image uploaded. Click Publish to apply.');
    };
    reader.readAsDataURL(file);
  };

  const handlePublishConfig = async () => {
    const res = await authFetch('/api/owner/remote-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayBackground: bgDraft,
        features: featuresDraft,
        welcomeMessage: welcomeDraft,
        bannerMessage: bannerDraft,
        maintenanceNotice: maintDraft,
        helpTextOverride: helpDraft,
      }),
    });
    const data = (await res.json()) as { config?: RemoteAppConfig; error?: string };
    if (!res.ok || !data.config) {
      showError(data.error || 'Publish failed');
      return;
    }
    onConfigPublished(data.config);
    await loadAll();
    showToast(isFa ? `تنظیمات نسخه ${data.config.configVersion} منتشر شد.` : `Config v${data.config.configVersion} published.`);
  };

  const handleRollbackConfig = async () => {
    const res = await authFetch('/api/owner/remote-config/rollback', { method: 'POST' });
    const data = (await res.json()) as { config?: RemoteAppConfig; error?: string };
    if (!res.ok || !data.config) {
      showError(data.error || 'Rollback unavailable');
      return;
    }
    onConfigPublished(data.config);
    await loadAll();
    showToast(
      isFa
        ? `تنظیمات به پیکربندی قبلی بازگردانده شد (نسخه ${data.config.configVersion}).`
        : `Rolled back to config v${data.config.configVersion}.`
    );
  };

  const handleCreateNotification = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/owner/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: notifTitle,
        message: notifMsg,
        linkUrl: notifLink || undefined,
        targetAudience: notifAudience,
        targetValue: notifTargetVal || undefined,
        scheduledAt: notifSchedule ? new Date(notifSchedule).toISOString() : undefined,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showError(data.error || 'Failed to create notification');
      return;
    }
    setNotifTitle('');
    setNotifMsg('');
    setNotifLink('');
    setNotifSchedule('');
    await loadAll();
    showToast(isFa ? 'اعلان در سیستم ثبت شد.' : 'Notification queued.');
  };

  const handleCancelNotification = async (id: string) => {
    const res = await authFetch(`/api/owner/notifications/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await loadAll();
      showToast(isFa ? 'اعلان لغو شد.' : 'Notification cancelled.');
    }
  };

  const handleToggleClientAi = async (clientId: string, allow: boolean) => {
    const res = await authFetch(`/api/owner/clients/${encodeURIComponent(clientId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ onlineAiAllowed: allow }),
    });
    if (res.ok) {
      await loadAll();
      showToast(isFa ? 'دسترسی هوش مصنوعی کاربر تغییر کرد.' : 'Client AI access updated.');
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/owner/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: currPass, newPassword: newPass }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showError(data.error || 'Password change failed');
      return;
    }
    setCurrPass('');
    setNewPass('');
    showToast(isFa ? 'رمز عبور با موفقیت تغییر یافت.' : 'Owner password updated.');
  };

  const handleRevokeAllSessions = async () => {
    const res = await authFetch('/api/owner/logout-all', { method: 'POST' });
    if (res.ok) {
      onExit();
    }
  };

  const handleLogout = async () => {
    await authFetch('/api/owner/logout', { method: 'POST' }).catch(() => undefined);
    onExit();
  };

  const handleDownloadBackup = async () => {
    const res = await authFetch('/api/owner/backup');
    if (!res.ok) return;
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calculator-owner-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreBackup = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const res = await authFetch('/api/owner/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parsed),
        });
        const data = (await res.json()) as { error?: string };
        if (!res.ok) {
          showError(data.error || 'Restore failed');
          return;
        }
        await loadAll();
        showToast(isFa ? 'نسخه پشتیبان بازیابی شد.' : 'Backup restored.');
      } catch {
        showError(isFa ? 'فایل JSON نامعتبر است.' : 'Invalid JSON backup file.');
      }
    };
    reader.readAsText(file);
  };

  const sections: Array<{ id: AdminSection; label: string; icon: typeof BarChart3 }> = [
    { id: 'overview', label: isFa ? 'آمار واقعی' : 'Analytics', icon: BarChart3 },
    { id: 'releases', label: isFa ? 'نسخه‌ها و ZIP/APK' : 'Releases', icon: PackagePlus },
    { id: 'display', label: isFa ? 'پس‌زمینه نمایشگر' : 'Display Art', icon: ImageIcon },
    { id: 'notifications', label: isFa ? 'مرکز اعلان‌ها' : 'Notifications', icon: Bell },
    { id: 'features', label: isFa ? 'قابلیت‌ها و بنر' : 'Features', icon: Sliders },
    { id: 'clients', label: isFa ? 'دستگاه‌ها' : 'Clients', icon: Users },
    { id: 'security', label: isFa ? 'امنیت و پشتیبان' : 'Security', icon: KeyRound },
  ];

  const maxDailySessions = Math.max(
    1,
    ...(analytics?.dailySeries.map((d) => Math.max(d.sessions, d.activeUsers, d.calculations)) ?? [1])
  );

  const filteredClients = clients.filter(
    (c) =>
      !clientFilter.trim() ||
      c.clientId.toLowerCase().includes(clientFilter.toLowerCase()) ||
      c.language.toLowerCase().includes(clientFilter.toLowerCase()) ||
      c.version.toLowerCase().includes(clientFilter.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Top Owner Console Header */}
      <div className="rounded-3xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isFa ? 'پنل مدیریت مالک سیستم (Reza)' : 'Owner Administration Console (Reza)'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isFa
              ? `پیکربندی آنلاین نسخه ${remoteConfig.configVersion} • آخرین انتشار: ${new Date(remoteConfig.updatedAt).toLocaleString('fa-IR')}`
              : `Remote Config v${remoteConfig.configVersion} • Updated ${new Date(remoteConfig.updatedAt).toLocaleString()}`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium hover:border-blue-500/40"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{isFa ? 'بروزرسانی' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isFa ? 'خروج امن' : 'Sign Out'}</span>
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {sections.map((s) => {
          const Icon = s.icon;
          const active = section === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSection(s.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                active
                  ? 'bg-blue-600 text-white border-blue-500'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-blue-500/40'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{s.label}</span>
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-emerald-950/80 border border-emerald-500/40 px-4 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl bg-rose-950/80 border border-rose-500/40 px-4 py-2.5 text-xs text-rose-200 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 1. OVERVIEW & ANALYTICS */}
      {section === 'overview' && analytics && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: isFa ? 'کاربران آنلاین (۵ دقیقه)' : 'Online Now', value: analytics.totals.onlineUsers },
              { label: isFa ? 'فعال روزانه (DAU)' : 'Daily Active', value: analytics.totals.dailyActiveUsers },
              { label: isFa ? 'فعال هفتگی (WAU)' : 'Weekly Active', value: analytics.totals.weeklyActiveUsers },
              { label: isFa ? 'فعال ماهانه (MAU)' : 'Monthly Active', value: analytics.totals.monthlyActiveUsers },
              { label: isFa ? 'کل نصب‌ها' : 'Total Installs', value: analytics.totals.totalInstalls },
              { label: isFa ? 'کل نشست‌ها' : 'Total Sessions', value: analytics.totals.totalSessions },
              { label: isFa ? 'کل محاسبات ثبت‌شده' : 'Calculations', value: analytics.totals.totalCalculations },
              { label: isFa ? 'دانلود پکیج‌ها' : 'Package Downloads', value: analytics.totals.totalReleaseDownloads },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 p-4"
              >
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{stat.label}</div>
                <div className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 p-5">
              <h3 className="text-sm font-bold mb-3">
                {isFa ? 'نمودار فعالیت روزانه واقعی سرور' : 'Real Server Daily Telemetry Chart'}
              </h3>
              {analytics.dailySeries.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  {isFa ? 'هنوز داده روزانه‌ای ثبت نشده است.' : 'No telemetry days recorded yet.'}
                </p>
              ) : (
                <div className="overflow-x-auto" dir="ltr">
                  <svg
                    viewBox={`0 0 ${Math.max(360, analytics.dailySeries.length * 46)} 170`}
                    className="w-full h-44"
                  >
                    {analytics.dailySeries.map((d, idx) => {
                      const x = idx * 46 + 10;
                      const hSess = Math.max(4, (d.sessions / maxDailySessions) * 110);
                      const hActive = Math.max(4, (d.activeUsers / maxDailySessions) * 110);
                      return (
                        <g key={d.date}>
                          <rect x={x} y={130 - hSess} width={12} height={hSess} rx={3} fill="#2563eb" />
                          <rect x={x + 15} y={130 - hActive} width={12} height={hActive} rx={3} fill="#10b981" />
                          <text x={x + 13} y={150} textAnchor="middle" fontSize="9" fill="#94a3b8">
                            {d.date.slice(5)}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                  <div className="flex items-center gap-4 text-[11px] text-slate-400 mt-1">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-blue-600" /> Sessions
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Active Users
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold mb-2">
                  {isFa ? 'تفکیک زبان دستگاه‌ها' : 'Device Languages'}
                </h3>
                <div className="space-y-1.5 text-xs">
                  {Object.entries(analytics.languageBreakdown).map(([lang, count]) => (
                    <div key={lang} className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span className="uppercase font-mono">{lang}</span>
                      <span className="font-semibold tabular-nums">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                <h3 className="text-sm font-bold mb-2">
                  {isFa ? 'تفکیک نسخه برنامه' : 'App Versions'}
                </h3>
                <div className="space-y-1.5 text-xs">
                  {Object.entries(analytics.versionBreakdown).map(([ver, count]) => (
                    <div key={ver} className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span className="font-mono">v{ver}</span>
                      <span className="font-semibold tabular-nums">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. PROJECT SOURCE ZIP & CLIENT RELEASE MANAGER */}
      {section === 'releases' && (() => {
        const sourceArchives = releases.filter((r) => r.kind === 'source');
        const clientReleases = releases.filter((r) => r.kind !== 'source');
        const latestSource = sourceArchives[0];
        return (
          <div className="space-y-5">
            {/* Project Source ZIP Banner Card */}
            <div className="rounded-3xl bg-gradient-to-br from-blue-950/60 via-[#0B142A] to-indigo-950/60 border border-blue-500/40 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <PackagePlus className="w-5 h-5 text-sky-400" />
                  <span>
                    {isFa
                      ? 'بسته سورس کامل پروژه (ZIP آماده توسعه و بیلد APK)'
                      : 'Complete Project Source Archive (Clean & Secret-Free ZIP)'}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isFa
                    ? 'تمام سورس کلاینت، سرور، دارایی‌های گرافیکی، مستندات بیلد اندروید و فایل‌های پیکربندی (بدون رمزها و .env) آماده دانلود است.'
                    : 'Includes all frontend, server, visual assets, PWA manifest, and Android packaging guide with .env and runtime secrets excluded.'}
                </p>
                {latestSource && (
                  <div className="text-[11px] font-mono text-sky-300 pt-1" dir="ltr">
                    {latestSource.originalName} • {(latestSource.sizeBytes / 1024).toFixed(1)} KB • SHA256:{' '}
                    {latestSource.sha256.slice(0, 18)}... • {latestSource.downloadCount} downloads
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {latestSource && (
                  <button
                    type="button"
                    onClick={() => handleAuthenticatedDownload(latestSource)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md"
                  >
                    <Download className="w-4 h-4" />
                    <span>{isFa ? 'دانلود سورس کامل پروژه (ZIP)' : 'Download Source ZIP'}</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={buildingSourceZip}
                  onClick={handleBuildProjectZip}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${buildingSourceZip ? 'animate-spin' : ''}`} />
                  <span>
                    {buildingSourceZip
                      ? '...'
                      : isFa
                        ? 'ساخت ZIP جدید از پروژه'
                        : 'Build Fresh Project ZIP'}
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <form
                onSubmit={handleUploadRelease}
                className="rounded-2xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 p-5 space-y-3"
              >
                <h3 className="text-sm font-bold">
                  {isFa ? 'آپلود بسته انتشار کلاینت (ZIP / APK)' : 'Upload Client Release (ZIP / APK)'}
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isFa ? 'شماره نسخه' : 'Version'}
                    </label>
                    <input
                      type="text"
                      value={relVersion}
                      onChange={(e) => setRelVersion(e.target.value)}
                      dir="ltr"
                      className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isFa ? 'کد بیلد' : 'Build #'}
                    </label>
                    <input
                      type="number"
                      value={relBuild}
                      onChange={(e) => setRelBuild(e.target.value)}
                      dir="ltr"
                      className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isFa ? 'فایل بسته (.zip یا .apk)' : 'Package File (.zip / .apk)'}
                  </label>
                  <input
                    type="file"
                    accept=".zip,.apk,application/zip,application/vnd.android.package-archive"
                    onChange={handleReleaseFile}
                    className="w-full text-xs text-slate-400 file:me-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white"
                  />
                  {relFile && (
                    <div className="text-[11px] text-emerald-400 mt-1 truncate">{relFile.name}</div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isFa ? 'توضیحات تغییرات' : 'Changelog'}
                  </label>
                  <textarea
                    rows={3}
                    value={relChangelog}
                    onChange={(e) => setRelChangelog(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={relMandatory}
                    onChange={(e) => setRelMandatory(e.target.checked)}
                  />
                  <span>{isFa ? 'بروزرسانی اجباری' : 'Mandatory update'}</span>
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={relActivate}
                    onChange={(e) => setRelActivate(e.target.checked)}
                  />
                  <span>
                    {isFa
                      ? 'انتشار عمومی فوری (پیشنهاد: ابتدا بررسی SHA-256 سپس فعال‌سازی)'
                      : 'Publish to clients immediately'}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={uploadingRelease}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                >
                  <Upload className="w-4 h-4" />
                  <span>{uploadingRelease ? '...' : isFa ? 'ثبت و بررسی سلامت بسته' : 'Upload & Verify'}</span>
                </button>
              </form>

              <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold mb-2.5">
                    {isFa ? 'نسخه‌های کلاینت و بازگشت (Rollback)' : 'Client Releases & Rollback'}
                  </h3>
                  {clientReleases.length === 0 ? (
                    <div className="text-xs text-slate-400 py-6 text-center border border-dashed border-slate-700/70 rounded-xl">
                      {isFa
                        ? 'هنوز بسته کلاینت (APK/ZIP) آپلود نشده است.'
                        : 'No client release packages uploaded yet.'}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {clientReleases.map((rel) => (
                        <div
                          key={rel.id}
                          className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                            rel.active
                              ? 'border-emerald-500/50 bg-emerald-950/20'
                              : 'border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                              <span>
                                v{rel.version} (Build {rel.buildNumber})
                              </span>
                              <span className="uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                                {rel.fileType}
                              </span>
                              {rel.verifiedIntegrity !== false && (
                                <span className="text-[10px] text-emerald-400 font-semibold">
                                  SHA-256 Verified
                                </span>
                              )}
                              {rel.active && (
                                <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px]">
                                  {isFa ? 'منتشر شده' : 'Published'}
                                </span>
                              )}
                              {rel.mandatory && (
                                <span className="px-2 py-0.5 rounded bg-amber-600 text-white text-[10px]">
                                  {isFa ? 'اجباری' : 'Mandatory'}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono truncate" dir="ltr">
                              SHA256: {rel.sha256.slice(0, 20)}... • {(rel.sizeBytes / 1024).toFixed(1)} KB •{' '}
                              {rel.downloadCount} downloads
                            </div>
                            {rel.changelog && (
                              <p className="text-xs text-slate-500 dark:text-slate-300">{rel.changelog}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleAuthenticatedDownload(rel)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[11px]"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{isFa ? 'دانلود' : 'Download'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleRelease(rel.id, { active: !rel.active })}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px]"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>
                                {rel.active
                                  ? isFa
                                    ? 'توقف انتشار'
                                    : 'Unpublish'
                                  : isFa
                                    ? 'انتشار / بازگشت'
                                    : 'Publish / Rollback'}
                              </span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {sourceArchives.length > 0 && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <h4 className="text-xs font-bold text-slate-400">
                      {isFa ? 'آرشیوهای سورس پروژه (فقط دانلود مالک)' : 'Source Snapshots (Owner Only)'}
                    </h4>
                    <div className="space-y-2">
                      {sourceArchives.slice(0, 5).map((src) => (
                        <div
                          key={src.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate" dir="ltr">
                              {src.originalName}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {(src.sizeBytes / 1024).toFixed(1)} KB • SHA256: {src.sha256.slice(0, 14)}...
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAuthenticatedDownload(src)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{isFa ? 'دانلود ZIP' : 'Download ZIP'}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 3. CALCULATOR DISPLAY BACKGROUND STUDIO */}
      {section === 'display' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h3 className="text-sm font-bold">
              {isFa
                ? 'مدیریت پس‌زمینه نمایشگر ماشین‌حساب (انتشار زنده برای تمام کاربران)'
                : 'Global Calculator Display Background'}
            </h3>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">
                {isFa ? 'آپلود تصویر پس‌زمینه جدید (PNG / JPG / WEBP)' : 'Upload Display Image'}
              </label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadBgImage}
                className="w-full text-xs text-slate-400 file:me-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-600 file:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  {isFa ? 'رنگ پایه نمایشگر' : 'Base Color'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={bgDraft.bgColor}
                    onChange={(e) => setBgDraft((p) => ({ ...p, bgColor: e.target.value }))}
                    className="h-9 w-12 rounded cursor-pointer bg-transparent"
                  />
                  <input
                    type="text"
                    value={bgDraft.bgColor}
                    onChange={(e) => setBgDraft((p) => ({ ...p, bgColor: e.target.value }))}
                    dir="ltr"
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  {isFa ? `شفافیت تصویر (${Math.round(bgDraft.opacity * 100)}%)` : `Opacity (${Math.round(bgDraft.opacity * 100)}%)`}
                </label>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={bgDraft.opacity}
                  onChange={(e) =>
                    setBgDraft((p) => ({ ...p, opacity: Number(e.target.value) }))
                  }
                  className="w-full mt-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  {isFa ? 'حالت نمایش (Fit)' : 'Image Fit'}
                </label>
                <select
                  value={bgDraft.fit}
                  onChange={(e) =>
                    setBgDraft((p) => ({ ...p, fit: e.target.value as 'cover' | 'contain' | 'fill' }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                >
                  <option value="cover">Cover</option>
                  <option value="contain">Contain</option>
                  <option value="fill">Fill</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  {isFa ? 'موقعیت (Position)' : 'Position'}
                </label>
                <select
                  value={bgDraft.position}
                  onChange={(e) => setBgDraft((p) => ({ ...p, position: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                >
                  <option value="center">Center</option>
                  <option value="top">Top</option>
                  <option value="bottom">Bottom</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  setBgDraft({
                    imageUrl: null,
                    bgColor: '#050811',
                    opacity: 0.9,
                    fit: 'cover',
                    position: 'center',
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs"
              >
                {isFa ? 'بازگشت به پیش‌فرض' : 'Reset Default'}
              </button>
              {health?.hasPreviousRemoteConfig && (
                <button
                  type="button"
                  onClick={handleRollbackConfig}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isFa ? 'بازگشت به نسخه قبلی' : 'Rollback'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handlePublishConfig}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
              >
                <Save className="w-4 h-4" />
                <span>{isFa ? 'انتشار سراسری پس‌زمینه' : 'Publish Display Background'}</span>
              </button>
            </div>
          </div>

          {/* Live Preview */}
          <div className="rounded-2xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="text-sm font-bold">
              {isFa ? 'پیش‌نمایش زنده کادر نمایشگر ماشین‌حساب' : 'Live Calculator Display Preview'}
            </h3>
            <div
              className="relative overflow-hidden rounded-3xl border border-slate-700/80 min-h-[210px] p-5 flex flex-col justify-end"
              style={{ backgroundColor: bgDraft.bgColor || '#050C1B' }}
            >
              {bgDraft.imageUrl && (
                <img
                  src={bgDraft.imageUrl}
                  alt="Display background preview"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  style={{
                    opacity: bgDraft.opacity,
                    objectFit: bgDraft.fit,
                    objectPosition: bgDraft.position,
                  }}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#050C1B]/90 via-[#050C1B]/45 to-transparent" />
              <div className="relative z-10 text-end" dir="ltr">
                <div className="text-lg text-slate-200 font-mono">sin(30) + 12 × 8</div>
                <div className="text-4xl font-bold text-white tabular-nums mt-1">= 96.5</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. NOTIFICATIONS CENTER */}
      {section === 'notifications' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleCreateNotification}
            className="rounded-2xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 p-5 space-y-3"
          >
            <h3 className="text-sm font-bold">
              {isFa ? 'ارسال / زمان‌بندی اعلان سراسری' : 'Send / Schedule Notification'}
            </h3>
            <input
              type="text"
              placeholder={isFa ? 'عنوان اعلان' : 'Notification title'}
              value={notifTitle}
              onChange={(e) => setNotifTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
            />
            <textarea
              rows={3}
              placeholder={isFa ? 'متن پیام...' : 'Message text...'}
              value={notifMsg}
              onChange={(e) => setNotifMsg(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
            />
            <input
              type="url"
              placeholder={isFa ? 'لینک اختیاری (https://...)' : 'Optional URL (https://...)'}
              value={notifLink}
              onChange={(e) => setNotifLink(e.target.value)}
              dir="ltr"
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={notifAudience}
                onChange={(e) =>
                  setNotifAudience(e.target.value as 'all' | 'active' | 'version' | 'language')
                }
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
              >
                <option value="all">{isFa ? 'همه کاربران' : 'All Users'}</option>
                <option value="active">{isFa ? 'کاربران فعال ۲۴ ساعت' : 'Active 24h'}</option>
                <option value="language">{isFa ? 'بر اساس زبان' : 'By Language'}</option>
                <option value="version">{isFa ? 'بر اساس نسخه' : 'By Version'}</option>
              </select>
              {(notifAudience === 'language' || notifAudience === 'version') && (
                <input
                  type="text"
                  placeholder={notifAudience === 'language' ? 'fa / en' : '2.0.0'}
                  value={notifTargetVal}
                  onChange={(e) => setNotifTargetVal(e.target.value)}
                  dir="ltr"
                  className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                />
              )}
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                {isFa ? 'زمان ارسال (خالی = ارسال فوری)' : 'Schedule Time (empty = immediate)'}
              </label>
              <input
                type="datetime-local"
                value={notifSchedule}
                onChange={(e) => setNotifSchedule(e.target.value)}
                dir="ltr"
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              {isFa ? 'ثبت و ارسال اعلان' : 'Dispatch Notification'}
            </button>
          </form>

          <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="text-sm font-bold">
              {isFa
                ? `اعلان‌های ارسال‌شده و زمان‌بندی‌شده (کاربران دارای مجوز اعلان: ${analytics?.totals.optedInNotifications ?? 0})`
                : `Notification History (Opted-in devices: ${analytics?.totals.optedInNotifications ?? 0})`}
            </h3>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                {isFa ? 'اعلانی ثبت نشده است.' : 'No notifications sent yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-bold">
                        <span>{n.title}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                          {n.status}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {n.targetAudience}
                          {n.targetValue ? `: ${n.targetValue}` : ''}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-300">{n.message}</p>
                      <div className="text-[11px] text-slate-400">
                        {isFa
                          ? `تحویل کلاینت: ${n.deliveredCount ?? 0} • بازشده: ${n.openedCount ?? 0} • واجد شرایط مرورگر: ${n.eligibleOptedInCount}`
                          : `Delivered: ${n.deliveredCount ?? 0} • Opened: ${n.openedCount ?? 0} • Opted-in: ${n.eligibleOptedInCount}`}
                      </div>
                    </div>
                    {n.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => handleCancelNotification(n.id)}
                        className="p-2 rounded-lg text-rose-400 hover:bg-rose-950/40"
                        aria-label="Cancel notification"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. REMOTE FEATURE FLAGS & BANNERS */}
      {section === 'features' && (
        <div className="rounded-2xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="text-sm font-bold">
            {isFa ? 'مدیریت ماژول‌ها، پیام خوش‌آمد و وضعیت نگهداری' : 'Feature Flags & Remote Messaging'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { key: 'aiEnabled' as const, label: isFa ? 'هوش مصنوعی حل مسائل فعال باشد' : 'Enable Online Math AI' },
              { key: 'graphing3DEnabled' as const, label: isFa ? 'رسم سطوح سه‌بعدی فعال باشد' : 'Enable 3D Graphing' },
              { key: 'currencyOnlineEnabled' as const, label: isFa ? 'نرخ ارز آنلاین فعال باشد' : 'Enable Live Currency Rates' },
              { key: 'experimentalLabEnabled' as const, label: isFa ? 'آزمایشگاه جبر و حساب دیفرانسیل فعال باشد' : 'Enable Math Lab' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium cursor-pointer"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={featuresDraft[item.key]}
                  onChange={(e) =>
                    setFeaturesDraft((prev) => ({ ...prev, [item.key]: e.target.checked }))
                  }
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                {isFa ? 'بنر اطلاع‌رسانی بالای برنامه' : 'Top Banner Message'}
              </label>
              <input
                type="text"
                value={bannerDraft}
                onChange={(e) => setBannerDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                {isFa ? 'اعلامیه تعمیرات / نگهداری' : 'Maintenance Notice'}
              </label>
              <input
                type="text"
                value={maintDraft}
                onChange={(e) => setMaintDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                {isFa ? 'پیام خوش‌آمدگویی' : 'Welcome Message'}
              </label>
              <input
                type="text"
                value={welcomeDraft}
                onChange={(e) => setWelcomeDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                {isFa ? 'متن راهنمای سفارشی' : 'Help Text Override'}
              </label>
              <input
                type="text"
                value={helpDraft}
                onChange={(e) => setHelpDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handlePublishConfig}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              <Save className="w-4 h-4" />
              <span>{isFa ? 'ذخیره و انتشار تنظیمات' : 'Publish Feature Config'}</span>
            </button>
            {health?.hasPreviousRemoteConfig && (
              <button
                type="button"
                onClick={handleRollbackConfig}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isFa ? 'بازگشت به تنظیمات قبلی' : 'Rollback Config'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 6. CLIENTS */}
      {section === 'clients' && (
        <div className="rounded-2xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold">
              {isFa ? `دستگاه‌های متصل (${clients.length})` : `Tracked Devices (${clients.length})`}
            </h3>
            <input
              type="text"
              placeholder={isFa ? 'جستجو شناسه، زبان یا نسخه...' : 'Filter ID, language, version...'}
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                  <th className="py-2 text-start">Client ID</th>
                  <th className="py-2 text-start">Lang / Ver</th>
                  <th className="py-2 text-start">Sessions / Calcs</th>
                  <th className="py-2 text-start">Push</th>
                  <th className="py-2 text-end">Online AI</th>
                </tr>
              </thead>
              <tbody>
                {filteredClients.map((c) => (
                  <tr key={c.clientId} className="border-b border-slate-200/50 dark:border-slate-800/50">
                    <td className="py-2 font-mono">{c.clientId.slice(0, 14)}</td>
                    <td className="py-2">
                      {c.language.toUpperCase()} / v{c.version}
                    </td>
                    <td className="py-2 tabular-nums">
                      {c.sessionCount} / {c.calcCount}
                    </td>
                    <td className="py-2">{c.notificationPermission}</td>
                    <td className="py-2 text-end">
                      <button
                        type="button"
                        onClick={() => handleToggleClientAi(c.clientId, !c.onlineAiAllowed)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                          c.onlineAiAllowed
                            ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40'
                            : 'bg-rose-600/20 text-rose-400 border border-rose-500/40'
                        }`}
                      >
                        {c.onlineAiAllowed ? 'Allowed' : 'Blocked'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. SECURITY, HEALTH & BACKUP */}
      {section === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-500" />
              <span>{isFa ? 'سلامت سرور و نشست‌های فعال' : 'System Health & Sessions'}</span>
            </h3>
            {health && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900">
                    Uptime: <strong className="tabular-nums">{health.uptimeSeconds}s</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900">
                    Memory RSS: <strong className="tabular-nums">{health.memoryRssMb} MB</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900">
                    Heap Used: <strong className="tabular-nums">{health.memoryHeapMb} MB</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900">
                    Owner Sessions: <strong className="tabular-nums">{health.activeOwnerSessions}</strong>
                  </div>
                </div>
                {health.storageUsage && (
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-900 text-xs flex flex-wrap justify-between gap-2">
                    <span>
                      {isFa ? 'فضای ذخیره‌سازی سرور:' : 'Server Storage:'}{' '}
                      <strong>{(health.storageUsage.totalBytes / 1024).toFixed(1)} KB</strong>
                    </span>
                    <span className="text-slate-400 font-mono text-[11px]" dir="ltr">
                      Releases: {(health.storageUsage.releasesBytes / 1024).toFixed(1)} KB • BG:{' '}
                      {(health.storageUsage.backgroundsBytes / 1024).toFixed(1)} KB • DB:{' '}
                      {(health.storageUsage.dbBytes / 1024).toFixed(1)} KB
                    </span>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleRevokeAllSessions}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
            >
              {isFa ? 'بستن همه نشست‌های فعال مالک' : 'Revoke All Active Sessions'}
            </button>

            <form onSubmit={handleChangePassword} className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-bold">
                {isFa ? 'تغییر رمز عبور مالک' : 'Change Owner Password'}
              </h4>
              <input
                type="password"
                placeholder={isFa ? 'رمز فعلی' : 'Current password'}
                value={currPass}
                onChange={(e) => setCurrPass(e.target.value)}
                dir="ltr"
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
              />
              <input
                type="password"
                placeholder={isFa ? 'رمز جدید (حداقل ۸ کاراکتر)' : 'New password (min 8 chars)'}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                dir="ltr"
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
              >
                {isFa ? 'ذخیره رمز جدید' : 'Update Password'}
              </button>
            </form>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#0B142A] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h3 className="text-sm font-bold">
              {isFa ? 'پشتیبان‌گیری و لاگ خطاها' : 'Backup, Restore & Error Logs'}
            </h3>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
              >
                <Download className="w-4 h-4" />
                <span>{isFa ? 'دانلود فایل پشتیبان JSON' : 'Export JSON Backup'}</span>
              </button>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>{isFa ? 'بازیابی از فایل JSON' : 'Restore JSON'}</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleRestoreBackup}
                  className="hidden"
                />
              </label>
            </div>

            <div className="space-y-1.5 max-h-60 overflow-y-auto text-[11px] font-mono" dir="ltr">
              {health?.auditLogs.slice(0, 12).map((log) => (
                <div key={log.id} className="p-2 rounded-lg bg-slate-100 dark:bg-slate-900">
                  <span className="text-blue-400">[{log.action}]</span> {log.detail} ({log.timestamp.slice(11, 19)})
                </div>
              ))}
              {health?.errorLogs.slice(0, 8).map((err) => (
                <div key={err.id} className="p-2 rounded-lg bg-rose-950/40 text-rose-200">
                  <span>[ERR:{err.source}]</span> {err.message}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
