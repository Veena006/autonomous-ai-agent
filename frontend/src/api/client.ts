import axios, { type AxiosRequestConfig } from "axios";
import type { z } from "zod";
import { env } from "@/config/env";
import { ApiError } from "./errors";

export const http = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: env.requestTimeoutMs,
  headers: { "Content-Type": "application/json" },
});

/** FastAPI sends `{ "detail": "..." }` (or a list for validation errors). */
function readDetail(data: unknown): string | undefined {
  if (data && typeof data === "object" && "detail" in data) {
    const detail = (data as { detail: unknown }).detail;
    if (typeof detail === "string") return detail;
    if (detail !== undefined) return JSON.stringify(detail);
  }
  return undefined;
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (axios.isCancel(error)) {
    return new ApiError("cancelled", "The request was cancelled.");
  }

  if (axios.isAxiosError(error)) {
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return new ApiError(
        "timeout",
        "The backend took too long to answer. The task may still be running on the server.",
      );
    }
    if (!error.response) {
      return new ApiError(
        "network",
        "Cannot reach the backend. Check that the FastAPI server is running and the API address is correct.",
      );
    }
    const detail = readDetail(error.response.data);
    const proxyHint =
      !detail && error.response.status >= 500
        ? " If you are using the dev proxy (/api), check that the FastAPI server is running."
        : "";
    return new ApiError("http", detail ?? `The backend returned an error (${error.response.status}).${proxyHint}`, {
      status: error.response.status,
      detail,
    });
  }

  return new ApiError("network", error instanceof Error ? error.message : "Unexpected error.");
}

/**
 * Send a request and validate the JSON against a Zod schema.
 * Anything that does not match becomes an `invalid_response` error,
 * so the UI never renders data it did not expect.
 */
export async function request<S extends z.ZodTypeAny>(
  config: AxiosRequestConfig,
  schema: S,
): Promise<z.infer<S>> {
  try {
    const response = await http.request(config);
    const result = schema.safeParse(response.data);
    if (!result.success) {
      throw new ApiError("invalid_response", "The backend response did not match the expected format.", {
        issues: result.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`),
      });
    }
    return result.data;
  } catch (error) {
    throw toApiError(error);
  }
}
