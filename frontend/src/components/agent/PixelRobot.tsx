import { palette } from "@/theme/tokens";
import { cn } from "@/utils/cn";

/** 16 x 15 pixel sprite. Letters map to colours below; "." is empty. */
const SPRITE = [
  "................",
  ".......hh.......",
  ".......oo.......",
  ".oooooooooooooo.",
  ".otttttttttttto.",
  ".ottbbbbbbbbtto.",
  ".ottbeebbeebtto.",
  ".ottbeebbeebtto.",
  ".ottbcbbbbcbtto.",
  ".ottbbeeeebbtto.",
  ".otttttttttttto.",
  ".oooooooooooooo.",
  "...oooooooooo...",
  "...otttttttto...",
  "....oo....oo....",
];

const COLORS: Record<string, string> = {
  o: palette.cocoa,
  t: palette.tan,
  b: palette.butter,
  e: palette.espresso,
  h: "#E0BE7C",
  c: "#D4A08F",
};

export function PixelRobot({ size = 8, bob = false, className }: { size?: number; bob?: boolean; className?: string }) {
  const rects: JSX.Element[] = [];
  SPRITE.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === ".") { x++; continue; }
      let run = 1;
      while (row[x + run] === ch) run++;
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={run} height={1} fill={COLORS[ch]} />);
      x += run;
    }
  });

  return (
    <svg
      viewBox="0 0 16 15"
      width={16 * size}
      height={15 * size}
      shapeRendering="crispEdges"
      role="img"
      aria-label="Friendly pixel robot"
      className={cn(bob && "pixel-bob", className)}
    >
      {rects}
    </svg>
  );
}
