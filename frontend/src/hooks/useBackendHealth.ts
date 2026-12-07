import { useCallback, useEffect, useState } from "react";
import { toApiError } from "@/api/client";
import type { ApiError } from "@/api/errors";
import { getHealth } from "@/services/healthService";

export type BackendStatus = "checking" | "online" | "offline";

export function useBackendHealth() {
  const [status, setStatus] = useState<BackendStatus>("checking");
  const [error, setError] = useState<ApiError | null>(null);

  const check = useCallback(async () => {
    setStatus("checking");
    setError(null);
    try {
      const res = await getHealth();
      if (res.status === "healthy") {
        setStatus("online");
      } else {
        setStatus("offline");
        setError(toApiError(new Error(`Unexpected health status: "${res.status}".`)));
      }
    } catch (e) {
      setStatus("offline");
      setError(toApiError(e));
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  return { status, error, recheck: check };
}
