import { z } from "zod";

export const projectTreeEntrySchema = z.object({
  path: z.string(),
  type: z.enum(["file", "dir"]),
  size: z.number().optional(),
});

export const projectLanguageSchema = z.object({
  language: z.string(),
  files: z.number().int().nonnegative(),
});

export const projectSummarySchema = z.object({
  project_id: z.string(),
  name: z.string(),
  created_at: z.string(),
  file_count: z.number().int().nonnegative(),
  directory_count: z.number().int().nonnegative(),
  languages: z.array(projectLanguageSchema),
  dependency_files: z.array(z.string()),
  packages: z.array(z.string()),
  run_command_suggestions: z.array(z.array(z.string())),
  tree: z.array(projectTreeEntrySchema),
  tree_truncated: z.boolean(),
  repair_supported: z.boolean(),
  warnings: z.array(z.string()),
});

export type ProjectSummary = z.infer<typeof projectSummarySchema>;