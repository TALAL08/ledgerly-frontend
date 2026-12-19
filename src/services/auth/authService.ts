import { apiClient } from "@/services/api/apiClient";
import { endpoints } from "@/services/api/endpoints";
import type { AuthLoginRequest, AuthTokenResponse } from "@/types/auth.types";

export const authService = {
  login(data: AuthLoginRequest): Promise<AuthTokenResponse> {
    return apiClient.post(endpoints.auth.login, data);
  },

  refreshToken(refreshToken: string): Promise<AuthTokenResponse> {
    return apiClient.post(endpoints.auth.refreshToken, { refreshToken });
  },

  logout(refreshToken: string): Promise<void> {
    return apiClient.post(endpoints.auth.logout, { refreshToken });
  },
};
