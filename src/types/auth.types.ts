/** Sign in with an email address or a username. */
export interface AuthLoginRequest {
  email?: string;
  username?: string;
  password: string;
}

export interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}
