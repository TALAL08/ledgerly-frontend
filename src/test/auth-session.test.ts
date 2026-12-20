import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const STORAGE_KEY = "ledgerly.session";
const BASE_URL = "https://api.example.test/api";

type Session = { accessToken: string; refreshToken: string; expiresAt: string };

function storeSession(session: Session) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

function storedSession(): Session | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? (JSON.parse(raw) as Session) : null;
}

const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

type Call = { path: string; auth: string | null; body: string | undefined };

/** Fake API: /auth/refresh-token rotates tokens once; other paths need the current access token. */
function fakeApi(options: { refresh?: "ok" | "reject" | "network" } = {}) {
  const calls: Call[] = [];
  let validAccess = "access-1";
  let validRefresh = "refresh-1";
  let generation = 1;

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const path = url.pathname.replace(/^\/api/, "");
    const auth = new Headers(init?.headers).get("Authorization");
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ path, auth, body });

    if (path === "/auth/refresh-token") {
      if (options.refresh === "network") throw new TypeError("Failed to fetch");
      const sent = (JSON.parse(body ?? "{}") as { refreshToken?: string }).refreshToken;
      if (options.refresh === "reject" || sent !== validRefresh) {
        return json({ title: "Refresh token is invalid or expired." }, 401);
      }
      generation += 1;
      validAccess = `access-${generation}`;
      validRefresh = `refresh-${generation}`;
      return json({ accessToken: validAccess, refreshToken: validRefresh, expiresAt: inMinutes(15) });
    }

    if (auth !== `Bearer ${validAccess}`) return json({ title: "Unauthorized" }, 401);
    return json({ ok: true, path });
  });

  vi.stubGlobal("fetch", fetchMock);
  return {
    calls,
    refreshCalls: () => calls.filter((c) => c.path === "/auth/refresh-token"),
    revokeAccessToken: () => {
      validAccess = "revoked";
    },
  };
}

async function loadModules() {
  vi.resetModules();
  const session = await import("@/services/auth/authSession");
  const { createApiClient } = await import("@/services/api/apiClient");
  return { ...session, api: createApiClient({ baseUrl: BASE_URL }) };
}

// The auth service posts through its own client, which reads the configured base URL.
vi.mock("@/services/api/apiConfig", () => ({
  apiConfig: { baseUrl: "https://api.example.test/api", currency: "PKR" },
  getConfiguredCurrency: () => "PKR",
}));

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Auth session refresh", () => {
  it("refreshes an expired access token once and retries with the new one", async () => {
    const server = fakeApi();
    storeSession({ accessToken: "access-1", refreshToken: "refresh-1", expiresAt: inMinutes(-1) });
    const { api } = await loadModules();

    await expect(api.get("/customers")).resolves.toEqual({ ok: true, path: "/customers" });

    // Regression: the refresh request must not itself ask for a token and start another refresh.
    expect(server.refreshCalls()).toHaveLength(1);
    expect(server.refreshCalls()[0]?.auth).toBeNull();
    expect(server.calls.at(-1)?.auth).toBe("Bearer access-2");
    expect(storedSession()?.refreshToken).toBe("refresh-2");
  });

  it("shares one refresh between parallel requests", async () => {
    const server = fakeApi();
    storeSession({ accessToken: "access-1", refreshToken: "refresh-1", expiresAt: inMinutes(-1) });
    const { api } = await loadModules();

    await Promise.all([api.get("/customers"), api.get("/vendors"), api.get("/dashboard")]);

    expect(server.refreshCalls()).toHaveLength(1);
  });

  it("refreshes and retries once when the API rejects a token that looked valid", async () => {
    const server = fakeApi();
    storeSession({ accessToken: "access-1", refreshToken: "refresh-1", expiresAt: inMinutes(10) });
    const { api } = await loadModules();
    server.revokeAccessToken();

    await expect(api.get("/customers")).resolves.toEqual({ ok: true, path: "/customers" });
    expect(server.refreshCalls()).toHaveLength(1);
  });

  it("ends the session once when the refresh token is rejected", async () => {
    const server = fakeApi({ refresh: "reject" });
    storeSession({ accessToken: "access-1", refreshToken: "refresh-1", expiresAt: inMinutes(-1) });
    const { api, onSessionExpired } = await loadModules();
    const expired = vi.fn();
    onSessionExpired(expired);

    const results = await Promise.allSettled([api.get("/customers"), api.get("/vendors")]);

    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect(server.refreshCalls()).toHaveLength(1);
    expect(storedSession()).toBeNull();
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it("keeps the session when the refresh fails because the network is down", async () => {
    fakeApi({ refresh: "network" });
    storeSession({ accessToken: "access-1", refreshToken: "refresh-1", expiresAt: inMinutes(-1) });
    const { api, onSessionExpired } = await loadModules();
    const expired = vi.fn();
    onSessionExpired(expired);

    await expect(api.get("/customers")).rejects.toMatchObject({ kind: "network" });
    expect(storedSession()?.refreshToken).toBe("refresh-1");
    expect(expired).not.toHaveBeenCalled();
  });

  it("uses tokens another tab already refreshed instead of reusing a spent refresh token", async () => {
    const server = fakeApi();
    storeSession({ accessToken: "access-1", refreshToken: "refresh-1", expiresAt: inMinutes(-1) });
    const { api } = await loadModules();

    // Another tab rotates the tokens while this tab's refresh request is on its way.
    const originalFetch = globalThis.fetch;
    let rotated = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (!rotated && String(input).endsWith("/auth/refresh-token")) {
          rotated = true;
          await originalFetch(input, {
            ...init,
            body: JSON.stringify({ refreshToken: "refresh-1" }),
          }).then(async (r) => storeSession((await r.json()) as Session));
        }
        return originalFetch(input, init);
      }),
    );

    await expect(api.get("/customers")).resolves.toEqual({ ok: true, path: "/customers" });
    expect(storedSession()?.refreshToken).toBe("refresh-2");
    expect(server.calls.at(-1)?.auth).toBe("Bearer access-2");
  });

  it("does not report an expired session when the user signs out", async () => {
    fakeApi({ refresh: "reject" });
    storeSession({ accessToken: "access-1", refreshToken: "refresh-1", expiresAt: inMinutes(-1) });
    const { signOut, onSessionExpired } = await loadModules();
    const expired = vi.fn();
    onSessionExpired(expired);

    await signOut();

    expect(storedSession()).toBeNull();
    expect(expired).not.toHaveBeenCalled();
  });
});
