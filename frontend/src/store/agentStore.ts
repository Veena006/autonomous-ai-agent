import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { RepairResponse } from "@/schemas/repair";

/**
 * Keeps the latest repair response so the Review page survives a reload.
 * The backend has no "get proposal" endpoint yet, so this is the only copy.
 */
interface AgentState {
  lastRepair: RepairResponse | null;
  setLastRepair: (response: RepairResponse | null) => void;
}

export const useAgentStore = create<AgentState>()(
  persist(
    (set) => ({
      lastRepair: null,
      setLastRepair: (lastRepair) => set({ lastRepair }),
    }),
    { name: "agent-last-repair", storage: createJSONStorage(() => sessionStorage) },
  ),
);
