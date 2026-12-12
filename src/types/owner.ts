export interface CalculatorBackgroundConfig {
  id: string;
  imageUrl: string | null;
  backgroundColor: string;
  opacity: number; // 0 to 1
  objectFit: 'cover' | 'contain' | 'fill';
  objectPosition: 'center' | 'top' | 'bottom';
  updatedAt: number;
  archivedImages: Array<{
    id: string;
    imageUrl: string;
    createdAt: number;
  }>;
}

export interface RemoteFeatureFlags {
  enableScientific: boolean;
  enableGraphing3D: boolean;
  enableMathAi: boolean;
  enableTools: boolean;
  enableExperimentalLab: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  homeMessage: string;
  promoBanner: string;
  introImageUrl: string;
  helpTextOverride: string;
}

export interface RemoteAppConfig {
  configVersion: number;
  updatedAt: number;
  currentAppVersion: string;
  minimumSupportedVersion: string;
  background: CalculatorBackgroundConfig;
  features: RemoteFeatureFlags;
}

export interface AppReleaseItem {
  id: string;
  versionNumber: string;
  versionName: string;
  releaseDate: number;
  fileSize: number;
  fileName: string;
  fileType: 'apk' | 'zip';
  changelog: string;
  status: 'published' | 'disabled' | 'archived';
  mandatory: boolean;
  downloadUrl: string;
  sha256: string;
  signatureStatus: 'verified-apk-signature' | 'unsigned-apk' | 'archive-zip';
  downloadsCount: number;
}

export interface DeviceRecord {
  deviceId: string;
  appVersion: string;
  language: string;
  platform: string;
  firstSeenAt: number;
  lastSeenAt: number;
  launches: number;
  pushOptIn: boolean;
  onlineAllowed: boolean;
  installSource: string;
  errorCount: number;
}

export interface TelemetryEventRecord {
  id: string;
  type:
    | 'download'
    | 'install'
    | 'first_run'
    | 'launch'
    | 'update'
    | 'error'
    | 'crash';
  deviceId: string;
  appVersion: string;
  language: string;
  source?: string;
  message?: string;
  durationMs?: number;
  timestamp: number;
}

export interface PushNotificationItem {
  id: string;
  title: string;
  body: string;
  imageUrl?: string;
  linkUrl?: string;
  targetGroup: 'all' | 'active' | 'version' | 'language' | 'returning';
  targetValue?: string;
  language: string;
  scheduledFor: number;
  createdAt: number;
  status: 'sent' | 'scheduled' | 'cancelled';
  deliveredCount: number;
  openedCount: number;
  deliveredDeviceIds: string[];
  openedDeviceIds: string[];
}

export interface AuditLogItem {
  id: string;
  action: string;
  actor: string;
  details: string;
  timestamp: number;
}

export interface OwnerDashboardSummary {
  metrics: {
    totalDownloads: number;
    totalInstalls: number;
    firstRuns: number;
    activeUsers: number;
    newUsers: number;
    onlineUsers: number;
    dailyUsers: number;
    weeklyUsers: number;
    monthlyUsers: number;
    totalLaunches: number;
    returningUsers: number;
    installedVersionsCount: number;
    updatesCount: number;
    errorCount: number;
    crashCount: number;
    registeredDevices: number;
    inactiveUsersEstimate: number;
    failedInstalls: number;
  };
  downloadsBySource: Array<{ source: string; count: number }>;
  versionBreakdown: Array<{ version: string; users: number; errors: number }>;
  series: Array<{
    label: string;
    downloads: number;
    installs: number;
    launches: number;
    errors: number;
  }>;
  health: {
    uptimeSeconds: number;
    memoryUsedMb: number;
    memoryTotalMb: number;
    avgApiLatencyMs: number;
    storageUsedKb: number;
    dbStatus: 'healthy';
    pushStatus: 'ready';
    latestReleaseVersion: string;
    slowOperations: Array<{ area: string; avgMs: number }>;
    alerts: Array<{ severity: 'warning' | 'critical'; message: string }>;
  };
}
