"use client";
import { useState } from "react";
import { Alert } from "@mui/material";
import { Button } from "@/components/ui/button";
import { ActionGroup } from "@/components/ui/entity-card";

export function MediaDeleteButton({
  id,
  onDeleted,
  busy,
  onBusy,
}: {
  id: string;
  onDeleted: () => void;
  busy: boolean;
  onBusy: (value: boolean) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  async function remove() {
    if (busy) return;
    onBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/admin/media/" + id, { method: "DELETE" });
      if (response.ok) {
        onDeleted();
        return;
      }
      const result = await response.json().catch(() => null);
      setError(
        response.status === 409
          ? result?.error?.message
          : "No se pudo eliminar la imagen. Actualiza o vuelve a intentarlo.",
      );
    } catch {
      setError("Revisa la conexión e inténtalo de nuevo.");
    } finally {
      onBusy(false);
    }
  }
  if (!confirm)
    return (
      <Button type="button" variant="destructive" onClick={() => setConfirm(true)}>
        Eliminar
      </Button>
    );
  return (
    <div>
      <Alert severity="warning">¿Eliminar definitivamente el archivo y su descripción?</Alert>
      {error && <Alert severity="error">{error}</Alert>}
      <ActionGroup>
        <Button
          type="button"
          autoFocus
          variant="outline"
          disabled={busy}
          onClick={() => setConfirm(false)}
        >
          Cancelar
        </Button>
        <Button type="button" variant="destructive" loading={busy} onClick={remove}>
          Sí, eliminar
        </Button>
      </ActionGroup>
    </div>
  );
}
