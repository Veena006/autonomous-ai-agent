import { z } from "zod";

const envSchema = z.object({
  VITE_API_BASE_URL: z.string().default("/api"),
  VITE_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(30_000),
  VITE_LONG_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(300_000),
});

const parsed = envSchema.parse(import.meta.env);

export const env = {
  apiBaseUrl: parsed.VITE_API_BASE_URL.replace(/\/+$/, ""),
  requestTimeoutMs: parsed.VITE_REQUEST_TIMEOUT_MS,
  longRequestTimeoutMs: parsed.VITE_LONG_REQUEST_TIMEOUT_MS,
} as const;

export const APP_NAME = "Agent Workshop"; // placeholder name: change in one place
