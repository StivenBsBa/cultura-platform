"use client";
import { useEffect, useRef, useState } from "react";
import { Box, Button as MuiButton, IconButton, Paper, Typography } from "@mui/material";
import { MapPin, X } from "lucide-react";
import { Input } from "@/components/ui/form-field";
import type { LocationResult } from "@/components/public/location-autocomplete";
import { PlaceMap, DEFAULT_MAP_CENTER } from "@/components/maps/place-map";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import type { CityDraft } from "@/lib/validations/common";

export type CitySelection = {
  cityId: string | null;
  cityDraft: CityDraft | null;
  label: string;
};

type LocalCityOption = { id: string; label: string };

const norm = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function CityAutocomplete({
  label = "Ciudad (opcional)",
  initialCityId = null,
  initialLabel = "",
  cities = [],
  disabled = false,
  onChange,
}: {
  label?: string;
  initialCityId?: string | null;
  initialLabel?: string;
  cities?: LocalCityOption[];
  disabled?: boolean;
  onChange: (selection: CitySelection) => void;
}) {
  const [selected, setSelected] = useState<CitySelection>({
    cityId: initialCityId,
    cityDraft: null,
    label: initialLabel,
  });
  const [query, setQuery] = useState(initialLabel);
  const [options, setOptions] = useState<LocationResult[]>([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [mapPoint, setMapPoint] = useState(DEFAULT_MAP_CENTER);
  const [pendingCity, setPendingCity] = useState<CitySelection | null>(null);
  const [mapStatus, setMapStatus] = useState(
    "Haz clic en el mapa o arrastra el marcador para detectar la ciudad.",
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const searchAbort = useRef<AbortController | null>(null);
  const reverseAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const trimmedQuery = query.trim();
  const canSearch = open && trimmedQuery.length >= 2 && trimmedQuery !== selected.label;

  useEffect(() => {
    if (!canSearch) return;
    const timer = window.setTimeout(async () => {
      searchAbort.current?.abort();
      const controller = new AbortController();
      searchAbort.current = controller;
      setSearching(true);
      try {
        const res = await fetch(`/api/v1/locations/search?q=${encodeURIComponent(trimmedQuery)}`, {
          signal: controller.signal,
        });
        const body = (await res.json().catch(() => null)) as { data?: LocationResult[] } | null;
        if (!controller.signal.aborted) {
          const unique = new Map<string, LocationResult>();
          for (const item of body?.data ?? []) {
            const key = item.cityId ?? norm(`${item.city ?? item.label}|${item.region ?? ""}`);
            if (item.city || item.cityId) {
              if (!unique.has(key)) unique.set(key, item);
            }
          }
          setOptions([...unique.values()]);
        }
      } catch {
        if (!controller.signal.aborted) setOptions([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 280);
    return () => window.clearTimeout(timer);
  }, [canSearch, trimmedQuery]);

  function resolveFromResult(result: LocationResult): CitySelection | null {
    if (result.cityId) {
      const display = result.region
        ? `${result.city ?? result.label}, ${result.region}`
        : (result.city ?? result.label);
      return { cityId: result.cityId, cityDraft: null, label: display };
    }
    const cityName = result.city?.trim();
    if (!cityName) return null;
    const regionName = result.region?.trim() || cityName;
    const targetNorm = norm(cityName);
    const matched = cities.find((c) => norm(c.label).startsWith(targetNorm));
    if (matched) {
      return { cityId: matched.id, cityDraft: null, label: matched.label };
    }
    return {
      cityId: null,
      cityDraft: {
        name: cityName,
        region: regionName,
        country: "Colombia",
        countryCode: "CO",
      },
      label: regionName !== cityName ? `${cityName}, ${regionName}` : cityName,
    };
  }

  function applySelection(next: CitySelection) {
    setSelected(next);
    setQuery(next.label);
    setOpen(false);
    setOptions([]);
    onChange(next);
  }

  async function handleMapPick(point: { latitude: number; longitude: number }) {
    setMapPoint(point);
    reverseAbort.current?.abort();
    const controller = new AbortController();
    reverseAbort.current = controller;
    setMapStatus("Consultando ciudad para esa ubicación…");
    try {
      const response = await fetch(
        `/api/v1/locations/reverse?lat=${point.latitude}&lng=${point.longitude}`,
        { signal: controller.signal },
      );
      const body = (await response.json().catch(() => null)) as {
        data?: LocationResult | null;
      } | null;
      if (controller.signal.aborted) return;
      const result = body?.data;
      if (!result) {
        setPendingCity(null);
        setMapStatus("No detectamos una ciudad en Colombia para ese punto. Intenta otro punto.");
        return;
      }
      const resolved = resolveFromResult(result);
      if (!resolved) {
        setPendingCity(null);
        setMapStatus("No se pudo identificar el nombre de la ciudad. Intenta otro punto.");
        return;
      }
      setPendingCity(resolved);
      setMapStatus(
        resolved.cityId
          ? `Ciudad detectada: ${resolved.label}`
          : `Ciudad detectada: ${resolved.label} (se agregará al guardar).`,
      );
    } catch {
      if (!controller.signal.aborted) {
        setPendingCity(null);
        setMapStatus("No pudimos consultar el servicio de mapa en este momento.");
      }
    }
  }

  return (
    <Box ref={containerRef} sx={{ display: "grid", gap: 0.75, position: "relative", minWidth: 0 }}>
      <Typography
        component="label"
        variant="body2"
        sx={{ fontWeight: 600, color: "text.primary", fontSize: "0.95rem" }}
      >
        {label}
      </Typography>

      <Box sx={{ display: "flex", alignItems: "stretch", gap: 1, minWidth: 0 }}>
        <Box sx={{ position: "relative", flex: 1, minWidth: 0 }}>
          <Input
            type="text"
            disabled={disabled}
            value={query}
            placeholder="Ej. Medellín, Bogotá…"
            aria-label={label}
            autoComplete="off"
            onFocus={() => setOpen(true)}
            onChange={(event) => {
              const nextVal = event.target.value;
              setQuery(nextVal);
              setOpen(true);
              if (!nextVal.trim() && (selected.cityId || selected.cityDraft)) {
                applySelection({ cityId: null, cityDraft: null, label: "" });
              }
            }}
            sx={{
              pr: selected.label ? 4 : undefined,
            }}
          />
          {selected.label && !disabled && (
            <IconButton
              type="button"
              size="small"
              aria-label="Quitar ciudad"
              onClick={() => applySelection({ cityId: null, cityDraft: null, label: "" })}
              sx={{
                position: "absolute",
                right: 6,
                top: "50%",
                transform: "translateY(-50%)",
                color: "text.secondary",
              }}
            >
              <X size={15} aria-hidden="true" />
            </IconButton>
          )}
        </Box>

        <MuiButton
          type="button"
          variant="outlined"
          disabled={disabled}
          onClick={() => {
            setPendingCity(selected.label ? selected : null);
            setMapStatus("Haz clic en el mapa o arrastra el marcador para detectar la ciudad.");
            setMapOpen(true);
          }}
          startIcon={<MapPin size={16} aria-hidden="true" />}
          sx={{
            flexShrink: 0,
            minHeight: 44,
            px: 1.5,
            borderRadius: "10px",
            borderColor: "#cfd8d3",
            color: "#205948",
            textTransform: "none",
            fontWeight: 600,
            whiteSpace: "nowrap",
            "&:hover": { borderColor: "#205948", bgcolor: "#f3f8f5" },
          }}
        >
          Mapa
        </MuiButton>
      </Box>

      {selected.cityDraft && (
        <Typography variant="caption" color="secondary.main">
          {selected.label} se agregará al catálogo automáticamente al guardar.
        </Typography>
      )}

      {canSearch && (searching || options.length > 0) && (
        <Paper
          elevation={4}
          role="listbox"
          aria-label="Sugerencias de ciudad"
          sx={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            mt: 0.5,
            zIndex: 25,
            borderRadius: 1.5,
            border: "1px solid #d9e1dc",
            maxHeight: 240,
            overflowY: "auto",
          }}
        >
          {searching && options.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ p: 1.5 }}>
              Buscando ciudades…
            </Typography>
          ) : (
            options.map((item, idx) => {
              const display = item.region
                ? `${item.city ?? item.label}, ${item.region}`
                : (item.city ?? item.label);
              return (
                <Box
                  key={`${item.cityId ?? item.label}-${idx}`}
                  component="button"
                  type="button"
                  role="option"
                  aria-selected={selected.label === display}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    const resolved = resolveFromResult(item);
                    if (resolved) applySelection(resolved);
                  }}
                  sx={{
                    width: "100%",
                    textAlign: "left",
                    border: 0,
                    bgcolor: "transparent",
                    px: 1.5,
                    py: 1,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1,
                    fontSize: "0.9rem",
                    color: "text.primary",
                    "&:hover": { bgcolor: "#f3f8f5" },
                  }}
                >
                  <span>{display}</span>
                  <Typography variant="caption" color="text.secondary">
                    {item.source === "LOCAL" ? "Catálogo" : "Mapa"}
                  </Typography>
                </Box>
              );
            })
          )}
        </Paper>
      )}

      {mapOpen && (
        <Modal
          title="Elegir ciudad en el mapa"
          onClose={() => {
            reverseAbort.current?.abort();
            setMapOpen(false);
          }}
          size="md"
        >
          <Box sx={{ display: "grid", gap: 2 }}>
            <Typography variant="body2" color="text.secondary" role="status">
              {mapStatus}
            </Typography>
            <PlaceMap
              interactive
              latitude={mapPoint.latitude}
              longitude={mapPoint.longitude}
              height={{ xs: 260, sm: 320 }}
              ariaLabel="Mapa para elegir ciudad"
              onLocationChange={handleMapPick}
            />
            <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
              <Button type="button" variant="outline" onClick={() => setMapOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="button"
                disabled={!pendingCity}
                onClick={() => {
                  if (pendingCity) applySelection(pendingCity);
                  setMapOpen(false);
                }}
              >
                Confirmar ciudad
              </Button>
            </Box>
          </Box>
        </Modal>
      )}
    </Box>
  );
}
