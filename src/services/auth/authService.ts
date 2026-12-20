import { createApiClient } from "@/services/api/apiClient";
import { endpoints } from "@/services/api/endpoints";
import type { AuthLoginRequest, AuthTokenResponse } from "@/types/auth.types";

// Sign-in and refresh must never attach the stored token or trigger a refresh themselves:
// the refresh call would otherwise ask for a valid token and start another refresh.
const authClient = createApiClient({ getAccessToken: () => null, onUnauthorized: null });

export const authService = {
  login(data: AuthLoginRequest): Promise<AuthTokenResponse> {
    return authClient.post(endpoints.auth.login, data);
  },

  refreshToken(refreshToken: string): Promise<AuthTokenResponse> {
    return authClient.post(endpoints.auth.refreshToken, { refreshToken });
  },

  /** Revokes the refresh token on the server. The endpoint requires a current access token. */
  logout(refreshToken: string, accessToken: string): Promise<void> {
    return authClient.post(endpoints.auth.logout, { refreshToken }, { accessToken });
  },
};
