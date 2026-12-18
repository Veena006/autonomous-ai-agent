import { http, request, toApiError } from "@/api/client";
import {
  cancelTaskResponseSchema,
  createTaskResponseSchema,
  taskListResponseSchema,
  taskSchema,
  taskEventSchema,
  taskDoneEventSchema,
  type Task,
  type TaskEvent,
  type TaskDoneEvent,
  type MissionType,
} from "@/schemas/task";

const authHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

export interface CreateTaskInput {
  project_id?: string;
  mission: MissionType;
  instruction: string;
  command?: string[];
  dependency_approved?: boolean;
  timeout?: number;
}

export interface TaskEventHandlers {
  onProgress?: (event: TaskEvent) => void;
  onDone?: (event: TaskDoneEvent) => void;
}

/** POST /tasks */
export function createTask(
  token: string,
  data: CreateTaskInput,
): Promise<{ task_id: string; status: "queued" }> {
  return request(
    {
      method: "POST",
      url: "/tasks",
      headers: authHeaders(token),
      data,
    },
    createTaskResponseSchema,
  );
}

/** GET /tasks/{task_id} */
export function getTask(token: string, taskId: string): Promise<Task> {
  return request(
    {
      method: "GET",
      url: `/tasks/${encodeURIComponent(taskId)}`,
      headers: authHeaders(token),
    },
    taskSchema,
  );
}

/** GET /tasks */
export function listTasks(
  token: string,
  limit = 20,
  offset = 0,
): Promise<{ tasks: Task[] }> {
  return request(
    {
      method: "GET",
      url: "/tasks",
      headers: authHeaders(token),
      params: { limit, offset },
    },
    taskListResponseSchema,
  );
}

/** POST /tasks/{task_id}/cancel */
export function cancelTask(
  token: string,
  taskId: string,
) {
  return request(
    {
      method: "POST",
      url: `/tasks/${encodeURIComponent(taskId)}/cancel`,
      headers: authHeaders(token),
    },
    cancelTaskResponseSchema,
  );
}

/**
 * GET /tasks/{task_id}/events
 *
 * Uses fetch instead of EventSource so the Bearer token
 * can be attached to the streaming request.
 */
export async function streamTaskEvents(
  token: string,
  taskId: string,
  handlers: TaskEventHandlers,
  signal?: AbortSignal,
): Promise<void> {
  const baseURL = (http.defaults.baseURL ?? "").replace(/\/$/, "");
  const url = `${baseURL}/tasks/${encodeURIComponent(taskId)}/events`;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "text/event-stream",
      },
      signal,
    });

    if (!response.ok) {
      let message = `Task event stream failed (${response.status}).`;

      try {
        const body: unknown = await response.json();
        if (
          body &&
          typeof body === "object" &&
          "detail" in body &&
          typeof body.detail === "string"
        ) {
          message = body.detail;
        }
      } catch {
        // Keep the fallback message.
      }

      throw new Error(message);
    }

    if (!response.body) {
      throw new Error("The backend did not provide a readable event stream.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let buffer = "";

    const processBlock = (block: string) => {
      let eventName = "message";
      let data = "";

      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith(":")) continue;

        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          data += line.slice(5).trim();
        }
      }

      if (!data) return;

      let parsed: unknown;

      try {
        parsed = JSON.parse(data);
      } catch {
        return;
      }

      if (eventName === "progress") {
        const result = taskEventSchema.safeParse(parsed);
        if (result.success) {
          handlers.onProgress?.(result.data);
        }
      }

      if (eventName === "done") {
        const result = taskDoneEventSchema.safeParse(parsed);
        if (result.success) {
          handlers.onDone?.(result.data);
        }
      }
    };

    try {
      while (true) {
        const { value, done } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() ?? "";

        for (const block of blocks) {
          processBlock(block);
        }
      }

      buffer += decoder.decode();

      if (buffer.trim()) {
        processBlock(buffer);
      }
    } finally {
      reader.releaseLock();
    }
  } catch (error) {
    if (signal?.aborted) return;
    throw toApiError(error);
  }
}