/**
 * Runtime configuration for the FamilyTree mobile app.
 *
 * Expo inlines `process.env.EXPO_PUBLIC_*` at bundle time, so every variable is
 * read with a static dot access. Reads happen at call time (not module load) so
 * tests can override the environment between cases.
 */

export const DEFAULT_GEOADMIN_STRAPI_URL = 'http://localhost:11000';
export const DEFAULT_FAMILYTREE_API_URL = 'http://localhost:13000';

function normalizeBaseUrl(value: string | undefined, fallback: string): string {
  const raw = (value ?? '').trim();
  const base = raw.length > 0 ? raw : fallback;
  return base.replace(/\/+$/, '');
}

/** Base URL of `geoadmin_strapi` (identity provider / SSO), never the Hono backend. */
export function geoadminStrapiUrl(): string {
  return normalizeBaseUrl(process.env.EXPO_PUBLIC_GEOADMIN_STRAPI_URL, DEFAULT_GEOADMIN_STRAPI_URL);
}

/** Base URL of the FamilyTree Hono backend (business data, JWT protected). */
export function familytreeApiUrl(): string {
  return normalizeBaseUrl(process.env.EXPO_PUBLIC_FAMILYTREE_API_URL, DEFAULT_FAMILYTREE_API_URL);
}

/** Join a base URL and a path without producing double slashes. */
export function joinUrl(baseUrl: string, path: string): string {
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl.replace(/\/+$/, '')}${suffix}`;
}
