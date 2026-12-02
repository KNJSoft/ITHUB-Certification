import { CountryOption, findCountryByNameOrCode } from './countries';

const GEO_TIMEOUT_MS = 2500;

async function fetchJsonWithTimeout(url: string, timeoutMs = GEO_TIMEOUT_MS): Promise<any | null> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

/**
 * Détecte automatiquement le pays de l'utilisateur via des services HTTPS GeoIP publics.
 * Retourne null si la géolocalisation échoue ou est bloquée (afin de forcer une sélection manuelle).
 */
export async function detectUserCountry(): Promise<CountryOption | null> {
  // 1. Primary: GeoJS (rapide, HTTPS, CORS autorisé)
  const geoJs = await fetchJsonWithTimeout('https://get.geojs.io/v1/ip/country.json');
  if (geoJs) {
    const matched = findCountryByNameOrCode(geoJs.name, geoJs.country);
    if (matched) return matched;
  }

  // 2. Fallback: ipwho.is
  const ipWho = await fetchJsonWithTimeout('https://ipwho.is/');
  if (ipWho && ipWho.success !== false) {
    const matched = findCountryByNameOrCode(ipWho.country, ipWho.country_code);
    if (matched) return matched;
  }

  return null;
}
