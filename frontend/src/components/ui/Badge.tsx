import type { ReactNode } from "react";
import { cn } from "@/utils/cn";
import { palette, status, statusSoft } from "@/theme/tokens";
import { inkOn } from "@/utils/contrast";

export type Tone = "neutral" | "success" | "warning" | "error";

const fills: Record<Tone, string> = { neutral: palette.sand, ...statusSoft };
const dots: Record<Tone, string> = { neutral: palette.cocoa, ...status };

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  const bg = fills[tone];
  return (
    <span className={cn("inline-flex items-center gap-2 border-2 px-2 py-0.5 font-display text-sm font-semibold", className)} style={{ background: bg, color: inkOn(bg), borderColor: dots[tone] }}>
      <span className="h-2 w-2" style={{ background: dots[tone] }} aria-hidden />
      {children}
    </span>
  );
}
