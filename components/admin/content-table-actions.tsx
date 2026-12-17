"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { ContentAction } from "@/lib/permissions";
import { confirmAction, confirmDestructive, notifyAction } from "@/components/ui/confirm-action";
import { Button } from "@/components/ui/button";
import { Box } from "@mui/material";
type Row = { id: string; name: string; status: string; version: string; withdrawn: boolean };
export function ContentTableActions({
  row,
  kind,
  actions,
  editQuery,
  onChanged,
}: {
  row: Row;
  kind: "events" | "places";
  actions: ContentAction[];
  editQuery?: string;
  onChanged?: () => void;
}) {
  const router = useRouter();
  const editPath = kind === "events" ? "eventos" : "lugares";
  const refresh = () => (onChanged ? onChanged() : router.refresh());
  async function request(method: "PATCH" | "DELETE", body?: object) {
    const response = await fetch(`/api/v1/${kind}/${row.id}`, {
      method,
      headers: { "If-Match": JSON.stringify(row.version), "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok)
      throw new Error(result?.error?.message ?? "No fue posible completar la acción.");
  }
  async function remove() {
    if (
      !(await confirmDestructive(`¿Eliminar “${row.name}”?`, "Esta acción no se puede deshacer."))
    )
      return;
    try {
      await request("DELETE");
      await notifyAction("Eliminado", "success");
      refresh();
    } catch (error) {
      await notifyAction(
        "No se pudo eliminar",
        "error",
        error instanceof Error ? error.message : "Error inesperado",
      );
    }
  }
  async function changeStatus(status: "ARCHIVED" | "PUBLISHED") {
    const withdraw = status === "ARCHIVED" && actions.includes("WITHDRAW");
    const label = status === "PUBLISHED" ? "publicar" : withdraw ? "retirar" : "archivar";
    if (
      !(await confirmAction(
        `¿${label[0].toUpperCase()}${label.slice(1)} “${row.name}”?`,
        withdraw
          ? "El autor no podrá volver a publicar este contenido."
          : status === "ARCHIVED"
            ? "Dejará de aparecer en el catálogo."
            : "Será visible en el catálogo.",
        `Sí, ${label}`,
      ))
    )
      return;
    try {
      await request("PATCH", { status });
      await notifyAction(
        status === "PUBLISHED" ? "Publicado" : withdraw ? "Retirado" : "Archivado",
        "success",
      );
      refresh();
    } catch (error) {
      await notifyAction(
        "No se pudo cambiar el estado",
        "error",
        error instanceof Error ? error.message : "Error inesperado",
      );
    }
  }
  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        gap: 0.75,
        justifyContent: { xs: "flex-end", sm: "stretch" },
      }}
    >
      {actions.includes("EDIT") && (
        <Button
          component={Link}
          href={
            `/dashboard/gestion/${editPath}/${row.id}/editar` + (editQuery ? "?" + editQuery : "")
          }
          variant="ghost"
        >
          Editar
        </Button>
      )}
      {actions.includes("DELETE") && (
        <Button variant="ghost" type="button" onClick={() => void remove()}>
          Eliminar
        </Button>
      )}
      {actions.includes("PUBLISH") && (
        <Button variant="ghost" type="button" onClick={() => void changeStatus("PUBLISHED")}>
          Publicar
        </Button>
      )}
      {actions.includes("ARCHIVE") && (
        <Button variant="ghost" type="button" onClick={() => void changeStatus("ARCHIVED")}>
          Archivar
        </Button>
      )}
      {actions.includes("WITHDRAW") && (
        <Button variant="destructive" type="button" onClick={() => void changeStatus("ARCHIVED")}>
          Retirar
        </Button>
      )}
      {row.withdrawn && (
        <Box component="span" sx={{ fontWeight: 600, color: "error.main" }}>
          Retirado por administración
        </Box>
      )}
    </Box>
  );
}
