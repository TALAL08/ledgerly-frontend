import { redirect } from "@tanstack/react-router";

import { ApiError, setAccessTokenProvider, setUnauthorizedHandler } from "@/services/api/apiClient";
import { authService } from "@/services/auth/authService";
import type { AuthTokenResponse } from "@/types/auth.types";

const STORAGE_KEY = "ledgerly.session";
const REFRESH_LOCK = "ledgerly.token-refresh";

// Access tokens live 15 minutes; refresh slightly before expiry so in-flight pages never 401.
const EXPIRY_BUFFER_MS = 60_000;

let refreshInFlight: Promise<string | null> | undefined;
let sessionExpiredHandler: (() => void) | undefined;
let expiryNotified = false;
let signingOut = false;

function readStoredSession(): AuthTokenResponse | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthTokenResponse>;
    if (
      typeof parsed.accessToken !== "string" ||
      typeof parsed.refreshToken !== "string" ||
      typeof parsed.expiresAt !== "string"
    ) {
      return null;
    }
    return parsed as AuthTokenResponse;
  } catch {
    return null;
  }
}

function hasFreshAccessToken(session: AuthTokenResponse): boolean {
  const expiresAt = Date.parse(session.expiresAt);
  return Number.isFinite(expiresAt) && expiresAt - EXPIRY_BUFFER_MS > Date.now();
}

export function setSession(tokens: AuthTokenResponse): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
  expiryNotified = false;
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export function isAuthenticated(): boolean {
  return readStoredSession() !== null;
}

/**
 * Registers what happens when the session can no longer be renewed (refresh token expired or
 * revoked). Called at most once per session; src/main.tsx sends the user to the login page.
 */
export function onSessionExpired(handler: () => void): void {
  sessionExpiredHandler = handler;
}

function endSession(): null {
  clearSession();
  if (!signingOut && !expiryNotified) {
    expiryNotified = true;
    sessionExpiredHandler?.();
  }
  return null;
}

function isRejectedRefresh(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.kind === "unauthorized" || error.kind === "validation")
  );
}

/**
 * Exchanges the refresh token for a new token pair. Resolves to the new access token, or null when
 * the refresh token is no longer accepted. Network and server errors are rethrown and keep the
 * session, so a dropped connection never signs the user out.
 */
function refreshSession(): Promise<string | null> {
  return (refreshInFlight ??= runRefresh().finally(() => {
    refreshInFlight = undefined;
  }));
}

async function runRefresh(): Promise<string | null> {
  const refreshTokenAtStart = readStoredSession()?.refreshToken;

  const refresh = async (): Promise<string | null> => {
    const current = readStoredSession();
    if (!current) return null;

    // Another tab refreshed while this one waited for the lock: use its tokens. Refresh tokens
    // are single-use, so refreshing again with the old one would be rejected.
    if (current.refreshToken !== refreshTokenAtStart && hasFreshAccessToken(current)) {
      return current.accessToken;
    }

    try {
      const tokens = await authService.refreshToken(current.refreshToken);
      setSession(tokens);
      return tokens.accessToken;
    } catch (error) {
      if (!isRejectedRefresh(error)) throw error;
      // A browser without Web Locks can still race another tab: keep its newer session.
      const latest = readStoredSession();
      if (latest && latest.refreshToken !== current.refreshToken && hasFreshAccessToken(latest)) {
        return latest.accessToken;
      }
      clearSession();
      return null;
    }
  };

  // Serialize refreshes across tabs that share this localStorage session.
  if (typeof navigator !== "undefined" && navigator.locks) {
    return navigator.locks.request(REFRESH_LOCK, refresh);
  }
  return refresh();
}

/** Token provider for every API request: refreshes ahead of expiry when needed. */
export async function getValidAccessToken(): Promise<string | null> {
  const session = readStoredSession();
  if (!session) return null;
  if (hasFreshAccessToken(session)) return session.accessToken;

  return (await refreshSession()) ?? endSession();
}

/** Runs when the API rejects a token with 401: refresh once so the request can be retried. */
async function renewAfterUnauthorized(rejectedToken: string): Promise<string | null> {
  const session = readStoredSession();
  if (!session) return endSession();
  // Another request already renewed the token while this one was in flight.
  if (session.accessToken !== rejectedToken && hasFreshAccessToken(session)) {
    return session.accessToken;
  }
  return (await refreshSession()) ?? endSession();
}

export async function signOut(): Promise<void> {
  signingOut = true;
  try {
    const session = readStoredSession();
    if (session) {
      // The logout endpoint needs a current access token; renew it first if it has expired.
      const accessToken = hasFreshAccessToken(session)
        ? session.accessToken
        : await refreshSession().catch(() => null);
      const refreshToken = readStoredSession()?.refreshToken;
      if (accessToken && refreshToken) await authService.logout(refreshToken, accessToken);
    }
  } catch {
    // The session is cleared regardless; the server record expires on its own.
  } finally {
    clearSession();
    signingOut = false;
  }
}

export function requireSession(returnTo: string): void {
  // Session lives in localStorage; the app is a client-side SPA, so this always runs in the browser.
  if (typeof window === "undefined") return;
  if (!isAuthenticated()) {
    throw redirect({ to: "/login", search: { redirect: returnTo } });
  }
}

if (typeof window !== "undefined") {
  setAccessTokenProvider(getValidAccessToken);
  setUnauthorizedHandler(renewAfterUnauthorized);
}
