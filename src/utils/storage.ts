import {
  AppSettings,
  HistoryItem,
  RemoteAppConfig,
  SavedFormula,
} from '../types/calculator';

const SETTINGS_KEY = 'adv_calc_settings_v1';
const HISTORY_KEY = 'adv_calc_history_v1';
const FORMULAS_KEY = 'adv_calc_formulas_v1';
const CLIENT_ID_KEY = 'adv_calc_client_id_v1';
const INSTALL_FLAG_KEY = 'adv_calc_installed_v1';
const REMOTE_CFG_KEY = 'adv_calc_remote_cfg_v1';
const SEEN_NOTIFS_KEY = 'adv_calc_seen_notifs_v1';
const NOTIF_PROMPT_DISMISSED_KEY = 'adv_calc_notif_prompt_dismissed_v1';

export const APP_CLIENT_VERSION = '2.1.0';

export const DEFAULT_REMOTE_CLIENT_CONFIG: RemoteAppConfig = {
  configVersion: 1,
  updatedAt: new Date(0).toISOString(),
  displayBackground: {
    imageUrl: null,
    bgColor: '#050811',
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

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'fa',
  theme: 'dark',
  accent: 'cobalt',
  angleUnit: 'rad',
  precision: 10,
  scientificThreshold: 12,
  numeralFormat: 'latin',
  buttonSize: 'standard',
  fontFamily: 'sans',
  soundEnabled: false,
  hapticEnabled: true,
  showBackdropArt: true,
  autoSaveHistory: true,
  allowAiTelemetry: false,
};

export const INITIAL_FORMULAS: SavedFormula[] = [];

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(items: HistoryItem[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 300)));
  } catch {
    // ignore
  }
}

export function loadSavedFormulas(): SavedFormula[] {
  try {
    const raw = localStorage.getItem(FORMULAS_KEY);
    if (!raw) return INITIAL_FORMULAS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_FORMULAS;
  } catch {
    return INITIAL_FORMULAS;
  }
}

export function saveFormulas(formulas: SavedFormula[]): void {
  try {
    localStorage.setItem(FORMULAS_KEY, JSON.stringify(formulas));
  } catch {
    // ignore
  }
}

export function wipeAllLocalData(): void {
  try {
    localStorage.removeItem(SETTINGS_KEY);
    localStorage.removeItem(HISTORY_KEY);
    localStorage.removeItem(FORMULAS_KEY);
  } catch {
    // ignore
  }
}

export function getOrCreateClientId(): string {
  try {
    const existing = localStorage.getItem(CLIENT_ID_KEY);
    if (existing) return existing;
    const created = `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    return `c-${Date.now().toString(36)}`;
  }
}

export function isFirstInstallRecorded(): boolean {
  try {
    return localStorage.getItem(INSTALL_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export function markInstallRecorded(): void {
  try {
    localStorage.setItem(INSTALL_FLAG_KEY, '1');
  } catch {
    // ignore
  }
}

export function loadCachedRemoteConfig(): RemoteAppConfig {
  try {
    const raw = localStorage.getItem(REMOTE_CFG_KEY);
    if (!raw) return DEFAULT_REMOTE_CLIENT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<RemoteAppConfig>;
    return {
      ...DEFAULT_REMOTE_CLIENT_CONFIG,
      ...parsed,
      displayBackground: {
        ...DEFAULT_REMOTE_CLIENT_CONFIG.displayBackground,
        ...(parsed.displayBackground ?? {}),
      },
      features: {
        ...DEFAULT_REMOTE_CLIENT_CONFIG.features,
        ...(parsed.features ?? {}),
      },
    };
  } catch {
    return DEFAULT_REMOTE_CLIENT_CONFIG;
  }
}

export function saveCachedRemoteConfig(cfg: RemoteAppConfig): void {
  try {
    localStorage.setItem(REMOTE_CFG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function loadSeenAnnouncementIds(): string[] {
  try {
    const raw = localStorage.getItem(SEEN_NOTIFS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSeenAnnouncementIds(ids: string[]): void {
  try {
    localStorage.setItem(SEEN_NOTIFS_KEY, JSON.stringify(ids.slice(-100)));
  } catch {
    // ignore
  }
}

export function isNotificationPromptDismissed(): boolean {
  try {
    return localStorage.getItem(NOTIF_PROMPT_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissNotificationPrompt(): void {
  try {
    localStorage.setItem(NOTIF_PROMPT_DISMISSED_KEY, '1');
  } catch {
    // ignore
  }
}
