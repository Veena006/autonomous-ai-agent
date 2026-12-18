import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export type Tone = "neutral" | "success" | "warning" | "error";

const styles: Record<Tone, string> = {
  neutral: "border-slate-500/30 bg-slate-500/10 text-slate-300",
  success: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  warning: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  error: "border-rose-400/30 bg-rose-400/10 text-rose-300",
};

const dots: Record<Tone, string> = {
  neutral: "bg-slate-400",
  success: "bg-emerald-400",
  warning: "bg-amber-400",
  error: "bg-rose-400",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold",
        styles[tone],
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", dots[tone])} aria-hidden />
      {children}
    </span>
  );
}