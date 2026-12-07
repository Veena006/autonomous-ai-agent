import { request } from "@/api/client";
import { healthResponseSchema, rootResponseSchema } from "@/schemas/health";

export const getRoot = () => request({ method: "GET", url: "/" }, rootResponseSchema);

export const getHealth = () =>
  request({ method: "GET", url: "/health", timeout: 8_000 }, healthResponseSchema);
