"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  WheelEvent as ReactWheelEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { ActionGroup } from "@/components/ui/entity-card";
import {
  Box,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Slider,
  Tooltip,
  Typography,
} from "@mui/material";
import { Camera, Move, RotateCcw, Upload, X, ZoomIn, ZoomOut } from "lucide-react";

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
  showPreview = true,
  variant = "default",
  disabled = false,
  onUploaded,
  onUploading,
  onStatusChange,
}: {
  kind: "EVENT" | "PLACE" | "USER" | "CATEGORY";
  entityId?: string;
  showPreview?: boolean;
  variant?: "default" | "avatar-icon";
  disabled?: boolean;
  onUploading?: (active: boolean) => void;
  onUploaded?: (url: string, mediaId?: string) => void;
  onStatusChange?: (status: string) => void;
}) {
  const cover = kind === "EVENT" || kind === "PLACE";
  const size = cover ? coverSize : avatarSize;
  const pending = useRef(false);
  const retryKey = useRef<string | null>(null);
  const original = useRef<File | null>(null);
  const [preview, setPreview] = useState("");
  const [status, setStatusState] = useState("");
  const [cropSrc, setCropSrc] = useState("");
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [source, setSource] = useState<HTMLImageElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cropTitleId = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);

  const setStatus = useCallback(
    (next: string) => {
      setStatusState(next);
      onStatusChange?.(next);
    },
    [onStatusChange],
  );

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
  const isUntouched = zoom === 1 && offsetX === 0 && offsetY === 0;

  function clampOffset(value: number, limit: number) {
    return Math.min(limit, Math.max(-limit, value));
  }

  function resetCrop() {
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
  }

  function startDrag(event: ReactPointerEvent<HTMLCanvasElement>) {
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    setDragging(true);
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
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }
  }

  function adjustZoom(nextZoom: number) {
    const normalized = Math.min(3, Math.max(1, Number(nextZoom.toFixed(2))));
    const nextLimits = source ? cropGeometry(source, normalized, size) : { x: 0, y: 0 };
    setZoom(normalized);
    setOffsetX((value) => clampOffset(value, nextLimits.x));
    setOffsetY((value) => clampOffset(value, nextLimits.y));
  }

  function wheelZoom(event: ReactWheelEvent<HTMLCanvasElement>) {
    event.preventDefault();
    adjustZoom(zoom + (event.deltaY < 0 ? 0.1 : -0.1));
  }

  function handleCanvasKeyDown(event: ReactKeyboardEvent<HTMLCanvasElement>) {
    const step = 16;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setOffsetX((value) => clampOffset(value - step, limits.x));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setOffsetX((value) => clampOffset(value + step, limits.x));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOffsetY((value) => clampOffset(value - step, limits.y));
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setOffsetY((value) => clampOffset(value + step, limits.y));
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      adjustZoom(zoom + 0.15);
    } else if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      adjustZoom(zoom - 0.15);
    } else if (event.key === "0") {
      event.preventDefault();
      resetCrop();
    }
  }

  async function upload(file: File) {
    if (pending.current) return;
    pending.current = true;
    setUploading(true);
    onUploading?.(true);
    setStatus("Subiendo…");
    try {
      if (!retryKey.current) {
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
        setStatus("Transfiriendo imagen…");
        const put = await fetch(presignResult.data.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type, "If-None-Match": "*" },
          body: file,
        });
        if (!put.ok) throw new Error("No fue posible transferir la imagen a RustFS.");
        retryKey.current = presignResult.data.objectKey;
      }
      setStatus("Registrando imagen…");
      const complete = await fetch("/api/v1/uploads/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ objectKey: retryKey.current }),
      });
      const result = await complete.json().catch(() => null);
      if (complete.status === 422 || complete.status === 404) retryKey.current = null;
      if (!complete.ok)
        throw new Error(result?.error?.message ?? "No fue posible registrar la imagen.");
      retryKey.current = null;
      if (kind === "CATEGORY") cancelCrop();
      setPreview(result.data.url);
      setStatus("Imagen subida correctamente.");
      onUploaded?.(result.data.url, result.data.id);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "No fue posible subir la imagen.");
    } finally {
      pending.current = false;
      setUploading(false);
      onUploading?.(false);
    }
  }

  function select(file: File) {
    cancelCrop();
    if (!types.includes(file.type)) {
      setStatus("Formato no permitido. Usa JPG, PNG o WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setStatus("La imagen no puede superar 5 MB.");
      return;
    }
    retryKey.current = null;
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
    retryKey.current = null;
    setDragging(false);
    setCropSrc("");
    setSource(null);
  }

  function confirmCrop() {
    if (!source || !canvasRef.current || uploading) return;
    setUploading(true);
    onUploading?.(true);
    canvasRef.current.toBlob(
      (blob) => {
        if (!blob) {
          setUploading(false);
          onUploading?.(false);
          cancelCrop();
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

  const inputDisabled = uploading || disabled;

  const cropDialog = cropSrc && kind !== "CATEGORY" && (
    <Dialog
      open
      onClose={uploading ? undefined : cancelCrop}
      aria-labelledby={cropTitleId}
      maxWidth={false}
      slotProps={{
        paper: {
          sx: {
            width: "min(100% - 1.5rem, 520px)",
            borderRadius: 3,
            overflow: "hidden",
          },
        },
      }}
    >
      <DialogTitle
        id={cropTitleId}
        sx={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 1.5,
          pb: 1,
        }}
      >
        <Box>
          <Typography component="span" variant="h6" sx={{ fontWeight: 800, display: "block" }}>
            {kind === "USER" ? "Ajustar avatar" : "Ajustar portada"}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            {cover
              ? "Encuadra la portada en proporción 2:1 para las tarjetas y el detalle."
              : "Centra tu rostro dentro del círculo y ajusta el acercamiento."}
          </Typography>
        </Box>
        <IconButton
          aria-label="Cerrar"
          onClick={cancelCrop}
          disabled={uploading}
          size="small"
          sx={{ mt: -0.5, mr: -0.5, color: "text.secondary" }}
        >
          <X size={20} aria-hidden="true" />
        </IconButton>
      </DialogTitle>

      <DialogContent
        sx={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 2.25, pt: 1 }}
      >
        <Box
          sx={{
            bgcolor: "#102822",
            borderRadius: 2.5,
            px: { xs: 2, sm: 3 },
            py: { xs: 2.5, sm: 3 },
            display: "grid",
            justifyItems: "center",
            gap: 1.75,
          }}
        >
          <Box
            sx={{
              position: "relative",
              width: cover ? "min(100%, 380px)" : { xs: 224, sm: 260 },
              aspectRatio: size.width / size.height,
              overflow: "hidden",
              borderRadius: cover ? 1.5 : "50%",
              border: "3px solid rgba(255,255,255,0.92)",
              boxShadow: "0 14px 36px rgba(0,0,0,0.42)",
              bgcolor: "#0b1c18",
            }}
          >
            <Box
              component="canvas"
              ref={bindCanvas}
              tabIndex={0}
              aria-label={
                cover ? "Vista previa de la portada" : "Vista previa del avatar recortado"
              }
              onPointerDown={startDrag}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onKeyDown={handleCanvasKeyDown}
              onDoubleClick={resetCrop}
              onWheel={wheelZoom}
              sx={{
                display: "block",
                width: "100%",
                height: "100%",
                cursor: "grab",
                touchAction: "none",
                "&:active": { cursor: "grabbing" },
                "&:focus-visible": {
                  outline: "3px solid #f4a261",
                  outlineOffset: -3,
                },
              }}
            />
            {dragging && (
              <Box
                aria-hidden="true"
                sx={{
                  pointerEvents: "none",
                  position: "absolute",
                  inset: 0,
                  borderRadius: cover ? 1.5 : "50%",
                  border: "1px dashed rgba(255,255,255,0.65)",
                  backgroundImage:
                    "linear-gradient(to right, transparent 49.5%, rgba(255,255,255,0.28) 50%, transparent 50.5%), linear-gradient(to bottom, transparent 49.5%, rgba(255,255,255,0.28) 50%, transparent 50.5%)",
                }}
              />
            )}
          </Box>

          <Box
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.75,
              px: 1.5,
              py: 0.5,
              borderRadius: 999,
              bgcolor: "rgba(255,255,255,0.1)",
              color: "rgba(255,255,255,0.88)",
            }}
          >
            <Move size={14} aria-hidden="true" />
            <Typography variant="caption" sx={{ color: "inherit", fontWeight: 500 }}>
              Arrastra para encuadrar · Rueda o flechas para ajustar
            </Typography>
          </Box>
        </Box>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "auto minmax(0, 1fr) auto auto",
            alignItems: "center",
            gap: 1,
            px: 1,
            py: 0.75,
            borderRadius: 2,
            bgcolor: "#f6f8f6",
            border: "1px solid #e3ebe5",
          }}
        >
          <IconButton
            size="small"
            aria-label="Alejar"
            disabled={uploading || zoom <= 1}
            onClick={() => adjustZoom(zoom - 0.15)}
            sx={{ color: "#205948" }}
          >
            <ZoomOut size={18} aria-hidden="true" />
          </IconButton>

          <Slider
            size="small"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            disabled={uploading}
            aria-label="Zoom"
            onChange={(_, value) => adjustZoom(Array.isArray(value) ? value[0] : value)}
            sx={{
              color: "#205948",
              "& .MuiSlider-thumb": {
                width: 16,
                height: 16,
                bgcolor: "#205948",
                border: "2px solid #fff",
                boxShadow: "0 2px 6px rgba(21,60,50,0.3)",
              },
            }}
          />

          <IconButton
            size="small"
            aria-label="Acercar"
            disabled={uploading || zoom >= 3}
            onClick={() => adjustZoom(zoom + 0.15)}
            sx={{ color: "#205948" }}
          >
            <ZoomIn size={18} aria-hidden="true" />
          </IconButton>

          <Typography
            variant="caption"
            sx={{
              minWidth: 44,
              textAlign: "right",
              fontWeight: 700,
              color: "#153c32",
              fontVariantNumeric: "tabular-nums",
              pr: 0.5,
            }}
          >
            {Math.round(zoom * 100)}%
          </Typography>
        </Box>

        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
            pt: 1.5,
            borderTop: "1px solid #edf0ed",
          }}
        >
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            <Button
              variant="ghost"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              <Upload size={15} aria-hidden="true" />
              Cambiar foto
            </Button>
            <Button
              variant="ghost"
              type="button"
              onClick={resetCrop}
              disabled={uploading || isUntouched}
            >
              <RotateCcw size={15} aria-hidden="true" />
              Restablecer
            </Button>
          </Box>

          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, ml: "auto" }}>
            <Button variant="outline" type="button" onClick={cancelCrop} disabled={uploading}>
              Cancelar
            </Button>
            {cover && (
              <Button
                type="button"
                variant="outline"
                disabled={uploading}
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
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      hidden
      disabled={inputDisabled}
      onChange={(event) => {
        const file = event.target.files?.[0];
        if (file) select(file);
        event.currentTarget.value = "";
      }}
    />
  );

  if (variant === "avatar-icon") {
    return (
      <>
        <Tooltip title="Cambiar foto de perfil" arrow>
          <span>
            <IconButton
              type="button"
              aria-label="Cambiar foto de perfil"
              disabled={inputDisabled}
              onClick={() => fileInputRef.current?.click()}
              sx={{
                width: 36,
                height: 36,
                bgcolor: "#205948",
                color: "#ffffff",
                border: "2.5px solid #ffffff",
                boxShadow: "0 4px 12px rgba(21,60,50,0.28)",
                "&:hover": { bgcolor: "#153c32" },
                "&.Mui-disabled": { bgcolor: "#8da79e", color: "#ffffff" },
              }}
            >
              {uploading ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <Camera size={17} aria-hidden="true" />
              )}
            </IconButton>
          </span>
        </Tooltip>
        {fileInput}
        {!onStatusChange && status && <p role="status">{status}</p>}
        {cropDialog}
      </>
    );
  }

  return (
    <Box sx={{ display: "grid", gap: 1 }}>
      <Typography component="p" color="text.secondary">
        Formatos permitidos: JPG, PNG y WebP. Tamaño máximo: 5 MB.
      </Typography>
      <Button type="button" disabled={inputDisabled} onClick={() => fileInputRef.current?.click()}>
        Seleccionar imagen
      </Button>
      {fileInput}
      {showPreview && !cover && preview && (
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
      {cropSrc && kind === "CATEGORY" && (
        <>
          <Box
            component="img"
            src={cropSrc}
            alt="Vista previa antes de subir"
            sx={{ width: "100%", maxHeight: "36vh", objectFit: "contain" }}
          />
          <ActionGroup>
            <Button
              type="button"
              variant="outline"
              disabled={uploading}
              onClick={() => {
                cancelCrop();
                setStatus("");
              }}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              loading={uploading}
              onClick={() => {
                if (original.current) void upload(original.current);
              }}
            >
              {retryKey.current ? "Reintentar registro" : "Confirmar subida"}
            </Button>
          </ActionGroup>
        </>
      )}
      {cropDialog}
    </Box>
  );
}
