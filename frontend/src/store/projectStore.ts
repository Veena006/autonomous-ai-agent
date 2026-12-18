import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { ProjectSummary } from "@/schemas/project";

interface ProjectState {
  project: ProjectSummary | null;
  setProject: (project: ProjectSummary) => void;
  clearProject: () => void;
}

export const useProjectStore = create<ProjectState>()(
  persist(
    (set) => ({
      project: null,
      setProject: (project) => set({ project }),
      clearProject: () => set({ project: null }),
    }),
    {
      name: "agent-selected-project",
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);