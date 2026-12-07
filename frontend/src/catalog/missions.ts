import { Bug, Code2, PackagePlus, Play, ScanSearch, Wrench, type LucideIcon } from "lucide-react";
import type { AccentName } from "@/theme/tokens";

export type MissionId = "analyze" | "bugs" | "repair" | "feature" | "generate" | "execute";

/**
 * available   = a real backend endpoint does this today
 * partial     = an endpoint exists but covers only part of the mission
 * unavailable = no backend endpoint yet (card is shown, Start stays disabled)
 */
export type MissionSupport = "available" | "partial" | "unavailable";

export interface MissionDef {
  id: MissionId;
  title: string;
  description: string;
  accent: AccentName;
  icon: LucideIcon;
  support: MissionSupport;
  endpoint: string | null;
  supportNote: string;
}

export const missions: MissionDef[] = [
  {
    id: "analyze",
    title: "Analyze Project",
    description: "Understand the existing project architecture and explain its structure.",
    accent: "analyze",
    icon: ScanSearch,
    support: "unavailable",
    endpoint: null,
    supportNote: "No backend endpoint yet.",
  },
  {
    id: "bugs",
    title: "Find Bugs",
    description: "Identify errors and potential issues in the codebase.",
    accent: "bugs",
    icon: Bug,
    support: "unavailable",
    endpoint: null,
    supportNote: "No backend endpoint yet.",
  },
  {
    id: "repair",
    title: "Repair Project",
    description: "Diagnose errors and generate safe repair proposals.",
    accent: "repair",
    icon: Wrench,
    support: "available",
    endpoint: "POST /project/repair",
    supportNote: "Runs the project, then proposes a fix for approval.",
  },
  {
    id: "feature",
    title: "Add Feature",
    description: "Add new functionality to an existing project.",
    accent: "feature",
    icon: PackagePlus,
    support: "unavailable",
    endpoint: null,
    supportNote: "No backend endpoint yet.",
  },
  {
    id: "generate",
    title: "Generate Code",
    description: "Generate code based on your requirements.",
    accent: "generate",
    icon: Code2,
    support: "available",
    endpoint: "POST /generate",
    supportNote: "Generates code and runs it in the sandbox.",
  },
  {
    id: "execute",
    title: "Execute Project",
    description: "Run the project in the secure Docker sandbox.",
    accent: "execute",
    icon: Play,
    support: "partial",
    endpoint: "POST /project/repair",
    supportNote: "Runs the project, but a failing run also creates a repair proposal.",
  },
];
