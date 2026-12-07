import { z } from "zod";

// POST /generate  (CodeRequest in main.py)
export const generateRequestSchema = z.object({
  requirement: z.string().trim().min(1, "Describe what you want the agent to write."),
});

// Response keys are taken from main.py. Text fields are nullish because the
// executor result types were not shared.
export const generateResponseSchema = z
  .object({
    success: z.boolean(),
    generated_code: z.string().nullish(),
    final_code: z.string().nullish(),
    output: z.string().nullish(),
    error: z.string().nullish(),
    exit_code: z.number().nullable(),
    timed_out: z.boolean(),
  })
  .passthrough();

export type GenerateRequest = z.infer<typeof generateRequestSchema>;
export type GenerateResponse = z.infer<typeof generateResponseSchema>;
