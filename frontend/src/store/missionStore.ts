import { create } from "zustand";
import type { MissionId } from "@/catalog/missions";

/** Mission type and the user's instruction are deliberately separate values. */
interface MissionState {
  mission: MissionId | null;
  instruction: string;
  setMission: (mission: MissionId | null) => void;
  setInstruction: (instruction: string) => void;
  reset: () => void;
}

export const useMissionStore = create<MissionState>((set) => ({
  mission: null,
  instruction: "",
  setMission: (mission) => set({ mission }),
  setInstruction: (instruction) => set({ instruction }),
  reset: () => set({ mission: null, instruction: "" }),
}));
