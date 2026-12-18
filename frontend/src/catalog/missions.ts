import {
  Bug,
  Code2,
  PackagePlus,
  Play,
  ScanSearch,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { AccentName } from "@/theme/tokens";

export type MissionId =
  | "analyze"
  | "bugs"
  | "repair"
  | "feature"
  | "generate"
  | "execute";

/**
 * available   = backend supports the core mission workflow
 * partial     = backend supports the workflow, but some steps need completion
 * unavailable = no backend implementation yet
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
    description:
      "Explore the project architecture, dependencies, files, and code structure.",
    accent: "analyze",
    icon: ScanSearch,
    support: "available",
    endpoint: "POST /tasks",
    supportNote: "Analyzes the uploaded project and generates a codebase report.",
  },
  {
    id: "bugs",
    title: "Find Bugs",
    description:
      "Scan the codebase to identify errors, potential bugs, and risky patterns.",
    accent: "bugs",
    icon: Bug,
    support: "available",
    endpoint: "POST /tasks",
    supportNote: "Runs the backend bug-detection workflow.",
  },
  {
    id: "repair",
    title: "Repair Project",
    description:
      "Diagnose project errors and prepare safe repair proposals.",
    accent: "repair",
    icon: Wrench,
    support: "partial",
    endpoint: "POST /tasks",
    supportNote:
      "Repair workflow exists; task-level proposal approval needs integration.",
  },
  {
    id: "feature",
    title: "Add Feature",
    description:
      "Plan and implement new functionality in an existing project.",
    accent: "feature",
    icon: PackagePlus,
    support: "partial",
    endpoint: "POST /tasks",
    supportNote:
      "Generates modification proposals; approval and application need integration.",
  },
  {
    id: "generate",
    title: "Generate Code",
    description:
      "Generate new code from your natural-language requirements.",
    accent: "generate",
    icon: Code2,
    support: "available",
    endpoint: "POST /tasks",
    supportNote: "Generates code and executes it in the sandbox.",
  },
  {
    id: "execute",
    title: "Execute Project",
    description:
      "Run the uploaded project inside the secure Docker sandbox.",
    accent: "execute",
    icon: Play,
    support: "partial",
    endpoint: "POST /tasks",
    supportNote:
      "Execution is implemented; dependency approval needs frontend integration.",
  },
];