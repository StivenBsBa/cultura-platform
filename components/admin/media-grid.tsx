"use client";

import { useState } from "react";
import { normalizeSearchText, searchMatches } from "@/lib/utils/search";
import { useRouter } from "next/navigation";
import { MediaDeleteButton } from "@/components/admin/media-delete-button";
import { ImageUploader } from "@/components/admin/image-uploader";
import { EntityCard } from "@/components/ui/entity-card";
import { DetailModal } from "@/components/ui/detail-modal";
import { SearchInput } from "@/components/ui/search-input";
import { Input } from "@/components/ui/form-field";
import { Button } from "@/components/ui/button";
import { ActionGroup } from "@/components/ui/entity-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Alert, Box, Paper, Typography } from "@mui/material";

type Media = {
  id: string;
  url: string;
  alt: string | null;
  createdAt: string;
  owner: { name: string; email: string };
};

export function MediaGrid({ initial }: { initial: Media[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [selected, setSelected] = useState<Media | null>(null);
  const [editing, setEditing] = useState(false);
  const [alt, setAlt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [missingAlt, setMissingAlt] = useState(false);
  const term = normalizeSearchText(query);
  const visible = items.filter(
    (item) =>
      (!missingAlt || !item.alt?.trim()) &&
      [item.alt, item.owner.name, item.owner.email].some((value) => searchMatches(value, term)),
  );

  function closeDetails() {
    if (busy) return;
    setSelected(null);
    setAlt("");
    setEditing(false);
    setError("");
  }

  async function saveAlt() {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/admin/media/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alt }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error?.message ?? "No fue posible actualizar.");
      setItems((current) => current.map((item) => (item.id === selected.id ? result.data : item)));
      setSelected(result.data);
      setEditing(false);
    } catch (error) {
      setError(error instanceof Error ? error.message : "No fue posible actualizar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Paper
        component="section"
        sx={{
          p: 2.5,
          mb: 2,
          borderRadius: 1.5,
          border: "1px solid #dde4df",
          boxShadow: "0 8px 24px rgba(21,60,50,0.06)",
        }}
      >
        <Box component="h2" sx={{ mt: 0 }}>
          Subir imagen
        </Box>
        <ImageUploader kind="CATEGORY" onUploaded={() => router.refresh()} />
      </Paper>
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 1.5,
          my: 2,
          p: 1.5,
          bgcolor: "background.paper",
          border: "1px solid #dde4df",
          borderRadius: 1.5,
        }}
      >
        <SearchInput
          aria-label="Buscar imágenes"
          placeholder="Descripción o propietario"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onClear={() => setQuery("")}
        />
        <Box
          component="label"
          sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: 44 }}
        >
          <input
            type="checkbox"
            checked={missingAlt}
            onChange={(event) => setMissingAlt(event.target.checked)}
          />
          Sin descripción
        </Box>
        <Typography role="status">
          {visible.length} de {items.length} imágenes
        </Typography>
      </Box>
      {visible.length === 0 && (
        <EmptyState>
          {items.length
            ? "No hay imágenes que coincidan con los filtros."
            : "Todavía no hay imágenes."}
        </EmptyState>
      )}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2,minmax(0,1fr))",
            lg: "repeat(3,minmax(220px,1fr))",
            xl: "repeat(4,minmax(220px,1fr))",
          },
          gap: 2,
        }}
      >
        {visible.map((item) => (
          <EntityCard
            key={item.id}
            role="button"
            tabIndex={0}
            onClick={() => setSelected(item)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setSelected(item);
              }
            }}
          >
            <Box
              component="img"
              loading="lazy"
              src={item.url}
              alt={item.alt || `Imagen de ${item.owner.name || item.owner.email}`}
              width={900}
              height={600}
              sx={{
                width: "100%",
                height: "auto",
                aspectRatio: "16 / 10",
                borderRadius: 1,
                bgcolor: "#eef3f0",
                objectFit: "cover",
              }}
            />
            <h3>{item.alt || "Imagen sin descripción"}</h3>
            <Typography className="entity-card-summary">
              {item.owner.name || item.owner.email}
            </Typography>
            <Typography className="entity-card-meta">
              {new Intl.DateTimeFormat("es-CO", {
                dateStyle: "medium",
                timeZone: "America/Bogota",
              }).format(new Date(item.createdAt))}
            </Typography>
          </EntityCard>
        ))}
      </Box>
      {selected && (
        <DetailModal title={selected.alt || "Imagen"} onClose={closeDetails}>
          <Box
            component="img"
            src={selected.url}
            alt={selected.alt || `Imagen de ${selected.owner.name || selected.owner.email}`}
            width={1200}
            height={800}
            sx={{ width: "100%", maxHeight: "60vh", objectFit: "contain" }}
          />
          <Typography component="p" color="text.secondary">
            Propietario: {selected.owner.name || selected.owner.email}
          </Typography>
          {editing ? (
            <label>
              Descripción
              <Input
                autoFocus
                disabled={busy}
                maxLength={180}
                value={alt}
                onChange={(event) => setAlt(event.target.value)}
              />
            </label>
          ) : null}
          {error && <Alert severity="error">{error}</Alert>}
          <ActionGroup>
            <Button
              component="a"
              variant="outline"
              href={selected.url}
              target="_blank"
              rel="noreferrer"
            >
              Ver archivo
            </Button>
            {editing ? (
              <>
                <Button
                  variant="ghost"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEditing(false);
                    setError("");
                  }}
                >
                  Cancelar
                </Button>
                <Button type="button" loading={busy} onClick={() => void saveAlt()}>
                  Guardar
                </Button>
              </>
            ) : (
              <Button
                variant="outline"
                type="button"
                onClick={() => {
                  setAlt(selected.alt ?? "");
                  setEditing(true);
                }}
              >
                Editar descripción
              </Button>
            )}
            {!editing && (
              <MediaDeleteButton
                id={selected.id}
                name={selected.alt || "esta imagen"}
                onDeleted={() => {
                  setItems((current) => current.filter((item) => item.id !== selected.id));
                  closeDetails();
                }}
              />
            )}
            <Button variant="ghost" type="button" onClick={closeDetails} disabled={busy}>
              Cerrar
            </Button>
          </ActionGroup>
        </DetailModal>
      )}
    </>
  );
}
