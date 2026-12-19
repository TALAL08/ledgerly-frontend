import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, createApiClient, setAccessTokenProvider } from "@/services/api/apiClient";

afterEach(() => {
  setAccessTokenProvider(undefined);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("API client", () => {
  it("adds query parameters and a centrally supplied bearer token", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) =>
        new Response(JSON.stringify([{ id: "customer-1" }]), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const client = createApiClient({
      baseUrl: "https://api.example.test/api",
      getAccessToken: () => "test-token",
    });

    const customers = await client.get<Array<{ id: string }>>("/customers", {
      params: { page: 2, sort: "name", status: ["active", "new"] },
    });

    const call = fetchMock.mock.calls[0];
    expect(call).toBeDefined();
    const input = call?.[0];
    const init = call?.[1];
    expect(input).toBeDefined();
    const url = new URL(String(input));
    expect(url.pathname).toBe("/api/customers");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.getAll("status")).toEqual(["active", "new"]);
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer test-token");
    expect(customers).toEqual([{ id: "customer-1" }]);
  });

  it("uses the shared browser token provider for authorized API calls", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(null, { status: 204 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    setAccessTokenProvider(() => "browser-token");

    const client = createApiClient({ baseUrl: "https://api.example.test/api" });
    await client.get("/customers");

    const call = fetchMock.mock.calls[0];
    expect(call).toBeDefined();
    expect(new Headers(call?.[1]?.headers).get("Authorization")).toBe("Bearer browser-token");
  });

  it("converts validation responses into a consistent API error", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ title: "Name is required." }), {
          status: 422,
          headers: { "content-type": "application/problem+json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const client = createApiClient({ baseUrl: "https://api.example.test/api" });

    await expect(client.post("/customers", { name: "" })).rejects.toMatchObject({
      name: "ApiError",
      kind: "validation",
      status: 422,
      message: "Name is required.",
    } satisfies Partial<ApiError>);
  });

  it("classifies unauthorized responses for consistent sign-in handling", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ message: "Please sign in." }), {
          status: 401,
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const client = createApiClient({ baseUrl: "https://api.example.test/api" });

    await expect(client.get("/dashboard/summary")).rejects.toMatchObject({
      kind: "unauthorized",
      status: 401,
    });
  });

  it("reports a clear configuration error when no API URL is set", async () => {
    const client = createApiClient({ baseUrl: "" });

    await expect(client.get("/customers")).rejects.toMatchObject({
      kind: "configuration",
      message: "Set VITE_API_BASE_URL before making API requests.",
    });
  });
});
