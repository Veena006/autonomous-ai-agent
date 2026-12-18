import { z } from "zod";

export const characterSchema = z.enum(["girl", "boy"]);

export const userSchema = z.object({
  id: z.number(),
  email: z.string(),
  display_name: z.string(),
  character: characterSchema,
  created_at: z.string(),
});

export const authResponseSchema = z.object({
  token: z.string(),
  user: userSchema,
});

export const signupRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  display_name: z.string().min(1).max(40),
  character: characterSchema,
});

export const loginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(128),
});

export type User = z.infer<typeof userSchema>;
export type Character = z.infer<typeof characterSchema>;
export type AuthResponse = z.infer<typeof authResponseSchema>;