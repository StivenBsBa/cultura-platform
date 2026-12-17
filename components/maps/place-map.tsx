"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker as MapMarker } from "maplibre-gl";
import { Box, Link as MuiLink, Typography } from "@mui/material";
import { ExternalLink, MapPin } from "lucide-react";

type Point = { latitude: number; longitude: number };

const DEFAULT_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
// Centro de referencia inicial en Colombia (Medellín) cuando aún no hay marcador colocado.
export const DEFAULT_MAP_CENTER: Point = { latitude: 6.2442, longitude: -75.5812 };

export function PlaceMap({
  latitude,
  longitude,
  interactive = false,
  height,
  ariaLabel = "Mapa de lugares",
  onLocationChange,
}: {
  latitude?: number;
  longitude?: number;
  interactive?: boolean;
  height?: { xs: number; sm: number } | number;
  ariaLabel?: string;
  onLocationChange?: (point: Point) => void;
}) {
  const hasCoordinates =
    latitude !== undefined &&
    longitude !== undefined &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180;

  const effectiveLat = hasCoordinates ? latitude : DEFAULT_MAP_CENTER.latitude;
  const effectiveLng = hasCoordinates ? longitude : DEFAULT_MAP_CENTER.longitude;

  const wrapper = useRef<HTMLDivElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const active = useRef<{ map: MapLibreMap; marker: MapMarker | null } | null>(null);
  const markerCtor = useRef<typeof import("maplibre-gl").Marker | null>(null);
  const position = useRef<{ latitude: number; longitude: number; hasPin: boolean }>({
    latitude: effectiveLat,
    longitude: effectiveLng,
    hasPin: hasCoordinates,
  });
  const change = useRef(onLocationChange);
  const [visible, setVisible] = useState(interactive);
  const [state, setState] = useState<"loading" | "failed" | "ready">("loading");

  useEffect(() => {
    change.current = onLocationChange;
  }, [onLocationChange]);

  useEffect(() => {
    position.current = {
      latitude: effectiveLat,
      longitude: effectiveLng,
      hasPin: hasCoordinates,
    };
    const instance = active.current;
    if (!instance) return;
    if (hasCoordinates) {
      if (!instance.marker && markerCtor.current) {
        const created = new markerCtor.current({ draggable: interactive, color: "#ac421d" })
          .setLngLat([effectiveLng, effectiveLat])
          .addTo(instance.map);
        if (interactive) {
          created.on("dragend", () => {
            const { lat, lng } = created.getLngLat().wrap();
            change.current?.({ latitude: lat, longitude: lng });
          });
        }
        instance.marker = created;
      } else {
        instance.marker?.setLngLat([effectiveLng, effectiveLat]);
      }
      instance.map.easeTo({
        center: [effectiveLng, effectiveLat],
        zoom: Math.max(instance.map.getZoom(), 14),
        duration: 350,
      });
    } else if (instance.marker) {
      instance.marker.remove();
      instance.marker = null;
    }
  }, [effectiveLat, effectiveLng, hasCoordinates, interactive]);

  useEffect(() => {
    if (visible) return;
    const node = wrapper.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      const id = window.setTimeout(() => setVisible(true), 0);
      return () => window.clearTimeout(id);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let disposed = false;
    let map: MapLibreMap | undefined;
    let resizeObserver: ResizeObserver | undefined;
    const fail = () => {
      if (!disposed) setState("failed");
    };
    const timer = window.setTimeout(fail, 15000);

    async function load() {
      const { Map, Marker, NavigationControl, setWorkerUrl } = await import("maplibre-gl");
      if (disposed || !container.current) return;
      if (!document.createElement("canvas").getContext("webgl2")) return fail();
      markerCtor.current = Marker;
      setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      const center: [number, number] = [position.current.longitude, position.current.latitude];
      const configuredStyle = process.env.NEXT_PUBLIC_MAP_STYLE_URL?.trim();
      const style =
        configuredStyle && configuredStyle !== "https://demotiles.maplibre.org/style.json"
          ? configuredStyle
          : DEFAULT_STYLE_URL;

      map = new Map({
        container: container.current,
        style,
        center,
        zoom: position.current.hasPin ? 14 : 12,
        scrollZoom: false,
      });
      map.addControl(new NavigationControl({ showCompass: false }), "top-right");

      map.on("error", () => {
        if (!map?.isStyleLoaded()) fail();
      });
      map.once("load", () => {
        clearTimeout(timer);
        if (!disposed) {
          map?.resize();
          setState("ready");
        }
      });

      const attachMarker = (lngLat: [number, number]) => {
        const created = new Marker({ draggable: interactive, color: "#ac421d" })
          .setLngLat(lngLat)
          .addTo(map!);
        if (interactive) {
          created.on("dragend", () => {
            const { lat, lng } = created.getLngLat().wrap();
            change.current?.({ latitude: lat, longitude: lng });
          });
        }
        return created;
      };

      const marker = position.current.hasPin ? attachMarker(center) : null;
      active.current = { map, marker };

      if (typeof ResizeObserver !== "undefined" && container.current) {
        resizeObserver = new ResizeObserver(() => {
          map?.resize();
        });
        resizeObserver.observe(container.current);
      }

      if (interactive) {
        map.on("click", (event) => {
          const wrapped = event.lngLat.wrap();
          if (active.current) {
            if (!active.current.marker) {
              active.current.marker = attachMarker([wrapped.lng, wrapped.lat]);
            } else {
              active.current.marker.setLngLat(wrapped);
            }
          }
          change.current?.({ latitude: wrapped.lat, longitude: wrapped.lng });
        });
      }
    }

    void load().catch(fail);
    return () => {
      disposed = true;
      clearTimeout(timer);
      resizeObserver?.disconnect();
      active.current = null;
      map?.remove();
    };
  }, [interactive, visible]);

  const osmUrl = `https://www.openstreetmap.org/?mlat=${effectiveLat.toFixed(6)}&mlon=${effectiveLng.toFixed(6)}#map=16/${effectiveLat.toFixed(6)}/${effectiveLng.toFixed(6)}`;

  return (
    <Box ref={wrapper} sx={{ minWidth: 0, width: "100%" }}>
      <Box sx={{ position: "relative" }}>
        <Box
          ref={container}
          role="region"
          aria-label={ariaLabel}
          sx={{
            position: "relative",
            width: "100%",
            height: state === "failed" ? 0 : (height ?? { xs: 250, sm: 340 }),
            borderRadius: 2,
            overflow: "hidden",
            border: state === "failed" ? 0 : "1px solid #d9e1dc",
            bgcolor: "#e9f1eb",
            cursor: interactive ? "crosshair" : "grab",
            visibility: state === "failed" ? "hidden" : "visible",
            "& .maplibregl-canvas": {
              width: "100% !important",
              height: "100% !important",
            },
          }}
        />
        {interactive && !hasCoordinates && state !== "failed" && (
          <Box
            sx={{
              position: "absolute",
              left: 12,
              top: 12,
              right: 52,
              pointerEvents: "none",
              display: "flex",
              justifyContent: "flex-start",
            }}
          >
            <Typography
              variant="body2"
              sx={{
                px: 1.75,
                py: 0.75,
                borderRadius: 999,
                bgcolor: "rgba(21, 60, 50, 0.92)",
                color: "#f8f4ea",
                fontWeight: 600,
                boxShadow: 2,
                textAlign: "center",
              }}
            >
              Haz clic en el mapa para colocar el marcador
            </Typography>
          </Box>
        )}
      </Box>
      {state === "failed" && (
        <Box
          sx={{
            p: 2.5,
            borderRadius: 2,
            border: "1px solid #d9e1dc",
            bgcolor: "#fffdf8",
            display: "flex",
            flexDirection: "column",
            gap: 1,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "secondary.main" }}>
            <MapPin size={18} aria-hidden="true" />
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Mapa interactivo no disponible
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary">
            Tu navegador no pudo cargar el mapa WebGL o el proveedor cartográfico no respondió.
            Puedes consultar la ubicación directamente en OpenStreetMap.
          </Typography>
        </Box>
      )}
      <Box
        sx={{
          mt: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Typography
          role="status"
          variant="body2"
          color="text.secondary"
          sx={{ fontVariantNumeric: "tabular-nums" }}
        >
          {state === "loading"
            ? "Cargando mapa… "
            : state === "failed"
              ? "Mapa no disponible. "
              : ""}
          {hasCoordinates
            ? `${effectiveLat.toFixed(6)}, ${effectiveLng.toFixed(6)}`
            : "Sin ubicación marcada"}
        </Typography>
        {hasCoordinates && (
          <MuiLink
            href={osmUrl}
            target="_blank"
            rel="noopener noreferrer"
            underline="hover"
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.5,
              fontSize: "0.85rem",
              fontWeight: 700,
              color: "secondary.main",
            }}
          >
            Abrir en mapa externo
            <ExternalLink size={14} aria-hidden="true" />
          </MuiLink>
        )}
      </Box>
    </Box>
  );
}
