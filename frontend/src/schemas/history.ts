import { z } from "zod";

/**
 * GET /history -> { total, executions[] } (main.py).
 * Columns are verified against the executions table in database/db.py.
 * There is NO project name or mission column today.
 * created_at is SQLite CURRENT_TIMESTAMP: UTC, "YYYY-MM-DD HH:MM:SS" (see utils/date.ts).
 */
export const executionRecordSchema = z
  .object({
    id: z.number(),
    requirement: z.string(),
    generated_code: z.string().nullish(),
    final_code: z.string().nullish(),
    stdout: z.string().nullish(),
    stderr: z.string().nullish(),
    exit_code: z.number().nullable().optional(),
    // SQLite stores booleans as 0 / 1
    success: z.union([z.boolean(), z.number()]).transform((v) => Boolean(v)),
    repair_attempts: z.number(),
    created_at: z.string(),
  })
  .passthrough();

export const historyResponseSchema = z.object({
  total: z.number(),
  executions: z.array(executionRecordSchema),
});

export type ExecutionRecord = z.infer<typeof executionRecordSchema>;
export type HistoryResponse = z.infer<typeof historyResponseSchema>;
