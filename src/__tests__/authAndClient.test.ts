import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createHonoClient, HonoApiError } from '../api/honoClient';
import {
  fetchGeoadminProfile,
  GeoadminAuthError,
  loginWithGeoadmin,
  type FetchLike,
} from '../auth/geoadminAuth';
import { familytreeApiUrl, geoadminStrapiUrl } from '../config/env';

const STRAPI = 'http://strapi.test:11000';
const HONO = 'http://hono.test:13000';

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

interface MockReply {
  status?: number;
  body?: unknown;
  rawText?: string;
}

function createFetchMock(reply: (call: RecordedCall) => MockReply): {
  calls: RecordedCall[];
  fetchImpl: FetchLike;
} {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (url, init) => {
    const call: RecordedCall = {
      url,
      method: init?.method ?? 'GET',
      headers: { ...((init?.headers as Record<string, string> | undefined) ?? {}) },
      body: typeof init?.body === 'string' ? init.body : undefined,
    };
    calls.push(call);
    const { status = 200, body, rawText } = reply(call);
    const textValue = rawText !== undefined ? rawText : body === undefined ? '' : JSON.stringify(body);
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => (rawText !== undefined ? JSON.parse(rawText) : body),
      text: async () => textValue,
    } as unknown as Response;
  };
  return { calls, fetchImpl };
}

describe('geoadmin_strapi configuration', () => {
  const originalStrapi = process.env.EXPO_PUBLIC_GEOADMIN_STRAPI_URL;
  const originalHono = process.env.EXPO_PUBLIC_FAMILYTREE_API_URL;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_GEOADMIN_STRAPI_URL = `${STRAPI}/`;
    process.env.EXPO_PUBLIC_FAMILYTREE_API_URL = HONO;
  });

  afterEach(() => {
    if (originalStrapi === undefined) delete process.env.EXPO_PUBLIC_GEOADMIN_STRAPI_URL;
    else process.env.EXPO_PUBLIC_GEOADMIN_STRAPI_URL = originalStrapi;
    if (originalHono === undefined) delete process.env.EXPO_PUBLIC_FAMILYTREE_API_URL;
    else process.env.EXPO_PUBLIC_FAMILYTREE_API_URL = originalHono;
  });

  it('normalizes trailing slashes and falls back to the documented defaults', () => {
    expect(geoadminStrapiUrl()).toBe(STRAPI);
    expect(familytreeApiUrl()).toBe(HONO);

    delete process.env.EXPO_PUBLIC_GEOADMIN_STRAPI_URL;
    delete process.env.EXPO_PUBLIC_FAMILYTREE_API_URL;
    expect(geoadminStrapiUrl()).toBe('http://localhost:11000');
    expect(familytreeApiUrl()).toBe('http://localhost:13000');
  });
});

describe('loginWithGeoadmin', () => {
  const originalStrapi = process.env.EXPO_PUBLIC_GEOADMIN_STRAPI_URL;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_GEOADMIN_STRAPI_URL = STRAPI;
  });

  afterEach(() => {
    if (originalStrapi === undefined) delete process.env.EXPO_PUBLIC_GEOADMIN_STRAPI_URL;
    else process.env.EXPO_PUBLIC_GEOADMIN_STRAPI_URL = originalStrapi;
  });

  it('posts { identifier, password } to geoadmin_strapi /api/auth/local', async () => {
    const user = { id: 7, username: 'taluan', email: 'taluan@example.com' };
    const { calls, fetchImpl } = createFetchMock(() => ({ body: { jwt: 'jwt-geoadmin', user } }));

    const session = await loginWithGeoadmin('taluan@example.com', 'secret', fetchImpl);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${STRAPI}/api/auth/local`);
    expect(calls[0]?.method).toBe('POST');
    expect(calls[0]?.headers['Content-Type']).toBe('application/json');
    expect(calls[0]?.headers.Authorization).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? '{}')).toEqual({
      identifier: 'taluan@example.com',
      password: 'secret',
    });
    expect(session).toEqual({ jwt: 'jwt-geoadmin', user });
  });

  it('surfaces the Strapi error message and status', async () => {
    const { fetchImpl } = createFetchMock(() => ({
      status: 400,
      body: { data: null, error: { status: 400, name: 'ValidationError', message: 'Invalid identifier or password' } },
    }));

    await expect(loginWithGeoadmin('nobody', 'wrong', fetchImpl)).rejects.toMatchObject({
      name: 'GeoadminAuthError',
      status: 400,
      message: 'Invalid identifier or password',
    });
    await expect(loginWithGeoadmin('nobody', 'wrong', fetchImpl)).rejects.toBeInstanceOf(
      GeoadminAuthError,
    );
  });

  it('rejects a response without jwt', async () => {
    const { fetchImpl } = createFetchMock(() => ({ body: { user: { id: 1, username: 'x' } } }));
    await expect(loginWithGeoadmin('x', 'y', fetchImpl)).rejects.toBeInstanceOf(GeoadminAuthError);
  });

  it('checks the profile on geoadmin_strapi /api/users/me with the bearer jwt', async () => {
    const user = { id: 7, username: 'taluan', email: 'taluan@example.com' };
    const { calls, fetchImpl } = createFetchMock(() => ({ body: user }));

    await expect(fetchGeoadminProfile('jwt-geoadmin', fetchImpl)).resolves.toEqual(user);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${STRAPI}/api/users/me`);
    expect(calls[0]?.method).toBe('GET');
    expect(calls[0]?.headers.Authorization).toBe('Bearer jwt-geoadmin');
  });

  it('fails the profile check on a 401', async () => {
    const { fetchImpl } = createFetchMock(() => ({
      status: 401,
      body: { error: { status: 401, name: 'UnauthorizedError', message: 'Missing or invalid credentials' } },
    }));
    await expect(fetchGeoadminProfile('expired', fetchImpl)).rejects.toMatchObject({ status: 401 });
  });
});

describe('honoClient', () => {
  const originalHono = process.env.EXPO_PUBLIC_FAMILYTREE_API_URL;

  beforeEach(() => {
    process.env.EXPO_PUBLIC_FAMILYTREE_API_URL = HONO;
  });

  afterEach(() => {
    if (originalHono === undefined) delete process.env.EXPO_PUBLIC_FAMILYTREE_API_URL;
    else process.env.EXPO_PUBLIC_FAMILYTREE_API_URL = originalHono;
  });

  it('attaches Authorization: Bearer <geoadmin_jwt> to backend requests', async () => {
    const { calls, fetchImpl } = createFetchMock(() => ({ body: { data: [] } }));
    const client = createHonoClient({ getJwt: () => 'jwt-geoadmin', fetchImpl });

    await expect(client.get('/api/family-trees')).resolves.toEqual({ data: [] });

    expect(client.baseUrl).toBe(HONO);
    expect(calls[0]?.url).toBe(`${HONO}/api/family-trees`);
    expect(calls[0]?.method).toBe('GET');
    expect(calls[0]?.headers.Authorization).toBe('Bearer jwt-geoadmin');
  });

  it('serializes JSON bodies on mutations', async () => {
    const { calls, fetchImpl } = createFetchMock(() => ({ status: 201, body: { id: 1 } }));
    const client = createHonoClient({ getJwt: () => 'jwt-geoadmin', fetchImpl });

    await client.post('/api/persons', { firstName: 'An' });

    expect(calls[0]?.method).toBe('POST');
    expect(calls[0]?.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(calls[0]?.body ?? '{}')).toEqual({ firstName: 'An' });
  });

  it('refuses to call the backend without a jwt', async () => {
    const { calls, fetchImpl } = createFetchMock(() => ({ body: null }));
    const client = createHonoClient({ getJwt: () => null, fetchImpl });

    await expect(client.get('/api/family-trees')).rejects.toBeInstanceOf(HonoApiError);
    expect(calls).toHaveLength(0);
  });

  it('maps backend failures to HonoApiError', async () => {
    const { fetchImpl } = createFetchMock(() => ({ status: 403, body: { error: 'forbidden' } }));
    const client = createHonoClient({ getJwt: () => 'jwt-geoadmin', fetchImpl });

    await expect(client.get('/api/persons')).rejects.toMatchObject({ status: 403, message: 'forbidden' });
  });

  it('maps non-JSON 502 HTML responses to HonoApiError instead of SyntaxError', async () => {
    const { fetchImpl } = createFetchMock(() => ({
      status: 502,
      rawText: '<html><head><title>502 Bad Gateway</title></head><body><h1>502 Bad Gateway</h1></body></html>',
    }));
    const client = createHonoClient({ getJwt: () => 'jwt-geoadmin', fetchImpl });

    const error = await client.get('/api/family-trees').catch((err: unknown) => err);
    expect(error).toBeInstanceOf(HonoApiError);
    expect(error).toMatchObject({
      status: 502,
      message: 'FamilyTree backend lỗi HTTP 502',
    });
  });

  it('extracts nested { error: { message } } objects without producing [object Object]', async () => {
    const { fetchImpl } = createFetchMock(() => ({
      status: 422,
      body: { error: { code: 'VALIDATION_ERROR', message: 'Invalid birth year' } },
    }));
    const client = createHonoClient({ getJwt: () => 'jwt-geoadmin', fetchImpl });

    await expect(client.post('/api/persons', { firstName: 'An' })).rejects.toMatchObject({
      name: 'HonoApiError',
      status: 422,
      message: 'Invalid birth year',
    });
  });

  it('falls back to HTTP status message when { error } object has no message field', async () => {
    const { fetchImpl } = createFetchMock(() => ({
      status: 500,
      body: { error: { code: 'INTERNAL_FAILURE' } },
    }));
    const client = createHonoClient({ getJwt: () => 'jwt-geoadmin', fetchImpl });

    await expect(client.get('/api/family-trees')).rejects.toMatchObject({
      name: 'HonoApiError',
      status: 500,
      message: 'FamilyTree backend lỗi HTTP 500',
    });
  });

  it('keeps login on geoadmin_strapi and business calls on the Hono backend', async () => {
    process.env.EXPO_PUBLIC_GEOADMIN_STRAPI_URL = STRAPI;
    const user = { id: 7, username: 'taluan' };
    const { calls, fetchImpl } = createFetchMock((call) =>
      call.url.includes('/api/auth/local') ? { body: { jwt: 'jwt-geoadmin', user } } : { body: { ok: true } },
    );

    const session = await loginWithGeoadmin('taluan', 'secret', fetchImpl);
    const client = createHonoClient({ getJwt: () => session.jwt, fetchImpl });
    await client.get('/api/family-trees');

    expect(calls.map((call) => new URL(call.url).host)).toEqual(['strapi.test:11000', 'hono.test:13000']);
    expect(calls[0]?.headers.Authorization).toBeUndefined();
    expect(calls[1]?.headers.Authorization).toBe('Bearer jwt-geoadmin');
    expect(calls[1]?.url.startsWith(HONO)).toBe(true);
    delete process.env.EXPO_PUBLIC_GEOADMIN_STRAPI_URL;
  });
});
