import { PhasePlaceholder } from "@/components/ui/PhasePlaceholder";

export default function MissionControl() {
  return (
    <PhasePlaceholder title="Mission Control" phase={5}>
      <p>Choose a mission, then describe it in your own words.</p>
    </PhasePlaceholder>
  );
}
