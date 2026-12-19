export type UserRole = "SystemAdmin" | "Admin";

export interface UserProfileDto {
  id: string;
  displayName: string;
  email: string | null;
  username: string | null;
  role: UserRole;
}

export interface UserDto {
  id: string;
  displayName: string;
  username: string | null;
  email: string | null;
  role: UserRole;
  createdAt: string;
}

export interface CreateUserRequest {
  displayName: string;
  username: string;
  email?: string;
  password: string;
}
