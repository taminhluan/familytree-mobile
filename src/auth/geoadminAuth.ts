import { geoadminStrapiUrl, joinUrl } from '../config/env';

/** Minimal shape of a `geoadmin_strapi` user returned by `/api/users/me`. */
export interface GeoadminUser {
  id: number;
  username: string;
  email?: string;
  fullname?: string | null;
  [key: string]: unknown;
}

/** A signed-in session: the `geoadmin_strapi` JWT plus its resolved user. */
export interface GeoadminSession {
  jwt: string;
  user: GeoadminUser;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Error raised when `geoadmin_strapi` rejects a login or profile request. */
export class GeoadminAuthError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'GeoadminAuthError';
    this.status = status;
  }
}

interface StrapiErrorBody {
  error?: { status?: number; name?: string; message?: string };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function errorMessage(body: StrapiErrorBody, fallback: string): string {
  const message = body.error?.message;
  return typeof message === 'string' && message.length > 0 ? message : fallback;
}

/**
 * `POST {EXPO_PUBLIC_GEOADMIN_STRAPI_URL}/api/auth/local` with
 * `{ identifier, password }` (Strapi v5 users-permissions local provider).
 * Authenticates directly against `geoadmin_strapi`, never the Hono backend.
 */
export async function loginWithGeoadmin(
  identifier: string,
  password: string,
  fetchImpl: FetchLike = fetch,
): Promise<GeoadminSession> {
  const url = joinUrl(geoadminStrapiUrl(), '/api/auth/local');
  const response = await fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ identifier, password }),
  });

  const body = (await readJson(response)) as (Partial<GeoadminSession> & StrapiErrorBody) | null;

  if (!response.ok) {
    throw new GeoadminAuthError(
      errorMessage(body ?? {}, `Đăng nhập thất bại (HTTP ${response.status})`),
      body?.error?.status ?? response.status,
    );
  }

  const jwt = body?.jwt;
  const user = body?.user;
  if (typeof jwt !== 'string' || jwt.length === 0 || !user || typeof user.id !== 'number') {
    throw new GeoadminAuthError('Phản hồi đăng nhập không hợp lệ từ geoadmin_strapi', response.status);
  }

  return { jwt, user };
}

/**
 * `GET {EXPO_PUBLIC_GEOADMIN_STRAPI_URL}/api/users/me` with the session JWT.
 * Validates that a stored JWT still belongs to a live `geoadmin_strapi` user.
 */
export async function fetchGeoadminProfile(
  jwt: string,
  fetchImpl: FetchLike = fetch,
): Promise<GeoadminUser> {
  const url = joinUrl(geoadminStrapiUrl(), '/api/users/me');
  const response = await fetchImpl(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${jwt}`, Accept: 'application/json' },
  });

  const body = (await readJson(response)) as (Partial<GeoadminUser> & StrapiErrorBody) | null;

  if (!response.ok) {
    throw new GeoadminAuthError(
      errorMessage(body ?? {}, `Không đọc được hồ sơ người dùng (HTTP ${response.status})`),
      body?.error?.status ?? response.status,
    );
  }

  if (!body || typeof body.id !== 'number') {
    throw new GeoadminAuthError('Phản hồi hồ sơ không hợp lệ từ geoadmin_strapi', response.status);
  }

  return body as GeoadminUser;
}
