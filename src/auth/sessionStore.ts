import { useSyncExternalStore } from 'react';

import type { GeoadminUser } from './geoadminAuth';

/** How the current session was obtained. */
export type AuthMode = 'geoadmin' | 'demo';

/**
 * Immutable session snapshot consumed by the UI.
 *
 * `mode === null` means signed out. `mode === 'demo'` is the offline preview
 * entry used when `geoadmin_strapi` is unreachable: there is no JWT, so every
 * Hono backend request will refuse to run.
 */
export interface SessionState {
  readonly mode: AuthMode | null;
  readonly jwt: string | null;
  readonly user: GeoadminUser | null;
  readonly lastError: string | null;
}

export const SIGNED_OUT: SessionState = {
  mode: null,
  jwt: null,
  user: null,
  lastError: null,
};

/** Local-only user shown in the offline/demo preview. */
export const DEMO_USER: GeoadminUser = {
  id: 0,
  username: 'demo-preview',
  fullname: 'Xem trước ngoại tuyến',
};

let current: SessionState = SIGNED_OUT;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

/** Current snapshot, stable by reference until the next mutation. */
export function getSession(): SessionState {
  return current;
}

/** Subscribe to session changes; returns the unsubscribe function. */
export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Replace the whole session snapshot. */
export function setSession(next: SessionState): void {
  current = next;
  emit();
}

/** Store a JWT coming from `geoadmin_strapi` after a successful login. */
export function startGeoadminSession(jwt: string, user: GeoadminUser): void {
  setSession({ mode: 'geoadmin', jwt, user, lastError: null });
}

/** Enter the offline/demo preview: no JWT, Hono backend calls are not possible. */
export function startDemoSession(): void {
  setSession({ mode: 'demo', jwt: null, user: DEMO_USER, lastError: null });
}

/** Drop the session (also used when a stored JWT no longer validates). */
export function signOut(): void {
  setSession(SIGNED_OUT);
}

/** Keep the session but surface a non-fatal error (e.g. profile refresh failed). */
export function setSessionError(message: string | null): void {
  current = { ...current, lastError: message };
  emit();
}

/** True when a real (or demo) session is active. */
export function isSignedIn(state: SessionState = current): boolean {
  return state.mode !== null;
}

/** React hook over the module-level session store. */
export function useSession(): SessionState {
  return useSyncExternalStore(subscribeSession, getSession, getSession);
}
