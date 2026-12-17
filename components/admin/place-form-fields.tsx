import { Input } from "@/components/ui/form-field";
import { type LocationResult } from "@/components/public/location-autocomplete";
import { LocationPicker } from "@/components/maps/location-picker";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Autocomplete,
  Box,
  TextField,
  Typography,
} from "@mui/material";
import { ChevronDown } from "lucide-react";

type Props = {
  cities: { id: string; name: string }[];
  address: string;
  openingHours?: string | null;
  phone?: string | null;
  website?: string | null;
  cityId: string;
  latitude?: number;
  longitude?: number;
  requiredCoordinates: boolean;
  onAddress: (value: string) => void;
  onCityId: (value: string) => void;
  onCoordinates: (lat: number, lng: number) => void;
  onSelect: (result: LocationResult) => void;
};

export function PlaceFormFields({
  cities,
  address,
  openingHours,
  phone,
  website,
  cityId,
  latitude,
  longitude,
  requiredCoordinates,
  onAddress,
  onCityId,
  onCoordinates,
  onSelect,
}: Props) {
  return (
    <Box sx={{ display: "grid", gap: 2.5 }}>
      <LocationPicker
        cities={cities}
        address={address}
        cityId={cityId}
        latitude={latitude}
        longitude={longitude}
        onAddress={onAddress}
        onCityId={onCityId}
        onCoordinates={onCoordinates}
        onSelectResult={onSelect}
      />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1.35fr) minmax(0, 1fr)" },
          gap: 2,
          alignItems: "start",
        }}
      >
        <Field label="Dirección">
          <Input
            name="address"
            minLength={5}
            maxLength={300}
            required
            placeholder="Ej. Carrera 52 # 52-43"
            value={address}
            onChange={(event) => onAddress(event.target.value)}
          />
        </Field>
        <Box sx={{ display: "grid", gap: 0.75, pt: { md: 3 } }}>
          <Autocomplete
            options={cities}
            value={cities.find((city) => city.id === cityId) ?? null}
            getOptionLabel={(city) => city.name}
            onChange={(_, city) => onCityId(city?.id ?? "")}
            noOptionsText="No encontramos esa ciudad en el catálogo."
            renderInput={(params) => (
              <TextField
                {...params}
                required
                label="Ciudad"
                placeholder="Escribe el nombre de la ciudad…"
              />
            )}
          />
          <input type="hidden" name="cityId" value={cityId} />
        </Box>
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
          gap: 2,
        }}
      >
        <Field label="Horarios de atención (opcional)">
          <Input
            name="openingHours"
            maxLength={200}
            placeholder="Ej. Mar–Dom 9:00 a. m. – 6:00 p. m."
            defaultValue={openingHours ?? ""}
          />
        </Field>
        <Field label="Teléfono / WhatsApp (opcional)">
          <Input
            name="phone"
            type="tel"
            maxLength={30}
            placeholder="Ej. +57 604 511 2133"
            defaultValue={phone ?? ""}
          />
        </Field>
        <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
          <Field label="Sitio web o red principal (opcional)">
            <Input
              name="website"
              type="url"
              maxLength={255}
              placeholder="https://museo.org"
              defaultValue={website ?? ""}
            />
          </Field>
        </Box>
      </Box>

      <Accordion
        defaultExpanded
        disableGutters
        elevation={0}
        slotProps={{ transition: { unmountOnExit: false } }}
        sx={{
          border: "1px solid #e2e8e4",
          borderRadius: "10px !important",
          bgcolor: "#fafaf7",
          "&::before": { display: "none" },
        }}
      >
        <AccordionSummary expandIcon={<ChevronDown size={18} aria-hidden="true" />}>
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
            Ajuste manual de coordenadas (opcional)
            {latitude !== undefined && longitude !== undefined
              ? ` · ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
              : ""}
          </Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ pt: 0 }}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
              gap: 1.5,
            }}
          >
            <Field label="Latitud" compact>
              <Input
                name="lat"
                type="number"
                step="any"
                min="-90"
                max="90"
                required={requiredCoordinates}
                placeholder="Selecciona en el mapa"
                value={latitude ?? ""}
                onChange={(event) =>
                  onCoordinates(
                    event.target.value === "" ? NaN : Number(event.target.value),
                    longitude ?? NaN,
                  )
                }
              />
            </Field>
            <Field label="Longitud" compact>
              <Input
                name="lng"
                type="number"
                step="any"
                min="-180"
                max="180"
                required={requiredCoordinates}
                placeholder="Selecciona en el mapa"
                value={longitude ?? ""}
                onChange={(event) =>
                  onCoordinates(
                    latitude ?? NaN,
                    event.target.value === "" ? NaN : Number(event.target.value),
                  )
                }
              />
            </Field>
          </Box>
        </AccordionDetails>
      </Accordion>
    </Box>
  );
}

function Field({
  label,
  compact = false,
  children,
}: {
  label: string;
  compact?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Box
      component="label"
      sx={{
        display: "grid",
        gap: 0.5,
        fontWeight: 600,
        fontSize: compact ? "0.85rem" : undefined,
        color: compact ? "text.secondary" : undefined,
      }}
    >
      {label}
      {children}
    </Box>
  );
}
