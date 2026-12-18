import { useEffect, useState } from "react";
import { getProfile } from "@/services/authService";
import { useAuthStore } from "@/store/authStore";

interface Props {
  children: React.ReactNode;
}

export function AuthBootstrap({ children }: Props) {
  const token = useAuthStore((state) => state.token);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const setUser = useAuthStore((state) => state.setUser);
  const clearSession = useAuthStore((state) => state.clearSession);

  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (!hasHydrated) return;

    let active = true;

    async function verifySession() {
      if (!token) {
        setVerified(true);
        return;
      }

      try {
        const user = await getProfile(token);

        if (active) {
          setUser(user);
          setVerified(true);
        }
      } catch {
        if (active) {
          clearSession();
          setVerified(true);
        }
      }
    }

    setVerified(false);
    void verifySession();

    return () => {
      active = false;
    };
  }, [hasHydrated, token, setUser, clearSession]);

  if (!hasHydrated || !verified) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p>Preparing AgentLab...</p>
      </div>
    );
  }

  return <>{children}</>;
}