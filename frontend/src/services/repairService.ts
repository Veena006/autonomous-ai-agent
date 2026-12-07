import { request } from "@/api/client";
import { env } from "@/config/env";
import {
  projectRepairRequestSchema,
  repairResponseSchema,
  type ProjectRepairRequest,
} from "@/schemas/repair";

/**
 * POST /project/repair
 *
 * If the project needs packages, the response is status "awaiting_approval" with
 * `missing_dependencies` and NO proposal. Ask the user, then call again with
 * dependency_approved: true.
 *
 * NOTE: the backend currently expects `project_path`, a path on the SERVER.
 * A browser must never invent one. Phase 4 documents the upload endpoint the
 * backend needs; until it exists this is only callable with a path the
 * developer knows is valid on the server machine.
 */
export function startRepair(body: ProjectRepairRequest, signal?: AbortSignal) {
  const data = projectRepairRequestSchema.parse(body);
  return request(
    { method: "POST", url: "/project/repair", data, timeout: env.longRequestTimeoutMs, signal },
    repairResponseSchema,
  );
}

/**
 * POST /project/repair/{proposal_id}/approve
 * Applies the saved proposal, re-runs the project and may return a NEW proposal.
 * (A failed re-run that needs dependencies can also come back, see repairOutcome.)
 * Outcomes arrive as HTTP 200 with `status` / `repair_status`: read those.
 * There is no reject endpoint in the backend today.
 */
export function approveRepair(proposalId: string, signal?: AbortSignal) {
  return request(
    {
      method: "POST",
      url: `/project/repair/${encodeURIComponent(proposalId)}/approve`,
      timeout: env.longRequestTimeoutMs,
      signal,
    },
    repairResponseSchema,
  );
}
