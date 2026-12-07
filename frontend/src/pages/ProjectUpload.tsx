import { PhasePlaceholder } from "@/components/ui/PhasePlaceholder";

export default function ProjectUpload() {
  return (
    <PhasePlaceholder title="Upload your project" phase={4}>
      <p>ZIP drag-and-drop and project review. Needs a new backend upload endpoint.</p>
    </PhasePlaceholder>
  );
}
