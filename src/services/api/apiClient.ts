import { apiConfig } from "./apiConfig";

export type ApiErrorKind =
  "configuration" | "network" | "response" | "unauthorized" | "forbidden" | "validation" | "http";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  readonly details?: unknown;

  constructor(
    message: string,
    kind: ApiErrorKind,
    options?: { status?: number; details?: unknown; cause?: unknown },
  ) {
    super(message, options?.cause === undefined ? undefined : { cause: options.cause });
    this.name = "ApiError";
    this.kind = kind;
    if (options?.status !== undefined) this.status = options.status;
    if (options?.details !== undefined) this.details = options.details;
  }
}

export type ApiQueryValue = string | number | boolean;
export type ApiQueryParams = Readonly<
  Record<string, ApiQueryValue | null | undefined | readonly (ApiQueryValue | null | undefined)[]>
>;

export interface ApiRequestOptions extends Omit<RequestInit, "body" | "method"> {
  params?: ApiQueryParams;
  body?: unknown;
  accessToken?: string;
}

export interface ApiClientConfig {
  baseUrl?: string;
  getAccessToken?: () => string | null | Promise<string | null>;
}

let tokenProvider: (() => string | null | Promise<string | null>) | undefined;

export function setAccessTokenProvider(
  provider: (() => string | null | Promise<string | null>) | undefined,
): void {
  // User-specific providers belong to this visitor's browser, never shared SSR module state.
  if (typeof window === "undefined") return;
  tokenProvider = provider;
}

function createRequestUrl(baseUrl: string, path: string, params?: ApiQueryParams): URL {
  const url = new URL(`${baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`);

  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null) continue;

    const values = Array.isArray(value) ? value : [value];
    for (const item of values) {
      if (item !== undefined && item !== null) {
        url.searchParams.append(key, String(item));
      }
    }
  }

  return url;
}

async function readResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("json")) return text;

  try {
    return JSON.parse(text) as unknown;
  } catch (cause) {
    throw new ApiError("The API returned an unreadable response.", "response", {
      status: response.status,
      cause,
    });
  }
}

function responseErrorMessage(payload: unknown, status: number): string {
  if (typeof payload === "string" && payload.trim()) return payload;
  if (typeof payload === "object" && payload !== null) {
    const body = payload as Record<string, unknown>;
    for (const key of ["message", "title", "detail"]) {
      const value = body[key];
      if (typeof value === "string" && value.trim()) return value;
    }
  }
  return `The request failed with status ${status}.`;
}

function responseErrorKind(status: number): ApiErrorKind {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 400 || status === 422) return "validation";
  return "http";
}

export function createApiClient(config: ApiClientConfig = {}) {
  const request = async <T>(
    method: string,
    path: string,
    options: ApiRequestOptions = {},
  ): Promise<T> => {
    const baseUrl = config.baseUrl?.trim() || apiConfig.baseUrl;
    if (!baseUrl) {
      throw new ApiError("Set VITE_API_BASE_URL before making API requests.", "configuration");
    }

    const { params, body, accessToken, ...init } = options;
    const token = accessToken ?? (await (config.getAccessToken ?? tokenProvider)?.());
    const headers = new Headers(init.headers);
    if (!headers.has("Accept")) headers.set("Accept", "application/json");
    if (body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    if (token) headers.set("Authorization", `Bearer ${token}`);

    const requestInit: RequestInit = {
      ...init,
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    };

    let response: Response;
    try {
      response = await fetch(createRequestUrl(baseUrl, path, params), requestInit);
    } catch (cause) {
      throw new ApiError(
        "Unable to reach Ledgerly. Check your internet connection and try again.",
        "network",
        {
          cause,
        },
      );
    }

    const payload = await readResponseBody(response);
    if (!response.ok) {
      throw new ApiError(
        responseErrorMessage(payload, response.status),
        responseErrorKind(response.status),
        {
          status: response.status,
          details: payload,
        },
      );
    }

    return payload as T;
  };

  return {
    request,
    get: <T>(path: string, options?: ApiRequestOptions) => request<T>("GET", path, options),
    post: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
      request<T>("POST", path, {
        ...options,
        ...(body === undefined ? {} : { body }),
      }),
    put: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
      request<T>("PUT", path, {
        ...options,
        ...(body === undefined ? {} : { body }),
      }),
    delete: <T>(path: string, options?: ApiRequestOptions) => request<T>("DELETE", path, options),
  };
}

export const apiClient = createApiClient();
