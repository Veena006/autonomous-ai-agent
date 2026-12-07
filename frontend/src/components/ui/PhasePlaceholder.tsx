import type { ReactNode } from "react";
import { Card } from "./Card";
import { Badge } from "./Badge";

export function PhasePlaceholder({ title, phase, children }: { title: string; phase: number; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-4xl">{title}</h1>
      <Card>
        <Badge tone="warning">Planned for Phase {phase}</Badge>
        <div className="mt-3 space-y-2 text-cocoa">{children}</div>
      </Card>
    </div>
  );
}
