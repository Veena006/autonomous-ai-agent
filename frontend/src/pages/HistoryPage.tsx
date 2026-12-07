import { PhasePlaceholder } from "@/components/ui/PhasePlaceholder";

export default function HistoryPage() {
  return (
    <PhasePlaceholder title="Execution history" phase={8}>
      <p>Previous runs loaded from GET /history.</p>
    </PhasePlaceholder>
  );
}
