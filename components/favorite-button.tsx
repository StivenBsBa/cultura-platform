"use client";

import dynamic from "next/dynamic";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Alert, Button, IconButton } from "@mui/material";
import { Heart } from "lucide-react";

const FavoriteAuthModal = dynamic(() =>
  import("@/components/auth/favorite-auth-modal").then((m) => m.FavoriteAuthModal),
);

type Props = {
  type: "event" | "place";
  targetId: string;
  saved: boolean;
  compact?: boolean;
  labelContext?: string;
};

export function FavoriteButton({ type, targetId, saved, compact = false, labelContext }: Props) {
  const router = useRouter();
  const { status } = useSession();
  const [override, setOverride] = useState<{ base: boolean; value: boolean } | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const inFlightRef = useRef(false);

  const isSaved = override && override.base === saved ? override.value : saved;

  async function toggle(afterLogin = false) {
    if (inFlightRef.current) return;
    setErrorMessage("");
    if (!isSaved && !afterLogin && status === "unauthenticated") {
      setShowLogin(true);
      return;
    }

    inFlightRef.current = true;
    setBusy(true);
    const removing = isSaved && !afterLogin;

    try {
      const data = { type, targetId };
      const response = removing
        ? await fetch("/api/v1/favorites?" + new URLSearchParams(data), { method: "DELETE" })
        : await fetch("/api/v1/favorites", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          });

      if (response.status === 401 && !removing && !afterLogin) {
        setShowLogin(true);
        return;
      }
      if (response.status === 404) {
        setErrorMessage("Este contenido ya no está disponible.");
        router.refresh();
        return;
      }
      if (!response.ok) throw new Error();

      setOverride({ base: saved, value: !removing });
      router.refresh();
    } catch {
      if (afterLogin || removing) router.refresh();
      setErrorMessage("No se pudo actualizar el favorito. Inténtalo de nuevo.");
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  const baseLabel = isSaved ? "Quitar de favoritos" : "Guardar en favoritos";
  const ariaLabel = labelContext ? `${baseLabel}: ${labelContext}` : baseLabel;

  return (
    <div>
      {compact ? (
        <IconButton
          type="button"
          onClick={() => void toggle()}
          disabled={busy}
          aria-busy={busy}
          aria-pressed={isSaved}
          aria-label={ariaLabel}
          title={baseLabel}
          sx={{
            width: 40,
            height: 40,
            bgcolor: isSaved ? "var(--cultura-terracotta)" : "rgba(255, 250, 241, 0.94)",
            color: isSaved ? "#fff" : "var(--cultura-forest)",
            border: "1px solid",
            borderColor: isSaved ? "var(--cultura-terracotta)" : "#d9e1dc",
            boxShadow: "0 2px 8px rgba(21, 60, 50, 0.14)",
            "&:hover": {
              bgcolor: isSaved ? "#913414" : "#fff",
              color: isSaved ? "#fff" : "var(--cultura-terracotta)",
            },
          }}
        >
          <Heart size={18} aria-hidden="true" fill={isSaved ? "currentColor" : "none"} />
        </IconButton>
      ) : (
        <Button
          type="button"
          variant={isSaved ? "contained" : "outlined"}
          color="primary"
          onClick={() => void toggle()}
          disabled={busy}
          aria-busy={busy}
          aria-pressed={isSaved}
          sx={{ minHeight: 44 }}
          startIcon={
            <Heart size={18} aria-hidden="true" fill={isSaved ? "currentColor" : "none"} />
          }
        >
          <span aria-live="polite">
            {busy
              ? isSaved
                ? "Quitando…"
                : "Guardando…"
              : isSaved
                ? "Quitar de favoritos"
                : "Guardar en favoritos"}
          </span>
        </Button>
      )}
      {showLogin && (
        <FavoriteAuthModal
          type={type}
          onClose={() => setShowLogin(false)}
          onLogin={() => {
            setShowLogin(false);
            void toggle(true);
          }}
        />
      )}
      {errorMessage && !compact && (
        <Alert severity="error" sx={{ mt: 1 }}>
          {errorMessage}
        </Alert>
      )}
    </div>
  );
}
