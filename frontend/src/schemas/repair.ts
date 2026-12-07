import { z } from "zod";

/** POST /project/repair  (ProjectRepairRequest in main.py). Same limits as Pydantic. */
export const projectRepairRequestSchema = z.object({
  project_path: z.string().min(1),
  command: z.array(z.string().min(1)).min(1, "Add the command that runs your project."),
  requirement: z.string().trim().min(1, "Describe what the project should do."),
  dependency_approved: z.boolean().default(false),
  timeout: z.number().int().min(1).max(60).default(30),
});
export type ProjectRepairRequest = z.input<typeof projectRepairRequestSchema>;

/**
 * Output of prepare_repair() (project_modifier.py), verified.
 * `file` is an absolute path on the SERVER: never show it, use `failed_file` instead.
 * `diff` is a unified diff string ("--- Original" / "+++ Proposed Repair").
 */
export const repairProposalSchema = z
  .object({
    file: z.string(),
    original_code: z.string(),
    updated_code: z.string(),
    diff: z.string(),
    approved: z.boolean(),
    status: z.string(),
  })
  .passthrough();
export type RepairProposal = z.infer<typeof repairProposalSchema>;

/**
 * Output of run_project_workflow() (project_execution_workflow.py), verified.
 * It has three shapes, so only `success` and `status` are always present:
 *   status "completed" | "execution_failed": image, stdout, stderr, exit_code, timed_out, missing_dependencies
 *   status "awaiting_approval": missing_dependencies, message   (dependencies need approval)
 *   status "build_failed": error
 */
export const executionResultSchema = z
  .object({
    success: z.boolean(),
    status: z.string(),
    image: z.string().optional(),
    stdout: z.string().nullish(),
    stderr: z.string().nullish(),
    exit_code: z.number().nullable().optional(),
    timed_out: z.boolean().optional(),
    missing_dependencies: z.array(z.unknown()).optional(),
    error: z.unknown().optional(), // build_result["error"]: type not shared
    message: z.string().optional(),
  })
  .passthrough();
export type ExecutionResult = z.infer<typeof executionResultSchema>;

/**
 * One permissive shape for the responses of BOTH /project/repair and
 * /project/repair/{id}/approve. Many outcomes exist (see repairOutcome),
 * so everything beyond the execution fields is optional.
 */
export const repairResponseSchema = executionResultSchema
  .extend({
    repair_status: z.string().optional(),
    repair_attempts: z.number().optional(),
    max_repair_attempts: z.number().optional(),
    identical_errors: z.number().optional(),

    // present when a proposal is waiting for approval
    proposal_id: z.string().optional(),
    failed_file: z.string().optional(), // relative path inside the project
    attempt_number: z.number().optional(),
    workflow_started_at: z.string().optional(),
    repair_proposal: repairProposalSchema.optional(),

    // present on /approve responses
    previous_proposal_id: z.string().optional(),
    backup: z.string().optional(), // str(backup_path): a server path to the backup file
    reexecution: executionResultSchema.optional(),
  })
  .passthrough();
export type RepairResponse = z.infer<typeof repairResponseSchema>;

export type RepairOutcome =
  | "awaiting_approval" // a repair proposal is ready for review
  | "needs_dependency_approval" // project needs packages: ask, then call again with dependency_approved = true
  | "build_failed" // the project image could not be built
  | "not_needed" // the project ran without errors
  | "completed" // the approved fix worked
  | "limit_reached" // attempts, time budget or repeated-error limit hit
  | "failed" // backend could not continue
  | "unknown"; // a shape we have not seen: show the raw status, never guess

export function repairOutcome(r: RepairResponse): RepairOutcome {
  if (r.repair_status === "awaiting_approval" && r.proposal_id && r.repair_proposal) return "awaiting_approval";
  // Dependency approval comes straight from run_project_workflow, so it has no repair_status.
  if (r.status === "awaiting_approval" && !r.repair_status && r.missing_dependencies?.length) {
    return "needs_dependency_approval";
  }
  if (r.status === "build_failed") return "build_failed";
  if (r.repair_status === "not_needed") return "not_needed";
  if (r.repair_status === "completed") return "completed";
  if (
    r.repair_status === "limit_reached" ||
    r.repair_status === "time_budget_exceeded" ||
    r.repair_status === "repeated_error_limit_reached"
  ) {
    return "limit_reached";
  }
  if (r.repair_status === "failed" || ["not_found", "already_processed", "application_failed"].includes(r.status)) {
    return "failed";
  }
  return "unknown";
}
