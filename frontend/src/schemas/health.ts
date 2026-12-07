import { z } from "zod";

// GET /  -> { message, status }
export const rootResponseSchema = z.object({ message: z.string(), status: z.string() }).passthrough();

// GET /health -> { status }
export const healthResponseSchema = z.object({ status: z.string() }).passthrough();

export type RootResponse = z.infer<typeof rootResponseSchema>;
export type HealthResponse = z.infer<typeof healthResponseSchema>;
