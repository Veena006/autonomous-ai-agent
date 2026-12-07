import { APP_NAME } from "@/config/env";
import { PixelRobot } from "@/components/agent/PixelRobot";

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <PixelRobot size={3} />
      <span className="font-display text-2xl font-bold leading-none tracking-wide">{APP_NAME}</span>
    </span>
  );
}
