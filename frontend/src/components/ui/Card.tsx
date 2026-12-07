import type { HTMLAttributes } from "react";
import { cn } from "@/utils/cn";

/** Cream panel with a stepped pixel outline. */
export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("pixel-box p-5", className)} {...rest}>
      {children}
    </div>
  );
}
