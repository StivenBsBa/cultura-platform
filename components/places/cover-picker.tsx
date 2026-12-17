"use client";
import { useState } from "react";
import { Box } from "@mui/material";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { mediaObjectUrl } from "@/lib/content/rich-text-media";

type Options = { items: { id: string; alt: string | null }[]; hasNext: boolean };
export function CoverPicker({
  disabled,
  onPick,
}: {
  disabled: boolean;
  onPick: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Options>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function load(next: number) {
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/api/v1/places/covers?pageSize=12&page=" + next);
      if (!response.ok) throw Error();
      setData((await response.json()).data);
      setPage(next);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        type="button"
        variant="outline"
        sx={{ mt: 1 }}
        disabled={disabled || busy}
        onClick={() => {
          setOpen(true);
          void load(1);
        }}
      >
        Elegir de la biblioteca
      </Button>
      {open && (
        <Modal title="Elegir portada" onClose={() => setOpen(false)}>
          {busy ? (
            <p role="status">Cargando imágenes…</p>
          ) : error ? (
            <p role="alert">
              No se pudieron cargar las imágenes.{" "}
              <Button onClick={() => void load(page)}>Reintentar</Button>
            </p>
          ) : (
            <>
              {!data?.items.length && <p>Aún no tienes imágenes disponibles.</p>}
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit,minmax(min(140px,100%),1fr))",
                  gap: 1,
                }}
              >
                {data?.items.map(({ id, alt }, i) => (
                  <Button
                    key={id}
                    variant="outline"
                    onClick={() => {
                      onPick(id);
                      setOpen(false);
                    }}
                  >
                    <Box
                      component="img"
                      alt={alt || "Imagen " + (i + 1)}
                      src={mediaObjectUrl(id)}
                      sx={{ width: "100%", height: 92, objectFit: "contain" }}
                    />
                  </Button>
                ))}
              </Box>
              {page > 1 && <Button onClick={() => void load(page - 1)}>Anterior</Button>}
              {data?.hasNext && <Button onClick={() => void load(page + 1)}>Siguiente</Button>}
            </>
          )}
        </Modal>
      )}
    </>
  );
}
