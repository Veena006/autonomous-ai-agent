import { Check } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/utils/cn";
import { accents } from "@/theme/tokens";
import { inkOn } from "@/utils/contrast";
import type { MissionDef } from "@/catalog/missions";

const supportTone = { available: "success", partial: "warning", unavailable: "neutral" } as const;
const supportLabel = { available: "Backend ready", partial: "Partly supported", unavailable: "Backend not available yet" } as const;

/** Mission card: coloured header whose text colour is computed from its own background. */
export function MissionTile({ mission, selected = false }: { mission: MissionDef; selected?: boolean }) {
  const bg = accents[mission.accent];
  const ink = inkOn(bg);
  return (
    <div className={cn("pixel-box flex flex-col overflow-visible", mission.support === "unavailable" && "opacity-90")} style={{ ["--frame" as string]: selected ? "#4A3A2E" : "#8C6B52" }}>
      <div className="flex items-center gap-3 p-4" style={{ background: bg, color: ink }}>
        <mission.icon className="h-8 w-8 shrink-0" aria-hidden strokeWidth={2.5} />
        <h3 className="font-display text-xl leading-tight">{mission.title}</h3>
        {selected && <Check className="ml-auto h-6 w-6" aria-label="Selected" />}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <p>{mission.description}</p>
        <div className="mt-auto space-y-1">
          <Badge tone={supportTone[mission.support]}>{supportLabel[mission.support]}</Badge>
          <p className="text-sm text-cocoa">
            {mission.endpoint ? `${mission.endpoint}. ` : ""}
            {mission.supportNote}
          </p>
        </div>
      </div>
    </div>
  );
}
