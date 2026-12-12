const SERVER_URL_STORAGE_KEY = 'adv_calc_server_url_v1';

export function isValidServerOrigin(raw: string): boolean {
  if (!raw.trim()) return true;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getConfiguredServerOrigin(): string {
  const buildBase =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_API_BASE_URL === 'string'
      ? import.meta.env.VITE_API_BASE_URL.trim()
      : '';

  if (buildBase && isValidServerOrigin(buildBase)) {
    return buildBase.replace(/\/+$/, '');
  }

  try {
    const stored = localStorage.getItem(SERVER_URL_STORAGE_KEY) || '';
    if (stored.trim() && isValidServerOrigin(stored)) {
      return stored.trim().replace(/\/+$/, '');
    }
  } catch {
    // ignore storage errors
  }

  return '';
}

export function saveServerOriginOverride(url: string): boolean {
  const trimmed = url.trim().replace(/\/+$/, '');
  if (!isValidServerOrigin(trimmed)) return false;
  try {
    if (!trimmed) {
      localStorage.removeItem(SERVER_URL_STORAGE_KEY);
    } else {
      localStorage.setItem(SERVER_URL_STORAGE_KEY, trimmed);
    }
    return true;
  } catch {
    return false;
  }
}

export function apiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const base = getConfiguredServerOrigin();
  return base ? `${base}${cleanPath}` : cleanPath;
}

export async function apiFetch(
  path: string,
  init: RequestInit = {},
  timeoutMs = 75_000
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(apiUrl(path), {
      ...init,
      signal: init.signal ?? controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
}
