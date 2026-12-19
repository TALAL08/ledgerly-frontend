import { apiClient } from "@/services/api/apiClient";
import { endpoints } from "@/services/api/endpoints";
import type { CreateUserRequest, UserDto, UserProfileDto } from "@/types/user.types";

export const userService = {
  getCurrent(): Promise<UserProfileDto> {
    return apiClient.get(endpoints.users.current);
  },

  updateCurrent(data: Pick<UserProfileDto, "displayName" | "email">): Promise<UserProfileDto> {
    return apiClient.put(endpoints.users.current, data);
  },

  list(): Promise<UserDto[]> {
    return apiClient.get(endpoints.users.list);
  },

  createAdmin(data: CreateUserRequest): Promise<UserDto> {
    return apiClient.post(endpoints.users.list, data);
  },
};
