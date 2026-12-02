const DEFAULT_API_BASE_URL = 'https://hubit.pythonanywhere.com/api/';

export function resolveApiBaseUrl(configuredUrl?: string): string {
  const trimmed = (configuredUrl ?? '').trim();
  if (!trimmed) {
    return DEFAULT_API_BASE_URL;
  }

  let normalized = trimmed;
  if (!normalized.startsWith('/') && !/^https?:\/\//i.test(normalized)) {
    const isLocalHost = /^(localhost|127\.0\.0\.1)(:|\/|$)/i.test(normalized);
    normalized = `${isLocalHost ? 'http' : 'https'}://${normalized}`;
  }

  if (/^https?:\/\//i.test(normalized)) {
    try {
      const parsed = new URL(normalized);
      if (!parsed.pathname || parsed.pathname === '/') {
        parsed.pathname = '/api/';
      }
      const href = parsed.toString();
      return href.endsWith('/') ? href : `${href}/`;
    } catch {
      // Fall through to trailing-slash normalization
    }
  }

  return normalized.endsWith('/') ? normalized : `${normalized}/`;
}

export function getRefreshTokenUrl(baseUrl: string): string {
  const normalizedBase = resolveApiBaseUrl(baseUrl);
  return `${normalizedBase}auth/token/refresh/`;
}

export const API_BASE_URL = resolveApiBaseUrl(import.meta.env?.VITE_API_URL);
