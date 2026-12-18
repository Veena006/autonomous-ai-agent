import { z } from "zod";
import { request } from "@/api/client";
import { projectSummarySchema, type ProjectSummary } from "@/schemas/project";

/** POST /projects — Upload and safely extract a ZIP archive. */
export function uploadProject(file: File, onProgress?: (percent: number) => void) {
  const formData = new FormData();
  formData.append("file", file);

  return request(
    {
      method: "POST",
      url: "/projects",
      data: formData,
      headers: {
        "Content-Type": undefined,
      },
      onUploadProgress: (event) => {
        if (event.total) {
          onProgress?.(Math.round((event.loaded * 100) / event.total));
        }
      },
    },
    projectSummarySchema,
  );
}

/** GET /projects/{project_id} — Retrieve a saved project summary. */
export function getProject(projectId: string): Promise<ProjectSummary> {
  return request(
    {
      method: "GET",
      url: `/projects/${encodeURIComponent(projectId)}`,
    },
    projectSummarySchema,
  );
}

/** DELETE /projects/{project_id} — Delete a saved project. */
export function deleteProject(projectId: string): Promise<unknown> {
  return request(
    {
      method: "DELETE",
      url: `/projects/${encodeURIComponent(projectId)}`,
    },
    z.unknown(),
  );
}