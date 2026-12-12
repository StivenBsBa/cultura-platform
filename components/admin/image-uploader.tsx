"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from "react";
import { Button } from "@/components/ui/button";
import { ActionGroup } from "@/components/ui/entity-card";
import { Box, Dialog, DialogContent, DialogTitle, Typography } from "@mui/material";
const types = ["image/jpeg", "image/png", "image/webp"];
const avatarSize = { width: 512, height: 512 };
const coverSize = { width: 1200, height: 600 };
function cropGeometry(image: HTMLImageElement, zoom: number, size: typeof avatarSize) {
  const scale = Math.max(size.width / image.naturalWidth, size.height / image.naturalHeight) * zoom;
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  return {
    width,
    height,
    x: Math.max(0, (width - size.width) / 2),
    y: Math.max(0, (height - size.height) / 2),
  };
}
function drawCrop(
  target: HTMLCanvasElement,
  image: HTMLImageElement,
  currentZoom: number,
  x: number,
  y: number,
  size: typeof avatarSize,
) {
  target.width = size.width;
  target.height = size.height;
  const rect = cropGeometry(image, currentZoom, size);
  target.getContext("2d")?.drawImage(image, x - rect.x, y - rect.y, rect.width, rect.height);
}

export function ImageUploader({
  kind,
  entityId,
  onUploaded,
  onUploading,
}: {
  kind: "EVENT" | "PLACE" | "USER" | "CATEGORY";
  entityId?: string;
  onUploading?: (active: boolean) => void;
  onUploaded?: (url: string, mediaId?: string) => void;
}) {
  const cover = kind === "EVENT" || kind === "PLACE";
  const size = cover ? coverSize : avatarSize;
  const original = useRef<File | null>(null);
  const [preview, setPreview] = useState("");
  const [status, setStatus] = useState("");
  const [cropSrc, setCropSrc] = useState("");
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [source, setSource] = useState<HTMLImageElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cropTitleId = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  useEffect(
    () => () => {
      if (cropSrc) URL.revokeObjectURL(cropSrc);
    },
    [cropSrc],
  );
  const bindCanvas = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      canvasRef.current = canvas;
      if (canvas && source) drawCrop(canvas, source, zoom, offsetX, offsetY, size);
    },
    [source, zoom, offsetX, offsetY, size],
  );
  const limits = source ? cropGeometry(source, zoom, size) : { x: 0, y: 0 };

  function clampOffset(value: number, limit: number) {
    return Math.min(limit, Math.max(-limit, value));
  }

  function startDrag(event: ReactPointerEvent<HTMLCanvasElement>) {
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = (event.clientX - dragRef.current.x) * (size.width / rect.width);
    const dy = (event.clientY - dragRef.current.y) * (size.height / rect.height);
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    setOffsetX((value) => clampOffset(value + dx, limits.x));
    setOffsetY((value) => clampOffset(value + dy, limits.y));
  }

  function endDrag(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  }

  function adjustZoom(nextZoom: number) {
    const normalized = Math.min(3, Math.max(1, nextZoom));
    const nextLimits = source ? cropGeometry(source, normalized, size) : { x: 0, y: 0 };
    setZoom(normalized);
    setOffsetX((value) => clampOffset(value, nextLimits.x));
    setOffsetY((value) => clampOffset(value, nextLimits.y));
  }

  function wheelZoom(event: ReactWheelEvent<HTMLCanvasElement>) {
    event.preventDefault();
    adjustZoom(zoom + (event.deltaY < 0 ? 0.08 : -0.08));
  }
  async function upload(file: File) {
    setUploading(true);
    onUploading?.(true);
    setStatus("Subiendo…");
    try {
      const presign = await fetch("/api/v1/uploads/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          entityId,
          mimeType: file.type,
          size: file.size,
          filename: file.name,
        }),
      });
      const presignResult = await presign.json().catch(() => null);
      if (!presign.ok)
        throw new Error(presignResult?.error?.message ?? "No fue posible preparar la subida.");
      const put = await fetch(presignResult.data.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!put.ok) throw new Error("No fue posible transferir la imagen a RustFS.");
      const complete = await fetch("/api/v1/uploads/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objectKey: presignResult.data.objectKey }),
      });
      const result = await complete.json().catch(() => null);
      if (!complete.ok)
        throw new Error(result?.error?.message ?? "No fue posible registrar la imagen.");
      setPreview(result.data.url);
      setStatus("Imagen subida correctamente.");
      onUploaded?.(result.data.url, result.data.id);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No fue posible subir la imagen.");
    } finally {
      setUploading(false);
      onUploading?.(false);
    }
  }
  function select(file: File) {
    if (!types.includes(file.type)) {
      setStatus("Formato no permitido. Usa JPG, PNG o WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setStatus("La imagen no puede superar 5 MB.");
      return;
    }
    if (kind === "CATEGORY") {
      void upload(file);
      return;
    }
    original.current = file;
    setStatus("");
    const image = new Image();
    image.onload = () => {
      setSource(image);
      setCropSrc(image.src);
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
    };
    const objectUrl = URL.createObjectURL(file);
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setStatus("No se pudo abrir la imagen. Selecciona otro archivo.");
    };
    image.src = objectUrl;
  }
  function cancelCrop() {
    original.current = null;
    setCropSrc("");
    setSource(null);
  }
  function confirmCrop() {
    if (!source || !canvasRef.current) return;
    canvasRef.current.toBlob(
      (blob) => {
        if (!blob) {
          setStatus("No se pudo generar el recorte.");
          return;
        }
        cancelCrop();
        void upload(
          new File([blob], cover ? "portada.webp" : "avatar.webp", { type: "image/webp" }),
        );
      },
      "image/webp",
      0.9,
    );
  }
  return (
    <Box sx={{ display: "grid", gap: 1 }}>
      <Typography component="p" color="text.secondary">
        Formatos permitidos: JPG, PNG y WebP. Tamaño máximo: 5 MB.
      </Typography>
      <Button type="button" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
        Seleccionar imagen
      </Button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        disabled={uploading}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) select(file);
          event.currentTarget.value = "";
        }}
      />
      {!cover && preview && (
        <Box
          component="img"
          src={preview}
          alt="Vista previa"
          sx={{
            maxWidth: 280,
            maxHeight: 180,
            width: kind === "USER" ? 80 : "auto",
            aspectRatio: kind === "USER" ? "1" : undefined,
            objectFit: "cover",
            borderRadius: kind === "USER" ? "50%" : 1.5,
          }}
        />
      )}
      {status && <p role="status">{status}</p>}
      {cropSrc && (
        <Dialog
          open
          onClose={cancelCrop}
          aria-labelledby={cropTitleId}
          maxWidth={false}
          slotProps={{ paper: { sx: { width: "min(100% - 2rem, 500px)" } } }}
        >
          <DialogTitle id={cropTitleId}>
            {kind === "USER" ? "Ajustar avatar" : "Ajustar portada"}
          </DialogTitle>
          <DialogContent sx={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {cover
                ? "Arrastra la imagen dentro del recuadro 2:1. El resultado quedará listo para las tarjetas del catálogo."
                : "Arrastra la imagen dentro del círculo y ajusta el zoom. El resultado se verá como tu avatar."}
            </Typography>
            <Box
              sx={{
                width: "min(100%, 360px)",
                aspectRatio: size.width / size.height,
                mx: "auto",
                my: 1,
                overflow: "hidden",
                borderRadius: cover ? 1 : "50%",
                border: "3px solid #205948",
                boxShadow: "0 10px 30px rgba(21,60,50,0.16)",
              }}
            >
              <Box
                component="canvas"
                ref={bindCanvas}
                aria-label={
                  cover ? "Vista previa de la portada" : "Vista previa del avatar recortado"
                }
                onPointerDown={startDrag}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onDoubleClick={() => {
                  setZoom(1);
                  setOffsetX(0);
                  setOffsetY(0);
                }}
                onWheel={wheelZoom}
                sx={{
                  width: "100%",
                  height: "100%",
                  cursor: "grab",
                  touchAction: "none",
                  "&:active": { cursor: "grabbing" },
                }}
              />
            </Box>
            <Box component="label" sx={{ display: "grid", gap: 0.75 }}>
              Zoom
              <input
                type="range"
                min="1"
                max="3"
                step="0.01"
                value={zoom}
                onChange={(event) => {
                  adjustZoom(Number(event.target.value));
                }}
              />
            </Box>
            <Box component="label" sx={{ display: "grid", gap: 0.75 }}>
              Mover horizontal
              <input
                type="range"
                min={-limits.x}
                max={limits.x}
                value={offsetX}
                onChange={(event) => setOffsetX(Number(event.target.value))}
              />
            </Box>
            <Box component="label" sx={{ display: "grid", gap: 0.75 }}>
              Mover vertical
              <input
                type="range"
                min={-limits.y}
                max={limits.y}
                value={offsetY}
                onChange={(event) => setOffsetY(Number(event.target.value))}
              />
            </Box>
            <ActionGroup>
              <Button
                variant="ghost"
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffsetX(0);
                  setOffsetY(0);
                }}
                disabled={uploading}
              >
                Restablecer
              </Button>
              <Button variant="ghost" type="button" onClick={cancelCrop} disabled={uploading}>
                Cancelar
              </Button>
              {cover && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const file = original.current;
                    if (file) {
                      cancelCrop();
                      void upload(file);
                    }
                  }}
                >
                  Usar original
                </Button>
              )}
              <Button type="button" onClick={confirmCrop} loading={uploading}>
                {cover ? "Usar recorte" : "Usar avatar"}
              </Button>
            </ActionGroup>
          </DialogContent>
        </Dialog>
      )}
    </Box>
  );
}
