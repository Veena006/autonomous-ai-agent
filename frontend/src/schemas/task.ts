import { z } from "zod";

export const missionTypeSchema = z.enum([
  "analyze",
  "bugs",
  "repair",
  "feature",
  "generate",
  "execute",
]);

export const taskStatusSchema = z.enum([
  "queued",
  "running",
  "awaiting_approval",
  "completed",
  "failed",
  "cancelled",
]);

export const taskEventSchema = z.object({
  task_id: z.string(),
  seq: z.number(),
  ts: z.string(),
  stage: z.string(),
  state: z.string(),
  message: z.string(),
});

export const taskSchema = z.object({
  task_id: z.string(),
  user_id: z.number().nullable(),
  project_id: z.string().nullable(),
  project_name: z.string().nullable(),
  mission: missionTypeSchema,
  instruction: z.string(),
  command: z.array(z.string()).nullable(),
  dependency_approved: z.boolean(),
  timeout: z.number(),
  status: taskStatusSchema,
  stage: z.string(),
  result: z.unknown().nullable(),
  error: z.string().nullable(),
  cancel_requested: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const createTaskResponseSchema = z.object({
  task_id: z.string(),
  status: z.literal("queued"),
});

export const taskListResponseSchema = z.object({
  tasks: z.array(taskSchema),
});

export const cancelTaskResponseSchema = z.object({
  success: z.boolean(),
  status: z.string(),
});

export const taskDoneEventSchema = z.object({
  task_id: z.string(),
  status: taskStatusSchema,
  stage: z.string(),
});

export type MissionType = z.infer<typeof missionTypeSchema>;
export type TaskStatus = z.infer<typeof taskStatusSchema>;
export type Task = z.infer<typeof taskSchema>;
export type TaskEvent = z.infer<typeof taskEventSchema>;
export type TaskDoneEvent = z.infer<typeof taskDoneEventSchema>;