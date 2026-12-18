import type { ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  XCircle,
} from "lucide-react";
import { cn } from "@/utils/cn";
import type { Tone } from "./Badge";

const icons = {
  neutral: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
};

const styles: Record<Tone, string> = {
  neutral: "border-blue-400/20 bg-blue-400/10 text-blue-200",
  success: "border-emerald-400/20 bg-emerald-400/10 text-emerald-200",
  warning: "border-amber-400/20 bg-amber-400/10 text-amber-200",
  error: "border-rose-400/20 bg-rose-400/10 text-rose-200",
};

export function Notice({
  tone = "neutral",
  title,
  children,
  className,
}: {
  tone?: Tone;
  title: string;
  children?: ReactNode;
  className?: string;
}) {
  const Icon = icons[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex gap-3 rounded-xl border p-4 backdrop-blur-md",
        styles[tone],
        className,
      )}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />

      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        {children && (
          <div className="mt-1 text-sm opacity-90">{children}</div>
        )}
      </div>
    </div>
  );
}