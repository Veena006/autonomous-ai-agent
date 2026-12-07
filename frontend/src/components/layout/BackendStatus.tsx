import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { useBackendHealth } from "@/hooks/useBackendHealth";

/** Calls the real GET /health. Click to check again. */
export function BackendStatus() {
  const { status, error, recheck } = useBackendHealth();

  return (
    <button
      type="button"
      onClick={() => void recheck()}
      title={error ? error.message : "Check backend connection"}
      className="rounded-full focus-visible:outline-offset-2"
    >
      {status === "checking" && (
        <Badge>
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Checking backend
        </Badge>
      )}
      {status === "online" && <Badge tone="success">Backend online</Badge>}
      {status === "offline" && <Badge tone="error">Backend offline</Badge>}
    </button>
  );
}
