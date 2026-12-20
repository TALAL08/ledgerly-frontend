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

type AccessTokenProvider = () => string | null | Promise<string | null>;

/**
 * Called when the API rejects a request's bearer token with 401. Resolves to a new access token
 * to retry the request once with, or null when the session is over.
 */
export type UnauthorizedHandler = (rejectedToken: string) => Promise<string | null>;

export interface ApiClientConfig {
  baseUrl?: string;
  getAccessToken?: AccessTokenProvider;
  /** Overrides the shared 401 handler; null disables refresh-and-retry for this client. */
  onUnauthorized?: UnauthorizedHandler | null;
}

let tokenProvider: AccessTokenProvider | undefined;
let unauthorizedHandler: UnauthorizedHandler | undefined;

export function setAccessTokenProvider(provider: AccessTokenProvider | undefined): void {
  tokenProvider = provider;
}

export function setUnauthorizedHandler(handler: UnauthorizedHandler | undefined): void {
  unauthorizedHandler = handler;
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
    const url = createRequestUrl(baseUrl, path, params);
    const serializedBody = body === undefined ? undefined : JSON.stringify(body);

    const send = async (token: string | null | undefined): Promise<Response> => {
      const headers = new Headers(init.headers);
      if (!headers.has("Accept")) headers.set("Accept", "application/json");
      if (serializedBody !== undefined && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      if (token) headers.set("Authorization", `Bearer ${token}`);

      try {
        return await fetch(url, {
          ...init,
          method,
          headers,
          ...(serializedBody === undefined ? {} : { body: serializedBody }),
        });
      } catch (cause) {
        throw new ApiError(
          "Unable to reach Ledgerly. Check your internet connection and try again.",
          "network",
          { cause },
        );
      }
    };

    // An explicit accessToken is used as-is: no shared provider and no refresh-and-retry.
    const usesSharedAuth = accessToken === undefined;
    const token = usesSharedAuth ? await (config.getAccessToken ?? tokenProvider)?.() : accessToken;

    let response = await send(token);

    // The token was rejected (expired early, revoked, clock skew): refresh once and retry.
    const onUnauthorized =
      config.onUnauthorized === undefined ? unauthorizedHandler : config.onUnauthorized;
    if (response.status === 401 && token && usesSharedAuth && onUnauthorized) {
      const freshToken = await onUnauthorized(token);
      if (freshToken && freshToken !== token) response = await send(freshToken);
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
