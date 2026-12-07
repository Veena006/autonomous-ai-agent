import { request } from "@/api/client";
import { env } from "@/config/env";
import { generateRequestSchema, generateResponseSchema, type GenerateRequest } from "@/schemas/generate";

/** POST /generate: Gemini writes code, Docker runs it. Can take a while. */
export function generateCode(body: GenerateRequest, signal?: AbortSignal) {
  const data = generateRequestSchema.parse(body);
  return request(
    { method: "POST", url: "/generate", data, timeout: env.longRequestTimeoutMs, signal },
    generateResponseSchema,
  );
}
