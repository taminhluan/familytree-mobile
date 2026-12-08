import { familytreeApiUrl, joinUrl } from '../config/env';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Error raised when the Hono backend answers with a non-2xx status. */
export class HonoApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'HonoApiError';
    this.status = status;
  }
}

export interface HonoClientConfig {
  /** JWT obtained from `geoadmin_strapi`; called on every request. */
  getJwt: () => string | null;
  /** Defaults to `EXPO_PUBLIC_FAMILYTREE_API_URL`. */
  baseUrl?: () => string;
  fetchImpl?: FetchLike;
}

export interface HonoRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** JSON-serialisable request body. */
  body?: unknown;
  headers?: Record<string, string>;
}

/** HTTP client for the FamilyTree Hono backend (JWT taken from `geoadmin_strapi`). */
export interface HonoClient {
  readonly baseUrl: string;
  request<T>(path: string, options?: HonoRequestOptions): Promise<T>;
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
  put<T>(path: string, body?: unknown): Promise<T>;
  patch<T>(path: string, body?: unknown): Promise<T>;
  delete<T>(path: string): Promise<T>;
}

function parseJsonSafely(text: string): { ok: true; value: unknown } | { ok: false } {
  if (text.length === 0) {
    return { ok: true, value: null };
  }
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    const err = record.error;
    if (typeof err === 'string' && err.trim().length > 0) {
      return err;
    }
    if (err && typeof err === 'object') {
      const nestedMessage = (err as Record<string, unknown>).message;
      if (typeof nestedMessage === 'string' && nestedMessage.trim().length > 0) {
        return nestedMessage;
      }
    }
    if (typeof record.message === 'string' && record.message.trim().length > 0) {
      return record.message;
    }
  }
  return fallback;
}

/**
 * Build a client that always sends `Authorization: Bearer <geoadmin_jwt>` to the
 * FamilyTree Hono backend. Authentication itself never goes through this client:
 * login and profile checks talk to `geoadmin_strapi` directly.
 */
export function createHonoClient(config: HonoClientConfig): HonoClient {
  const resolveBaseUrl = config.baseUrl ?? familytreeApiUrl;
  const fetchImpl: FetchLike = config.fetchImpl ?? ((input, init) => fetch(input, init));

  async function request<T>(path: string, options: HonoRequestOptions = {}): Promise<T> {
    const jwt = config.getJwt();
    if (!jwt) {
      throw new HonoApiError(
        'Chưa có JWT geoadmin_strapi: hãy đăng nhập trước khi gọi FamilyTree backend',
        401,
      );
    }

    const method = options.method ?? 'GET';
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: `Bearer ${jwt}`,
      ...options.headers,
    };
    const init: RequestInit = { method, headers };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }

    const response = await fetchImpl(joinUrl(resolveBaseUrl(), path), init);
    const text = await response.text();
    const parsed = parseJsonSafely(text);
    const payload = parsed.ok ? parsed.value : null;

    if (!response.ok) {
      const message = extractErrorMessage(payload, `FamilyTree backend lỗi HTTP ${response.status}`);
      throw new HonoApiError(message, response.status);
    }

    if (!parsed.ok) {
      throw new HonoApiError(
        `FamilyTree backend trả về dữ liệu không hợp lệ (HTTP ${response.status})`,
        response.status,
      );
    }

    return payload as T;
  }

  return {
    get baseUrl() {
      return resolveBaseUrl();
    },
    request,
    get: (path) => request(path),
    post: (path, body) => request(path, { method: 'POST', body }),
    put: (path, body) => request(path, { method: 'PUT', body }),
    patch: (path, body) => request(path, { method: 'PATCH', body }),
    delete: (path) => request(path, { method: 'DELETE' }),
  };
}

/** Shared app-level client bound to the current session JWT. */
export function createSessionHonoClient(
  getJwt: () => string | null,
  fetchImpl?: FetchLike,
): HonoClient {
  return createHonoClient({ getJwt, fetchImpl });
}
