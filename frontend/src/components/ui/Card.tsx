import type { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

export function Card({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "glass-panel rounded-2xl border border-white/10 p-5 shadow-xl backdrop-blur-xl",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}