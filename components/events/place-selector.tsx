"use client";
import { useEffect, useState } from "react";
import { Box, MenuItem, Paper, Typography } from "@mui/material";
import { MapPin } from "lucide-react";
import { Select } from "@/components/ui/form-field";
import { SearchInput } from "@/components/ui/search-input";
import { Button } from "@/components/ui/button";
import { PlaceMap } from "@/components/maps/place-map";

type Option = { id: string; name: string; city: { name: string } };

export type SelectedPlaceDetails = {
  id: string;
  name: string;
  slug?: string;
  address: string;
  city: { name: string };
  latitude?: number;
  longitude?: number;
};

export function PlaceSelector({
  initialId,
  onChange,
  onPlaceDetails,
}: {
  initialId?: string;
  onChange: () => void;
  onPlaceDetails?: (place: SelectedPlaceDetails | null) => void;
}) {
  const [id, setId] = useState(initialId ?? "");
  const [selected, setSelected] = useState<SelectedPlaceDetails | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ data: Option[]; pagination: { totalPages: number } }>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: "12",
          view: "options",
          sort: "name",
          search: query.trim(),
        });
        const response = await fetch("/api/v1/places?" + params, { signal: controller.signal });
        if (!response.ok) throw Error();
        const body = await response.json();
        if (!controller.signal.aborted) setResult(body);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }, 200);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [page, query, retry]);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    fetch("/api/v1/places/" + encodeURIComponent(id), { signal: controller.signal })
      .then(async (r) => {
        if (r.ok) {
          const body = (await r.json()) as { data?: SelectedPlaceDetails };
          if (!controller.signal.aborted && body.data) {
            setSelected(body.data);
            onPlaceDetails?.(body.data);
          }
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [id, onPlaceDetails]);

  const options = result?.data ?? [];
  const current = options.find((p) => p.id === id) ?? (selected?.id === id ? selected : undefined);

  function reset(next: number) {
    setError(false);
    setResult(undefined);
    setPage(next);
  }

  return (
    <Box sx={{ display: "grid", gap: 1.5, minWidth: 0, "& .MuiInputBase-root": { minWidth: 0 } }}>
      <Box sx={{ display: "grid", gap: 0.75 }}>
        <Typography component="span" sx={{ fontWeight: 600 }}>
          Lugar
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Cada evento se asocia a un lugar publicado para mostrar su dirección y ubicación en el
          mapa.
        </Typography>
        <SearchInput
          aria-label="Buscar lugar publicado"
          placeholder="Nombre, dirección, categoría o ciudad"
          maxLength={120}
          value={query}
          onClear={() => {
            reset(1);
            setQuery("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
          onChange={(e) => {
            reset(1);
            setQuery(e.target.value);
          }}
        />
        <Select
          name="placeId"
          required
          inputProps={{ "aria-label": "Lugar" }}
          displayEmpty
          value={id}
          onChange={(e) => {
            const nextId = String(e.target.value);
            setId(nextId);
            if (!nextId) {
              setSelected(null);
              onPlaceDetails?.(null);
            }
            onChange();
          }}
        >
          <MenuItem value="">Selecciona un lugar</MenuItem>
          {id && !options.some((p) => p.id === id) && (
            <MenuItem value={id}>{current?.name ?? "Lugar no disponible"}</MenuItem>
          )}
          {options.map((p) => (
            <MenuItem key={p.id} value={p.id}>
              {p.name} · {p.city.name}
            </MenuItem>
          ))}
        </Select>
        <input type="hidden" name="placeName" value={current?.name ?? ""} />
      </Box>

      {error ? (
        <Typography role="alert">
          No se pudieron cargar los lugares.{" "}
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              reset(page);
              setRetry((n) => n + 1);
            }}
          >
            Reintentar
          </Button>
        </Typography>
      ) : !result ? (
        <Typography role="status" variant="body2" color="text.secondary">
          Buscando lugares…
        </Typography>
      ) : !options.length ? (
        <Typography role="status" variant="body2" color="text.secondary">
          Sin lugares publicados para esta búsqueda.
        </Typography>
      ) : (
        result.pagination.totalPages > 1 && (
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
            <Button
              variant="ghost"
              type="button"
              disabled={page === 1}
              onClick={() => reset(page - 1)}
            >
              Anterior
            </Button>
            <span>
              {page} de {result.pagination.totalPages}
            </span>
            <Button
              variant="ghost"
              type="button"
              disabled={page >= result.pagination.totalPages}
              onClick={() => reset(page + 1)}
            >
              Siguiente
            </Button>
          </Box>
        )
      )}

      {selected && selected.id === id && (
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            borderRadius: 2,
            borderColor: "#d9e1dc",
            bgcolor: "#fffdf8",
            display: "grid",
            gap: 1.5,
          }}
        >
          <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
            <MapPin size={18} aria-hidden="true" color="#153c32" style={{ marginTop: 2 }} />
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "#153c32" }}>
                {selected.name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {selected.address} · {selected.city.name}
              </Typography>
            </Box>
          </Box>
          {selected.latitude !== undefined && selected.longitude !== undefined && (
            <PlaceMap
              latitude={selected.latitude}
              longitude={selected.longitude}
              height={{ xs: 200, sm: 240 }}
              ariaLabel="Ubicación del lugar seleccionado"
            />
          )}
        </Paper>
      )}
    </Box>
  );
}
