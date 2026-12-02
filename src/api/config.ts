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

export function getBackendOrigin(baseUrl: string = API_BASE_URL): string {
  const resolved = resolveApiBaseUrl(baseUrl);
  if (/^https?:\/\//i.test(resolved)) {
    try {
      return new URL(resolved).origin;
    } catch {
      // Fall back to default origin
    }
  }
  return 'https://hubit.pythonanywhere.com';
}

export function resolveMediaUrl(
  rawUrl?: string | null,
  fallbackPath?: string | null,
  apiBaseUrl: string = API_BASE_URL,
): string | null {
  const candidate = (rawUrl || fallbackPath || '').trim();
  if (!candidate) return null;

  if (/^(data:|blob:)/i.test(candidate)) {
    return candidate;
  }

  const origin = getBackendOrigin(apiBaseUrl);

  if (/^https?:\/\//i.test(candidate)) {
    try {
      const parsed = new URL(candidate);
      const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
      if (parsed.protocol === 'http:' && !isLocal) {
        parsed.protocol = 'https:';
      }
      return parsed.toString();
    } catch {
      return candidate;
    }
  }

  // Relative path such as '/media/profile_images/x.jpg', 'media/profile_images/x.jpg', or 'profile_images/x.jpg'
  let normalizedPath = candidate.startsWith('/') ? candidate : `/${candidate}`;
  if (!normalizedPath.startsWith('/media/')) {
    normalizedPath = `/media${normalizedPath}`;
  }
  return `${origin}${normalizedPath}`;
}

export const API_BASE_URL = resolveApiBaseUrl(import.meta.env?.VITE_API_URL);
