"use client";
import { useRef, useState } from "react";
import { Alert, Box, Chip, Paper, Stack, Typography } from "@mui/material";
import { Check, MapPin, RotateCcw } from "lucide-react";
import {
  LocationAutocomplete,
  type LocationResult,
} from "@/components/public/location-autocomplete";
import { PlaceMap } from "@/components/maps/place-map";
import { Button } from "@/components/ui/button";
import type { CityDraft } from "@/lib/validations/common";

type CityOption = { id: string; name: string };

type ReverseResult = {
  address?: string;
  city?: string;
  region?: string;
  label?: string;
};

type Snapshot = {
  latitude?: number;
  longitude?: number;
  address: string;
  cityId: string;
};

function normalizeCityName(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

function matchCityOption(cities: CityOption[], cityName?: string): CityOption | undefined {
  if (!cityName) return undefined;
  const target = normalizeCityName(cityName);
  if (!target) return undefined;
  return cities.find((c) => {
    const firstSegment = normalizeCityName(c.name.split(",")[0] ?? c.name);
    return firstSegment === target || normalizeCityName(c.name).includes(target);
  });
}

// Bounding box amplio de Colombia (incluye territorio continental e insular).
function isOutsideColombia(lat: number, lng: number): boolean {
  return lat < -4.5 || lat > 13.8 || lng < -82.0 || lng > -66.5;
}

export function LocationPicker({
  cities,
  address,
  cityId,
  latitude,
  longitude,
  onAddress,
  onCityId,
  onCityDraft,
  onCoordinates,
  onSelectResult,
}: {
  cities: CityOption[];
  address: string;
  cityId: string;
  latitude?: number;
  longitude?: number;
  onAddress: (value: string) => void;
  onCityId: (value: string) => void;
  onCityDraft?: (draft: CityDraft | null) => void;
  onCoordinates: (lat: number, lng: number) => void;
  onSelectResult: (result: LocationResult) => void;
}) {
  const [reversing, setReversing] = useState(false);
  const [reverseError, setReverseError] = useState(false);
  const [noAddressFound, setNoAddressFound] = useState(false);
  const [suggestedAddress, setSuggestedAddress] = useState<string | null>(null);
  const [suggestedCity, setSuggestedCity] = useState<CityOption | null>(null);
  const [unmatchedCityName, setUnmatchedCityName] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const snapshotRef = useRef<Snapshot | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);

  const hasValidCoords =
    latitude !== undefined &&
    longitude !== undefined &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180;

  const outsideColombia = hasValidCoords && isOutsideColombia(latitude, longitude);

  function captureSnapshotIfNeeded() {
    if (!snapshotRef.current) {
      snapshotRef.current = { latitude, longitude, address, cityId };
    }
  }

  async function lookupAddress(lat: number, lng: number) {
    reverseAbortRef.current?.abort();
    const controller = new AbortController();
    reverseAbortRef.current = controller;
    setReversing(true);
    setReverseError(false);
    setNoAddressFound(false);
    setUnmatchedCityName(null);
    try {
      const response = await fetch(`/api/v1/locations/reverse?lat=${lat}&lng=${lng}`, {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("reverse failed");
      const body = (await response.json()) as { data?: ReverseResult | null };
      if (controller.signal.aborted) return;
      const detectedAddress = body.data?.address || body.data?.label || null;
      const detectedCityName = body.data?.city?.trim() || null;
      const detectedRegionName = body.data?.region?.trim() || null;
      const detectedCity = detectedCityName
        ? (matchCityOption(cities, detectedCityName) ?? null)
        : null;

      setSuggestedAddress(detectedAddress);
      setSuggestedCity(detectedCity);
      setNoAddressFound(!detectedAddress);
      setUnmatchedCityName(detectedCityName && !detectedCity ? detectedCityName : null);

      if (detectedAddress && !address.trim()) {
        onAddress(detectedAddress);
      }
      if (detectedCity && !cityId) {
        onCityId(detectedCity.id);
        onCityDraft?.(null);
      } else if (detectedCityName && !detectedCity && !cityId) {
        onCityDraft?.({
          name: detectedCityName,
          region: detectedRegionName || detectedCityName,
          country: "Colombia",
          countryCode: "CO",
        });
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError") {
        setReverseError(true);
      }
    } finally {
      if (!controller.signal.aborted) setReversing(false);
    }
  }

  function handleMapPoint(lat: number, lng: number) {
    captureSnapshotIfNeeded();
    setUnconfirmed(true);
    onCoordinates(lat, lng);
    void lookupAddress(lat, lng);
  }

  function handleSearchSelect(result: LocationResult) {
    captureSnapshotIfNeeded();
    const detectedAddress = result.address ?? result.label ?? null;
    setSuggestedAddress(detectedAddress);
    setNoAddressFound(!detectedAddress);
    setReverseError(false);
    const matched = result.cityId
      ? (cities.find((c) => c.id === result.cityId) ?? null)
      : (matchCityOption(cities, result.city) ?? null);
    setSuggestedCity(matched);
    setUnmatchedCityName(result.city && !matched ? result.city : null);
    setUnconfirmed(true);
    onSelectResult(result);
    if (matched) {
      if (!result.cityId) onCityId(matched.id);
      onCityDraft?.(null);
    } else if (result.city?.trim()) {
      onCityDraft?.({
        name: result.city.trim(),
        region: result.region?.trim() || result.city.trim(),
        country: "Colombia",
        countryCode: "CO",
      });
    }
  }

  function confirmSelection() {
    if (suggestedAddress && suggestedAddress !== address) {
      onAddress(suggestedAddress);
    }
    if (suggestedCity && suggestedCity.id !== cityId) {
      onCityId(suggestedCity.id);
    }
    snapshotRef.current = null;
    setUnconfirmed(false);
    setReverseError(false);
  }

  function cancelSelection() {
    reverseAbortRef.current?.abort();
    const prev = snapshotRef.current;
    if (prev) {
      onCoordinates(prev.latitude ?? NaN, prev.longitude ?? NaN);
      onAddress(prev.address);
      onCityId(prev.cityId);
    }
    snapshotRef.current = null;
    setSuggestedAddress(null);
    setSuggestedCity(null);
    setUnmatchedCityName(null);
    setNoAddressFound(false);
    setUnconfirmed(false);
    setReversing(false);
    setReverseError(false);
  }

  const currentCityLabel = cities.find((c) => c.id === cityId)?.name;

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      <Box sx={{ display: "grid", gap: 0.75 }}>
        <Typography component="span" sx={{ fontWeight: 600 }}>
          Buscar ubicación
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Busca una dirección, ciudad o establecimiento, o haz clic directamente en el mapa y
          arrastra el marcador para ajustar el punto exacto.
        </Typography>
        <LocationAutocomplete
          onSelect={handleSearchSelect}
          onUseLocation={(lat, lng) => handleMapPoint(lat, lng)}
          placeholder="Buscar dirección, establecimiento o ciudad…"
        />
      </Box>

      <PlaceMap
        latitude={latitude}
        longitude={longitude}
        interactive
        height={{ xs: 280, sm: 380 }}
        onLocationChange={({ latitude: lat, longitude: lng }) => handleMapPoint(lat, lng)}
      />

      {outsideColombia && (
        <Alert severity="warning" variant="outlined">
          Las coordenadas seleccionadas están fuera de Colombia. Verifica el punto en el mapa antes
          de guardar.
        </Alert>
      )}

      {unmatchedCityName && (
        <Alert severity="warning" variant="outlined">
          La ciudad detectada («{unmatchedCityName}») no está registrada en el catálogo local. Elige
          una ciudad disponible o ajusta la ubicación antes de guardar.
        </Alert>
      )}

      {(hasValidCoords || reversing || unconfirmed) && (
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 2,
            borderColor: unconfirmed ? "secondary.main" : "#d9e1dc",
            bgcolor: unconfirmed ? "#f3f8f5" : "#fffdf8",
            display: "grid",
            gap: 1.25,
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 1,
            }}
          >
            <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
              <MapPin size={17} aria-hidden="true" color="#153c32" />
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#153c32" }}>
                Resumen de ubicación
              </Typography>
            </Box>
            <Chip
              size="small"
              label={unconfirmed ? "Ajuste pendiente de confirmar" : "Ubicación confirmada"}
              color={unconfirmed ? "secondary" : "default"}
              variant={unconfirmed ? "filled" : "outlined"}
            />
          </Box>

          <Stack spacing={0.5} sx={{ fontSize: "0.92rem" }}>
            <Typography variant="body2" color="text.primary">
              <strong>Dirección detectada:</strong>{" "}
              {reversing
                ? "Consultando dirección…"
                : suggestedAddress || address || "Sin dirección detectada"}
            </Typography>
            {(suggestedCity || currentCityLabel) && (
              <Typography variant="body2" color="text.secondary">
                <strong>Ciudad:</strong> {suggestedCity?.name ?? currentCityLabel}
              </Typography>
            )}
            {noAddressFound && !reversing && !reverseError && (
              <Typography variant="caption" color="text.secondary">
                No encontramos una dirección exacta para este punto. Escríbela manualmente en el
                campo Dirección.
              </Typography>
            )}
            {reverseError && (
              <Box
                sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1, pt: 0.5 }}
              >
                <Typography role="alert" variant="caption" color="error.main">
                  No fue posible consultar la dirección automáticamente; puedes escribirla
                  manualmente o reintentar.
                </Typography>
                {hasValidCoords && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => void lookupAddress(latitude, longitude)}
                  >
                    Reintentar dirección
                  </Button>
                )}
              </Box>
            )}
          </Stack>

          {unconfirmed && (
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, pt: 0.5 }}>
              <Button type="button" size="sm" onClick={confirmSelection} disabled={reversing}>
                <Check size={15} aria-hidden="true" />
                Confirmar ubicación
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={cancelSelection}>
                <RotateCcw size={15} aria-hidden="true" />
                Cancelar cambio
              </Button>
            </Box>
          )}
        </Paper>
      )}
    </Box>
  );
}
