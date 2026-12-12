import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { AppAnnouncement, RemoteAppConfig } from '../src/types/calculator';
import { buildProjectSourceZip } from './zipBuilder';

export const OWNER_USERNAME = 'Reza';

export interface ClientRecord {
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

export interface ReleaseItem {
  id: string;
  version: string;
  buildNumber: number;
  filename: string;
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

export interface TelemetryDayBucket {
  date: string; // YYYY-MM-DD
  activeClientIds: string[];
  installs: number;
  sessions: number;
  calculations: number;
  downloads: number;
  errors: number;
}

export interface ErrorLogEntry {
  id: string;
  timestamp: string;
  source: 'client' | 'server' | 'ai';
  message: string;
  clientId?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: string;
  detail: string;
  ip: string;
}

interface SessionRecord {
  id: string;
  tokenHash: string;
  createdAt: number;
  expiresAt: number;
  ip: string;
  userAgent: string;
}

interface LoginAttemptBucket {
  failures: number;
  lockedUntil: number;
  lastAttemptAt: number;
}

export interface ServerDatabase {
  schemaVersion: number;
  ownerPasswordHash: string | null;
  sessions: SessionRecord[];
  loginAttempts: Record<string, LoginAttemptBucket>;
  clients: Record<string, ClientRecord>;
  telemetryDays: Record<string, TelemetryDayBucket>;
  releases: ReleaseItem[];
  remoteConfig: RemoteAppConfig;
  previousRemoteConfig: RemoteAppConfig | null;
  announcements: AppAnnouncement[];
  deliveredMap: Record<string, string[]>; // announcementId -> clientIds
  openedMap: Record<string, string[]>; // announcementId -> clientIds who clicked/opened
  errorLogs: ErrorLogEntry[];
  auditLogs: AuditLogEntry[];
}

export const DEFAULT_REMOTE_CONFIG: RemoteAppConfig = {
  configVersion: 1,
  updatedAt: new Date().toISOString(),
  displayBackground: {
    imageUrl: null,
    bgColor: '#050C1B',
    opacity: 0.9,
    fit: 'cover',
    position: 'center',
  },
  features: {
    aiEnabled: true,
    graphing3DEnabled: true,
    currencyOnlineEnabled: true,
    experimentalLabEnabled: true,
  },
  welcomeMessage: '',
  bannerMessage: '',
  maintenanceNotice: '',
  helpTextOverride: '',
};

export function createInitialDatabase(): ServerDatabase {
  return {
    schemaVersion: 1,
    ownerPasswordHash: null,
    sessions: [],
    loginAttempts: {},
    clients: {},
    telemetryDays: {},
    releases: [],
    remoteConfig: { ...DEFAULT_REMOTE_CONFIG, updatedAt: new Date().toISOString() },
    previousRemoteConfig: null,
    announcements: [],
    deliveredMap: {},
    openedMap: {},
    errorLogs: [],
    auditLogs: [],
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function isSafeHttpUrl(raw?: string | null): boolean {
  if (!raw || !raw.trim()) return true;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function resolveConfinedPath(baseDir: string, filename: string): string | null {
  const cleanName = path.basename(String(filename || '').trim());
  if (!cleanName || cleanName === '.' || cleanName === '..') return null;
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, cleanName);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return resolvedTarget;
}

export function validateZipMagic(buffer: Buffer): boolean {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07)
  );
}

export function detectImageMime(buffer: Buffer): 'image/png' | 'image/jpeg' | 'image/webp' | null {
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function getTodayKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

export class AppStore {
  readonly dataDir: string;
  readonly dbPath: string;
  readonly releasesDir: string;
  readonly backgroundsDir: string;
  private db: ServerDatabase;

  constructor(rootDir: string) {
    this.dataDir = path.resolve(rootDir, 'server_data');
    this.dbPath = path.resolve(this.dataDir, 'db.json');
    const storageRoot = path.resolve(rootDir, 'server_storage');
    this.releasesDir = path.resolve(storageRoot, 'releases');
    this.backgroundsDir = path.resolve(storageRoot, 'backgrounds');
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.mkdirSync(this.releasesDir, { recursive: true });
    fs.mkdirSync(this.backgroundsDir, { recursive: true });
    this.db = this.loadFromDisk();
  }

  private loadFromDisk(): ServerDatabase {
    if (!fs.existsSync(this.dbPath)) {
      const initial = createInitialDatabase();
      this.writeAtomic(initial);
      return initial;
    }
    try {
      const raw = fs.readFileSync(this.dbPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<ServerDatabase>;
      const base = createInitialDatabase();
      return {
        ...base,
        ...parsed,
        remoteConfig: {
          ...base.remoteConfig,
          ...(parsed.remoteConfig ?? {}),
          displayBackground: {
            ...base.remoteConfig.displayBackground,
            ...(parsed.remoteConfig?.displayBackground ?? {}),
          },
          features: {
            ...base.remoteConfig.features,
            ...(parsed.remoteConfig?.features ?? {}),
          },
        },
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        releases: Array.isArray(parsed.releases) ? parsed.releases : [],
        announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
        errorLogs: Array.isArray(parsed.errorLogs) ? parsed.errorLogs : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        clients: parsed.clients && typeof parsed.clients === 'object' ? parsed.clients : {},
        telemetryDays:
          parsed.telemetryDays && typeof parsed.telemetryDays === 'object' ? parsed.telemetryDays : {},
        loginAttempts:
          parsed.loginAttempts && typeof parsed.loginAttempts === 'object' ? parsed.loginAttempts : {},
        deliveredMap:
          parsed.deliveredMap && typeof parsed.deliveredMap === 'object' ? parsed.deliveredMap : {},
        openedMap:
          parsed.openedMap && typeof parsed.openedMap === 'object' ? parsed.openedMap : {},
        previousRemoteConfig: parsed.previousRemoteConfig ?? null,
      };
    } catch {
      const fallback = createInitialDatabase();
      this.writeAtomic(fallback);
      return fallback;
    }
  }

  private writeAtomic(data: ServerDatabase): void {
    const tmpPath = `${this.dbPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.dbPath);
  }

  persist(): void {
    this.writeAtomic(this.db);
  }

  private addAudit(action: string, detail: string, ip: string): void {
    this.db.auditLogs.unshift({
      id: `aud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      timestamp: new Date().toISOString(),
      action,
      detail,
      ip,
    });
    this.db.auditLogs = this.db.auditLogs.slice(0, 200);
  }

  getAuthStatus(): { needsSetup: boolean; envConfigured: boolean } {
    const envPass = (process.env.OWNER_PASSWORD || '').trim();
    const envConfigured = envPass.length > 0;
    const needsSetup = !envConfigured && !this.db.ownerPasswordHash;
    return { needsSetup, envConfigured };
  }

  setupInitialPassword(newPassword: string, ip: string): { ok: boolean; error?: string } {
    const status = this.getAuthStatus();
    if (!status.needsSetup) {
      return { ok: false, error: 'Owner password is already configured.' };
    }
    if (!newPassword || newPassword.length < 8) {
      return { ok: false, error: 'Password must be at least 8 characters.' };
    }
    this.db.ownerPasswordHash = hashPassword(newPassword);
    this.addAudit('OWNER_SETUP', 'Initial owner password configured.', ip);
    this.persist();
    return { ok: true };
  }

  verifyOwnerPassword(password: string): boolean {
    const envPass = (process.env.OWNER_PASSWORD || '').trim();
    if (envPass) {
      const a = Buffer.from(password);
      const b = Buffer.from(envPass);
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    }
    if (this.db.ownerPasswordHash) {
      return verifyPasswordHash(password, this.db.ownerPasswordHash);
    }
    return false;
  }

  loginOwner(
    username: string,
    password: string,
    ip: string,
    userAgent: string
  ): { ok: boolean; status: number; token?: string; expiresAt?: number; error?: string; lockedMinutes?: number } {
    const now = Date.now();
    const bucket = this.db.loginAttempts[ip] || { failures: 0, lockedUntil: 0, lastAttemptAt: 0 };

    if (bucket.lockedUntil > now) {
      const lockedMinutes = Math.ceil((bucket.lockedUntil - now) / 60000);
      return {
        ok: false,
        status: 429,
        lockedMinutes,
        error: `Too many failed attempts. Try again in ${lockedMinutes} minutes.`,
      };
    }

    const status = this.getAuthStatus();
    if (status.needsSetup) {
      return { ok: false, status: 400, error: 'Initial owner password has not been set yet.' };
    }

    const validUser = username === OWNER_USERNAME;
    const validPass = validUser && this.verifyOwnerPassword(password);

    if (!validUser || !validPass) {
      const nextFailures = now - bucket.lastAttemptAt > 15 * 60_000 ? 1 : bucket.failures + 1;
      const lockedUntil = nextFailures >= 5 ? now + 15 * 60_000 : 0;
      this.db.loginAttempts[ip] = {
        failures: nextFailures,
        lockedUntil,
        lastAttemptAt: now,
      };
      this.addAudit('LOGIN_FAILED', `Failed owner login attempt for "${username}"`, ip);
      this.persist();
      return {
        ok: false,
        status: lockedUntil ? 429 : 401,
        error: lockedUntil
          ? 'Too many failed attempts. Account login locked for 15 minutes.'
          : 'Invalid credentials.',
      };
    }

    // Success -> clear attempt bucket, prune expired sessions, issue token
    delete this.db.loginAttempts[ip];
    this.db.sessions = this.db.sessions.filter((s) => s.expiresAt > now);

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = now + 12 * 60 * 60 * 1000; // 12h
    this.db.sessions.push({
      id: `ses-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      tokenHash: hashToken(token),
      createdAt: now,
      expiresAt,
      ip,
      userAgent: userAgent.slice(0, 120),
    });
    this.addAudit('LOGIN_SUCCESS', 'Owner signed in.', ip);
    this.persist();
    return { ok: true, status: 200, token, expiresAt };
  }

  verifySession(authHeader?: string): boolean {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
    const token = authHeader.slice(7).trim();
    if (!token) return false;
    const now = Date.now();
    const targetHash = hashToken(token);
    const active = this.db.sessions.find((s) => s.tokenHash === targetHash && s.expiresAt > now);
    return Boolean(active);
  }

  logoutSession(authHeader?: string, ip = 'unknown'): void {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return;
    const targetHash = hashToken(authHeader.slice(7).trim());
    this.db.sessions = this.db.sessions.filter((s) => s.tokenHash !== targetHash);
    this.addAudit('LOGOUT', 'Owner session closed.', ip);
    this.persist();
  }

  logoutAllSessions(ip: string): number {
    const count = this.db.sessions.length;
    this.db.sessions = [];
    this.addAudit('REVOKE_ALL_SESSIONS', `Revoked ${count} active sessions.`, ip);
    this.persist();
    return count;
  }

  changeOwnerPassword(currentPassword: string, newPassword: string, ip: string): { ok: boolean; error?: string } {
    if ((process.env.OWNER_PASSWORD || '').trim()) {
      return {
        ok: false,
        error: 'OWNER_PASSWORD is locked by environment secret; update it in Settings -> Secrets.',
      };
    }
    if (!this.verifyOwnerPassword(currentPassword)) {
      return { ok: false, error: 'Current password is incorrect.' };
    }
    if (!newPassword || newPassword.length < 8) {
      return { ok: false, error: 'New password must be at least 8 characters.' };
    }
    this.db.ownerPasswordHash = hashPassword(newPassword);
    this.addAudit('PASSWORD_CHANGED', 'Owner password updated.', ip);
    this.persist();
    return { ok: true };
  }

  recordTelemetry(payload: {
    clientId: string;
    eventType:
      | 'install'
      | 'first_launch'
      | 'session_start'
      | 'heartbeat'
      | 'calc_use'
      | 'error'
      | 'notification_permission';
    version?: string;
    language?: string;
    platform?: string;
    notificationPermission?: 'default' | 'granted' | 'denied';
    errorMessage?: string;
  }): void {
    const clientId = String(payload.clientId || '').trim().slice(0, 64);
    if (!clientId) return;

    const now = Date.now();
    const today = getTodayKey(now);
    const existing = this.db.clients[clientId];

    const client: ClientRecord = existing
      ? {
          ...existing,
          lastSeen: now,
          version: payload.version || existing.version,
          language: payload.language || existing.language,
          platform: payload.platform || existing.platform,
          notificationPermission: payload.notificationPermission || existing.notificationPermission,
        }
      : {
          clientId,
          firstSeen: now,
          lastSeen: now,
          sessionCount: 0,
          installRecorded: false,
          version: payload.version || '2.0.0',
          language: payload.language || 'fa',
          platform: payload.platform || 'web',
          notificationPermission: payload.notificationPermission || 'default',
          onlineAiAllowed: true,
          calcCount: 0,
        };

    const dayBucket = this.db.telemetryDays[today] || {
      date: today,
      activeClientIds: [],
      installs: 0,
      sessions: 0,
      calculations: 0,
      downloads: 0,
      errors: 0,
    };

    if (!dayBucket.activeClientIds.includes(clientId)) {
      dayBucket.activeClientIds.push(clientId);
    }

    if ((payload.eventType === 'install' || payload.eventType === 'first_launch') && !client.installRecorded) {
      client.installRecorded = true;
      dayBucket.installs += 1;
    }

    if (payload.eventType === 'session_start' || payload.eventType === 'first_launch') {
      client.sessionCount += 1;
      dayBucket.sessions += 1;
    }

    if (payload.eventType === 'calc_use') {
      client.calcCount += 1;
      dayBucket.calculations += 1;
    }

    if (payload.eventType === 'error') {
      dayBucket.errors += 1;
      if (payload.errorMessage) {
        this.recordError('client', payload.errorMessage, clientId);
      }
    }

    this.db.clients[clientId] = client;
    this.db.telemetryDays[today] = dayBucket;
    this.persist();
  }

  recordError(source: 'client' | 'server' | 'ai', message: string, clientId?: string): void {
    this.db.errorLogs.unshift({
      id: `err-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      timestamp: new Date().toISOString(),
      source,
      message: String(message || 'Unknown error').slice(0, 400),
      clientId,
    });
    this.db.errorLogs = this.db.errorLogs.slice(0, 200);
    this.persist();
  }

  isClientAiAllowed(clientId?: string): boolean {
    if (!this.db.remoteConfig.features.aiEnabled) return false;
    if (!clientId) return true;
    const client = this.db.clients[clientId];
    return client ? client.onlineAiAllowed : true;
  }

  getRemoteConfig(): RemoteAppConfig {
    return this.db.remoteConfig;
  }

  updateRemoteConfig(
    patch: Partial<RemoteAppConfig>,
    ip: string
  ): { ok: boolean; config?: RemoteAppConfig; error?: string } {
    const nextBg = {
      ...this.db.remoteConfig.displayBackground,
      ...(patch.displayBackground ?? {}),
    };
    if (nextBg.imageUrl && !nextBg.imageUrl.startsWith('/api/backgrounds/') && !isSafeHttpUrl(nextBg.imageUrl)) {
      return { ok: false, error: 'Invalid display background URL.' };
    }
    nextBg.opacity = Math.max(0.1, Math.min(1, Number(nextBg.opacity) || 0.9));

    const previousSnapshot: RemoteAppConfig = JSON.parse(
      JSON.stringify(this.db.remoteConfig)
    );
    const updated: RemoteAppConfig = {
      ...this.db.remoteConfig,
      ...patch,
      displayBackground: nextBg,
      features: {
        ...this.db.remoteConfig.features,
        ...(patch.features ?? {}),
      },
      configVersion: this.db.remoteConfig.configVersion + 1,
      updatedAt: new Date().toISOString(),
    };
    this.db.previousRemoteConfig = previousSnapshot;
    this.db.remoteConfig = updated;
    this.addAudit('REMOTE_CONFIG_UPDATED', `Config v${updated.configVersion} published.`, ip);
    this.persist();
    return { ok: true, config: updated };
  }

  rollbackRemoteConfig(ip: string): { ok: boolean; config?: RemoteAppConfig; error?: string } {
    if (!this.db.previousRemoteConfig) {
      return { ok: false, error: 'No previous configuration snapshot is available for rollback.' };
    }
    const currentSnapshot: RemoteAppConfig = JSON.parse(JSON.stringify(this.db.remoteConfig));
    const restored: RemoteAppConfig = {
      ...this.db.previousRemoteConfig,
      configVersion: this.db.remoteConfig.configVersion + 1,
      updatedAt: new Date().toISOString(),
    };
    this.db.previousRemoteConfig = currentSnapshot;
    this.db.remoteConfig = restored;
    this.addAudit('REMOTE_CONFIG_ROLLBACK', `Rolled back to config v${restored.configVersion}.`, ip);
    this.persist();
    return { ok: true, config: restored };
  }

  saveBackgroundImage(
    base64Data: string,
    originalName: string,
    ip: string
  ): { ok: boolean; imageUrl?: string; error?: string } {
    const cleaned = String(base64Data || '').replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleaned, 'base64');
    if (buffer.length === 0 || buffer.length > 6 * 1024 * 1024) {
      return { ok: false, error: 'Background image must be between 1 byte and 6 MB.' };
    }
    const mime = detectImageMime(buffer);
    if (!mime) {
      return { ok: false, error: 'Only PNG, JPEG, or WEBP images are supported.' };
    }
    const ext = mime === 'image/png' ? 'png' : mime === 'image/jpeg' ? 'jpg' : 'webp';
    const safeStem = path.basename(originalName || 'bg', path.extname(originalName || '')).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30) || 'bg';
    const filename = `${safeStem}-${Date.now()}.${ext}`;
    const targetPath = resolveConfinedPath(this.backgroundsDir, filename);
    if (!targetPath) {
      return { ok: false, error: 'Invalid storage filename.' };
    }
    fs.writeFileSync(targetPath, buffer);
    const imageUrl = `/api/backgrounds/${filename}`;
    this.addAudit('BACKGROUND_UPLOADED', `Uploaded background ${filename}`, ip);
    this.persist();
    return { ok: true, imageUrl };
  }

  getBackgroundFilePath(filename: string): string | null {
    const resolved = resolveConfinedPath(this.backgroundsDir, filename);
    if (!resolved || !fs.existsSync(resolved)) return null;
    return resolved;
  }

  listReleases(): ReleaseItem[] {
    return [...this.db.releases].sort((a, b) => b.buildNumber - a.buildNumber);
  }

  createRelease(
    input: {
      version: string;
      buildNumber: number;
      originalName: string;
      base64Data: string;
      changelog: string;
      mandatory: boolean;
      activateImmediately: boolean;
    },
    ip: string
  ): { ok: boolean; release?: ReleaseItem; error?: string } {
    const ext = path.extname(input.originalName || '').toLowerCase();
    if (ext !== '.apk' && ext !== '.zip') {
      return { ok: false, error: 'Only .apk or .zip packages are allowed.' };
    }
    const cleaned = String(input.base64Data || '').replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleaned, 'base64');
    if (buffer.length === 0 || buffer.length > 50 * 1024 * 1024) {
      return { ok: false, error: 'Package size must be between 1 byte and 50 MB.' };
    }
    if (!validateZipMagic(buffer)) {
      return { ok: false, error: 'Invalid package signature (expected valid ZIP/APK archive).' };
    }

    const versionClean = String(input.version || '').trim().replace(/[^a-zA-Z0-9._-]/g, '');
    if (!versionClean) {
      return { ok: false, error: 'Version label is required.' };
    }
    const buildNum = Number(input.buildNumber);
    if (!Number.isInteger(buildNum) || buildNum <= 0) {
      return { ok: false, error: 'Valid positive integer build number is required.' };
    }

    const id = `rel-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const storedFilename = `${versionClean}-b${buildNum}-${id}${ext}`;
    const targetPath = resolveConfinedPath(this.releasesDir, storedFilename);
    if (!targetPath) {
      return { ok: false, error: 'Invalid release storage path.' };
    }

    fs.writeFileSync(targetPath, buffer);
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

    if (input.activateImmediately) {
      this.db.releases = this.db.releases.map((r) => ({ ...r, active: false }));
    }

    const release: ReleaseItem = {
      id,
      version: versionClean,
      buildNumber: buildNum,
      filename: storedFilename,
      originalName: path.basename(input.originalName),
      fileType: ext === '.apk' ? 'apk' : 'zip',
      kind: 'client',
      verifiedIntegrity: true,
      sizeBytes: buffer.length,
      sha256,
      changelog: String(input.changelog || '').trim(),
      mandatory: Boolean(input.mandatory),
      active: Boolean(input.activateImmediately),
      downloadCount: 0,
      uploadedAt: new Date().toISOString(),
    };

    this.db.releases.unshift(release);
    this.addAudit('RELEASE_UPLOADED', `Uploaded v${release.version} (build ${release.buildNumber})`, ip);
    this.persist();
    return { ok: true, release };
  }

  ensureInitialProjectZip(projectRootDir: string): ReleaseItem | null {
    const existing = this.db.releases.find((r) => r.kind === 'source');
    if (existing) {
      const existingPath = resolveConfinedPath(this.releasesDir, existing.filename);
      if (existingPath && fs.existsSync(existingPath)) {
        return existing;
      }
    }
    const res = this.buildAndStoreProjectZip(projectRootDir, 'system-init');
    return res.release ?? null;
  }

  buildAndStoreProjectZip(
    projectRootDir: string,
    ip: string
  ): { ok: boolean; release?: ReleaseItem; fileCount?: number; error?: string } {
    try {
      const existingSourceBuilds = this.db.releases
        .filter((r) => r.kind === 'source')
        .map((r) => r.buildNumber);
      const nextBuild = Math.max(210, ...existingSourceBuilds.map((n) => n + 1));
      const id = `src-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const originalName = `calculator-pro-source-b${nextBuild}.zip`;
      const storedFilename = `${id}-${originalName}`;
      const targetPath = resolveConfinedPath(this.releasesDir, storedFilename);
      if (!targetPath) {
        return { ok: false, error: 'Invalid source archive path.' };
      }

      const summary = buildProjectSourceZip(targetPath, projectRootDir);
      const buffer = fs.readFileSync(targetPath);
      if (!validateZipMagic(buffer)) {
        return { ok: false, error: 'Generated source ZIP failed archive verification.' };
      }
      const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

      const release: ReleaseItem = {
        id,
        version: '2.1.0-source',
        buildNumber: nextBuild,
        filename: storedFilename,
        originalName,
        fileType: 'zip',
        kind: 'source',
        verifiedIntegrity: true,
        sizeBytes: summary.sizeBytes,
        sha256,
        changelog: `Sanitized full project source snapshot (${summary.fileCount} files, excluding .env and runtime secrets).`,
        mandatory: false,
        active: false,
        downloadCount: 0,
        uploadedAt: new Date().toISOString(),
      };

      this.db.releases.unshift(release);
      this.addAudit(
        'SOURCE_ZIP_BUILT',
        `Built source archive ${originalName} (${summary.fileCount} files, ${(summary.sizeBytes / 1024).toFixed(1)} KB)`,
        ip
      );
      this.persist();
      return { ok: true, release, fileCount: summary.fileCount };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to build source ZIP archive.',
      };
    }
  }

  updateReleaseStatus(
    id: string,
    patch: { active?: boolean; mandatory?: boolean },
    ip: string
  ): { ok: boolean; release?: ReleaseItem; error?: string } {
    const target = this.db.releases.find((r) => r.id === id);
    if (!target) {
      return { ok: false, error: 'Release not found.' };
    }
    if (target.kind === 'source' && patch.active === true) {
      return {
        ok: false,
        error: 'Source code archives are strictly for owner download and cannot be pushed as client app updates.',
      };
    }
    if (patch.active === true) {
      this.db.releases = this.db.releases.map((r) => ({
        ...r,
        active: r.id === id,
      }));
    } else if (patch.active === false) {
      target.active = false;
    }
    if (typeof patch.mandatory === 'boolean') {
      const updatedTarget = this.db.releases.find((r) => r.id === id);
      if (updatedTarget) updatedTarget.mandatory = patch.mandatory;
    }
    const finalRelease = this.db.releases.find((r) => r.id === id)!;
    this.addAudit(
      'RELEASE_UPDATED',
      `Release v${finalRelease.version} active=${finalRelease.active} mandatory=${finalRelease.mandatory}`,
      ip
    );
    this.persist();
    return { ok: true, release: finalRelease };
  }

  recordReleaseDownload(
    id: string,
    allowSource = false
  ): { release: ReleaseItem; filePath: string; integrityOk: boolean } | null {
    const release = this.db.releases.find((r) => r.id === id);
    if (!release) return null;
    if (release.kind === 'source' && !allowSource) {
      return null;
    }
    const filePath = resolveConfinedPath(this.releasesDir, release.filename);
    if (!filePath || !fs.existsSync(filePath)) return null;

    const diskSha = crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
    const integrityOk = diskSha === release.sha256;
    if (!integrityOk) return null;

    release.downloadCount += 1;
    const today = getTodayKey();
    const bucket = this.db.telemetryDays[today] || {
      date: today,
      activeClientIds: [],
      installs: 0,
      sessions: 0,
      calculations: 0,
      downloads: 0,
      errors: 0,
    };
    bucket.downloads += 1;
    this.db.telemetryDays[today] = bucket;
    this.persist();
    return { release, filePath, integrityOk };
  }

  getActiveRelease(): ReleaseItem | null {
    return this.db.releases.find((r) => r.active && r.kind !== 'source') ?? null;
  }

  createAnnouncement(
    input: {
      title: string;
      message: string;
      imageUrl?: string;
      linkUrl?: string;
      targetAudience: 'all' | 'active' | 'version' | 'language';
      targetValue?: string;
      scheduledAt?: string;
    },
    ip: string
  ): { ok: boolean; announcement?: AppAnnouncement; error?: string } {
    const title = String(input.title || '').trim();
    const message = String(input.message || '').trim();
    if (!title || !message) {
      return { ok: false, error: 'Title and message are required.' };
    }
    if (!isSafeHttpUrl(input.linkUrl)) {
      return { ok: false, error: 'Optional link must use http:// or https://.' };
    }
    if (input.imageUrl && !input.imageUrl.startsWith('/api/backgrounds/') && !isSafeHttpUrl(input.imageUrl)) {
      return { ok: false, error: 'Image URL must be http://, https://, or uploaded asset.' };
    }

    const now = Date.now();
    const scheduledMs = input.scheduledAt ? Date.parse(input.scheduledAt) : NaN;
    const isScheduled = Number.isFinite(scheduledMs) && scheduledMs > now + 5000;

    const eligibleCount = this.countEligibleOptedInClients(input.targetAudience, input.targetValue);
    const announcement: AppAnnouncement = {
      id: `ann-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      title,
      message,
      imageUrl: input.imageUrl?.trim() || undefined,
      linkUrl: input.linkUrl?.trim() || undefined,
      targetAudience: input.targetAudience,
      targetValue: input.targetValue?.trim() || undefined,
      scheduledAt: isScheduled ? new Date(scheduledMs).toISOString() : undefined,
      createdAt: new Date().toISOString(),
      status: isScheduled ? 'scheduled' : 'sent',
      eligibleOptedInCount: eligibleCount,
    };

    this.db.announcements.unshift(announcement);
    this.addAudit('ANNOUNCEMENT_CREATED', `${announcement.status}: ${announcement.title}`, ip);
    this.persist();
    return { ok: true, announcement };
  }

  private matchesTarget(
    client: ClientRecord | undefined,
    audience: AppAnnouncement['targetAudience'],
    targetValue?: string
  ): boolean {
    if (audience === 'all') return true;
    if (!client) return false;
    const now = Date.now();
    if (audience === 'active') return now - client.lastSeen <= 24 * 60 * 60 * 1000;
    if (audience === 'version') return !targetValue || client.version === targetValue;
    if (audience === 'language') return !targetValue || client.language === targetValue;
    return true;
  }

  private countEligibleOptedInClients(
    audience: AppAnnouncement['targetAudience'],
    targetValue?: string
  ): number {
    return Object.values(this.db.clients).filter(
      (c) => c.notificationPermission === 'granted' && this.matchesTarget(c, audience, targetValue)
    ).length;
  }

  listAnnouncements(): Array<AppAnnouncement & { deliveredCount: number; openedCount: number }> {
    const now = Date.now();
    let changed = false;
    for (const ann of this.db.announcements) {
      if (ann.status === 'scheduled' && ann.scheduledAt && Date.parse(ann.scheduledAt) <= now) {
        ann.status = 'sent';
        changed = true;
      }
    }
    if (changed) this.persist();

    return this.db.announcements.map((a) => ({
      ...a,
      deliveredCount: (this.db.deliveredMap[a.id] ?? []).length,
      openedCount: (this.db.openedMap[a.id] ?? []).length,
    }));
  }

  recordNotificationOpened(announcementId: string, clientId: string): boolean {
    const exists = this.db.announcements.some((a) => a.id === announcementId);
    const cleanClient = String(clientId || '').trim().slice(0, 64);
    if (!exists || !cleanClient) return false;
    const opened = this.db.openedMap[announcementId] || [];
    if (!opened.includes(cleanClient)) {
      opened.push(cleanClient);
      this.db.openedMap[announcementId] = opened;
      this.persist();
    }
    return true;
  }

  cancelAnnouncement(id: string, ip: string): boolean {
    const target = this.db.announcements.find((a) => a.id === id);
    if (!target) return false;
    target.status = 'cancelled';
    this.addAudit('ANNOUNCEMENT_CANCELLED', target.title, ip);
    this.persist();
    return true;
  }

  pollNotificationsForClient(clientId?: string, language?: string, version?: string): AppAnnouncement[] {
    const now = Date.now();
    let changed = false;
    for (const ann of this.db.announcements) {
      if (ann.status === 'scheduled' && ann.scheduledAt && Date.parse(ann.scheduledAt) <= now) {
        ann.status = 'sent';
        changed = true;
      }
    }

    const client = clientId ? this.db.clients[clientId] : undefined;
    const matched = this.db.announcements.filter((ann) => {
      if (ann.status !== 'sent') return false;
      if (ann.targetAudience === 'all') return true;
      if (ann.targetAudience === 'language') {
        const lang = client?.language || language || 'fa';
        return !ann.targetValue || lang === ann.targetValue;
      }
      if (ann.targetAudience === 'version') {
        const ver = client?.version || version || '2.0.0';
        return !ann.targetValue || ver === ann.targetValue;
      }
      if (ann.targetAudience === 'active') {
        return client ? now - client.lastSeen <= 24 * 60 * 60 * 1000 : true;
      }
      return true;
    });

    if (clientId) {
      for (const ann of matched) {
        const list = this.db.deliveredMap[ann.id] || [];
        if (!list.includes(clientId)) {
          list.push(clientId);
          this.db.deliveredMap[ann.id] = list;
          changed = true;
        }
      }
    }

    if (changed) this.persist();
    return matched.slice(0, 15);
  }

  listClients(): ClientRecord[] {
    return Object.values(this.db.clients).sort((a, b) => b.lastSeen - a.lastSeen);
  }

  setClientAiAccess(clientId: string, onlineAiAllowed: boolean, ip: string): ClientRecord | null {
    const client = this.db.clients[clientId];
    if (!client) return null;
    client.onlineAiAllowed = onlineAiAllowed;
    this.addAudit('CLIENT_AI_TOGGLE', `${clientId} -> ai=${onlineAiAllowed}`, ip);
    this.persist();
    return client;
  }

  getAnalyticsSummary() {
    const now = Date.now();
    const clients = Object.values(this.db.clients);
    const onlineUsers = clients.filter((c) => now - c.lastSeen <= 5 * 60 * 1000).length;
    const dailyActiveUsers = clients.filter((c) => now - c.lastSeen <= 24 * 60 * 60 * 1000).length;
    const weeklyActiveUsers = clients.filter((c) => now - c.lastSeen <= 7 * 24 * 60 * 60 * 1000).length;
    const monthlyActiveUsers = clients.filter((c) => now - c.lastSeen <= 30 * 24 * 60 * 60 * 1000).length;
    const totalInstalls = clients.filter((c) => c.installRecorded).length;
    const totalSessions = clients.reduce((sum, c) => sum + c.sessionCount, 0);
    const totalCalculations = clients.reduce((sum, c) => sum + c.calcCount, 0);
    const totalReleaseDownloads = this.db.releases.reduce((sum, r) => sum + r.downloadCount, 0);
    const optedInNotifications = clients.filter((c) => c.notificationPermission === 'granted').length;

    const languageBreakdown: Record<string, number> = {};
    const versionBreakdown: Record<string, number> = {};
    for (const c of clients) {
      languageBreakdown[c.language] = (languageBreakdown[c.language] || 0) + 1;
      versionBreakdown[c.version] = (versionBreakdown[c.version] || 0) + 1;
    }

    const dailySeries = Object.values(this.db.telemetryDays)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-30)
      .map((d) => ({
        date: d.date,
        activeUsers: d.activeClientIds.length,
        installs: d.installs,
        sessions: d.sessions,
        calculations: d.calculations,
        downloads: d.downloads,
        errors: d.errors,
      }));

    return {
      totals: {
        totalClients: clients.length,
        totalInstalls,
        totalSessions,
        totalCalculations,
        onlineUsers,
        dailyActiveUsers,
        weeklyActiveUsers,
        monthlyActiveUsers,
        totalReleaseDownloads,
        optedInNotifications,
      },
      languageBreakdown,
      versionBreakdown,
      dailySeries,
    };
  }

  private measureDirBytes(dirPath: string): number {
    if (!fs.existsSync(dirPath)) return 0;
    let total = 0;
    for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
      const full = path.join(dirPath, entry.name);
      if (entry.isFile()) {
        total += fs.statSync(full).size;
      }
    }
    return total;
  }

  getHealthInfo() {
    const mem = process.memoryUsage();
    const now = Date.now();
    const releasesBytes = this.measureDirBytes(this.releasesDir);
    const backgroundsBytes = this.measureDirBytes(this.backgroundsDir);
    const dbBytes = fs.existsSync(this.dbPath) ? fs.statSync(this.dbPath).size : 0;

    return {
      uptimeSeconds: Math.floor(process.uptime()),
      memoryRssMb: Number((mem.rss / (1024 * 1024)).toFixed(1)),
      memoryHeapMb: Number((mem.heapUsed / (1024 * 1024)).toFixed(1)),
      activeOwnerSessions: this.db.sessions.filter((s) => s.expiresAt > now).length,
      hasPreviousRemoteConfig: Boolean(this.db.previousRemoteConfig),
      storageUsage: {
        releasesBytes,
        backgroundsBytes,
        dbBytes,
        totalBytes: releasesBytes + backgroundsBytes + dbBytes,
      },
      errorLogs: this.db.errorLogs.slice(0, 50),
      auditLogs: this.db.auditLogs.slice(0, 50),
    };
  }

  exportBackup(): Omit<ServerDatabase, 'ownerPasswordHash' | 'sessions'> {
    const { ownerPasswordHash: _ph, sessions: _ses, ...safeData } = this.db;
    return safeData;
  }

  restoreBackup(
    payload: unknown,
    ip: string
  ): { ok: boolean; error?: string } {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, error: 'Invalid backup JSON object.' };
    }
    const parsed = payload as Partial<ServerDatabase>;
    if (typeof parsed.schemaVersion !== 'number' || !parsed.remoteConfig) {
      return { ok: false, error: 'Backup payload is missing required fields.' };
    }

    // Preserve active auth hash & sessions while restoring operational state
    this.db = {
      ...createInitialDatabase(),
      ownerPasswordHash: this.db.ownerPasswordHash,
      sessions: this.db.sessions,
      clients: parsed.clients && typeof parsed.clients === 'object' ? parsed.clients : {},
      telemetryDays:
        parsed.telemetryDays && typeof parsed.telemetryDays === 'object' ? parsed.telemetryDays : {},
      releases: Array.isArray(parsed.releases) ? parsed.releases : [],
      remoteConfig: parsed.remoteConfig,
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      deliveredMap:
        parsed.deliveredMap && typeof parsed.deliveredMap === 'object' ? parsed.deliveredMap : {},
      errorLogs: Array.isArray(parsed.errorLogs) ? parsed.errorLogs : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
    this.addAudit('BACKUP_RESTORED', 'Operational database restored from JSON backup.', ip);
    this.persist();
    return { ok: true };
  }
}
