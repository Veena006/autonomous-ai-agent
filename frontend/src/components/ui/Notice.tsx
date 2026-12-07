import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/utils/cn";
import { palette, status, statusSoft } from "@/theme/tokens";
import { inkOn } from "@/utils/contrast";
import type { Tone } from "./Badge";

const icons = { neutral: Info, success: CheckCircle2, warning: AlertTriangle, error: XCircle };
const fills: Record<Tone, string> = { neutral: palette.cream, ...statusSoft };
const frames: Record<Tone, string> = { neutral: palette.cocoa, ...status };

export function Notice({ tone = "neutral", title, children, className }: { tone?: Tone; title: string; children?: ReactNode; className?: string }) {
  const Icon = icons[tone];
  const ink = inkOn(fills[tone]);
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("pixel-box flex gap-3 p-4", className)}
      style={{ background: fills[tone], color: ink, ["--frame" as string]: frames[tone] }}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="font-display text-lg font-semibold">{title}</p>
        {children && <div className="mt-1 text-sm">{children}</div>}
      </div>
    </div>
  );
}
