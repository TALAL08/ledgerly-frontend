import { redirect } from "@tanstack/react-router";

import { setAccessTokenProvider } from "@/services/api/apiClient";
import { authService } from "@/services/auth/authService";
import type { AuthTokenResponse } from "@/types/auth.types";

const STORAGE_KEY = "ledgerly.session";

// Access tokens live 15 minutes; refresh slightly before expiry so in-flight pages never 401.
const EXPIRY_BUFFER_MS = 60_000;

let refreshPromise: Promise<boolean> | undefined;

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

export function setSession(tokens: AuthTokenResponse): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export function isAuthenticated(): boolean {
  return readStoredSession() !== null;
}

async function performRefresh(refreshToken: string): Promise<boolean> {
  try {
    setSession(await authService.refreshToken(refreshToken));
    return true;
  } catch {
    clearSession();
    return false;
  }
}

export async function getValidAccessToken(): Promise<string | null> {
  const session = readStoredSession();
  if (!session) return null;

  const expiresAt = Date.parse(session.expiresAt);
  if (Number.isFinite(expiresAt) && expiresAt - EXPIRY_BUFFER_MS > Date.now()) {
    return session.accessToken;
  }

  const refreshed = await (refreshPromise ??= performRefresh(session.refreshToken));
  try {
    return refreshed ? (readStoredSession()?.accessToken ?? null) : null;
  } finally {
    refreshPromise = undefined;
  }
}

export async function signOut(): Promise<void> {
  const session = readStoredSession();
  try {
    if (session) await authService.logout(session.refreshToken);
  } catch {
    // The session is cleared regardless; the server record expires on its own.
  }
  clearSession();
}

export function requireSession(returnTo: string): void {
  // Session lives in localStorage, which only exists in the browser. Data routes are
  // marked ssr: false, so this guard never runs on the server where no session exists.
  if (typeof window === "undefined") return;
  if (!isAuthenticated()) {
    throw redirect({ to: "/login", search: { redirect: returnTo } });
  }
}

if (typeof window !== "undefined") {
  setAccessTokenProvider(getValidAccessToken);
}
