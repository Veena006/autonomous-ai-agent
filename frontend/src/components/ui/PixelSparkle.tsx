import { cn } from "@/utils/cn";

/** Tiny plus-shaped pixel star for decoration. */
export function PixelSparkle({ size = 4, color = "#E0BE7C", className, delay = 0 }: { size?: number; color?: string; className?: string; delay?: number }) {
  return (
    <svg viewBox="0 0 3 3" width={3 * size} height={3 * size} shapeRendering="crispEdges" aria-hidden className={cn("pixel-twinkle", className)} style={{ animationDelay: `${delay}s` }}>
      <rect x="1" y="0" width="1" height="3" fill={color} />
      <rect x="0" y="1" width="3" height="1" fill={color} />
    </svg>
  );
}
