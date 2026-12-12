"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { SessionProvider, useSession } from "next-auth/react";
import { ForcedPasswordChangeModal } from "@/components/auth/forced-password-change-modal";
export function AuthSessionProvider({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider refetchInterval={30} refetchWhenOffline={false}>
      <SessionSync />
      {children}
      <ForcedPasswordChangeModal />
    </SessionProvider>
  );
}

// Al perder la sesión, actualiza también el encabezado y los guards del servidor.
function SessionSync() {
  const { status } = useSession();
  const router = useRouter();
  const wasAuthenticated = useRef(false);
  useEffect(() => {
    if (status === "loading") return;
    if (wasAuthenticated.current && status === "unauthenticated") router.refresh();
    wasAuthenticated.current = status === "authenticated";
  }, [router, status]);
  return null;
}
