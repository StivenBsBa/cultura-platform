"use client";

import dynamic from "next/dynamic";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useTransition, useState } from "react";
import { Button, Alert } from "@mui/material";
import { Heart } from "lucide-react";

const FavoriteAuthModal = dynamic(() =>
  import("@/components/auth/favorite-auth-modal").then((m) => m.FavoriteAuthModal),
);
type Props = { type: "event" | "place"; targetId: string; saved: boolean };

export function FavoriteButton({ type, targetId, saved }: Props) {
  const router = useRouter();
  const { status } = useSession();
  const [showLogin, setShowLogin] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);
  function toggle(afterLogin = false) {
    setError(false);
    if (!saved && !afterLogin && status === "unauthenticated") {
      setShowLogin(true);
      return;
    }
    startTransition(async () => {
      try {
        const data = { type, targetId };
        const response = saved
          ? await fetch("/api/v1/favorites?" + new URLSearchParams(data), { method: "DELETE" })
          : await fetch("/api/v1/favorites", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data),
            });
        if (response.status === 401 && !saved && !afterLogin) {
          setShowLogin(true);
          return;
        }
        if (!response.ok) throw new Error();
        router.refresh();
      } catch {
        if (afterLogin || saved) router.refresh();
        setError(true);
      }
    });
  }
  return (
    <div>
      <Button
        onClick={() => toggle()}
        disabled={pending}
        aria-busy={pending}
        sx={{ minHeight: 44 }}
        startIcon={<Heart size={18} fill={saved ? "currentColor" : "none"} />}
      >
        <span aria-live="polite">
          {pending
            ? saved
              ? "Quitando…"
              : "Guardando…"
            : saved
              ? "Quitar de favoritos"
              : "Guardar en favoritos"}
        </span>
      </Button>
      {showLogin && (
        <FavoriteAuthModal
          type={type}
          onClose={() => setShowLogin(false)}
          onLogin={() => {
            setShowLogin(false);
            toggle(true);
          }}
        />
      )}
      {error && (
        <Alert severity="error">No se pudo actualizar el favorito. Inténtalo de nuevo.</Alert>
      )}
    </div>
  );
}
