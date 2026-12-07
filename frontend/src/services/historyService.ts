import { request } from "@/api/client";
import { historyResponseSchema } from "@/schemas/history";

/** GET /history: latest 20 executions, no pagination parameters exist yet. */
export const getHistory = (signal?: AbortSignal) =>
  request({ method: "GET", url: "/history", signal }, historyResponseSchema);
