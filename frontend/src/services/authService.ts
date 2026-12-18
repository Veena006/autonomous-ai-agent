import { z } from "zod";
import { request } from "@/api/client";

import {
  authResponseSchema,
  userSchema,
  type AuthResponse,
  type User,
  type Character,
} from "@/schemas/auth";

const authHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

/** POST /auth/signup */
export function signup(data: {
  email: string;
  password: string;
  display_name: string;
  character: Character;
}): Promise<AuthResponse> {
  return request(
    {
      method: "POST",
      url: "/auth/signup",
      data,
    },
    authResponseSchema,
  );
}

/** POST /auth/login */
export function login(data: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return request(
    {
      method: "POST",
      url: "/auth/login",
      data,
    },
    authResponseSchema,
  );
}

/** GET /auth/me */
export function getProfile(token: string): Promise<User> {
  return request(
    {
      method: "GET",
      url: "/auth/me",
      headers: authHeaders(token),
    },
    userSchema,
  );
}

/** PATCH /auth/me */
export function updateProfile(
  token: string,
  data: {
    display_name?: string;
    character?: Character;
  },
): Promise<User> {
  return request(
    {
      method: "PATCH",
      url: "/auth/me",
      headers: authHeaders(token),
      data,
    },
    userSchema,
  );
}

/** POST /auth/logout */
export function logout(token: string): Promise<unknown> {
  return request(
    {
      method: "POST",
      url: "/auth/logout",
      headers: authHeaders(token),
    },
    z.unknown(),
  );
}