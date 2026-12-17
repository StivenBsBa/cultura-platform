import { Input } from "@/components/ui/form-field";
import { ImageUploader } from "@/components/admin/image-uploader";
import { type LocationResult } from "@/components/public/location-autocomplete";
import { LocationPicker } from "@/components/maps/location-picker";
import {
  PLACE_ACCESSIBILITY_OPTIONS,
  PLACE_SERVICE_OPTIONS,
  SOCIAL_NETWORKS,
  WEEK_DAYS,
  type PlaceSchedule,
  type PlaceSocialLinks,
} from "@/lib/content/place-attributes";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Autocomplete,
  Box,
  Chip,
  IconButton,
  TextField,
  Typography,
} from "@mui/material";
import { ChevronDown, X } from "lucide-react";

export type GalleryItem = { id: string; url: string; alt?: string | null };

type Props = {
  cities: { id: string; name: string }[];
  address: string;
  openingHours?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  schedule?: PlaceSchedule | null;
  socialLinks?: PlaceSocialLinks | null;
  accessibility: string[];
  services: string[];
  gallery: GalleryItem[];
  cityId: string;
  latitude?: number;
  longitude?: number;
  requiredCoordinates: boolean;
  onAddress: (value: string) => void;
  onCityId: (value: string) => void;
  onCoordinates: (lat: number, lng: number) => void;
  onSelect: (result: LocationResult) => void;
  onAccessibilityChange: (values: string[]) => void;
  onServicesChange: (values: string[]) => void;
  onGalleryChange: (items: GalleryItem[]) => void;
};

export function PlaceFormFields({
  cities,
  address,
  openingHours,
  phone,
  email,
  website,
  schedule,
  socialLinks,
  accessibility,
  services,
  gallery,
  cityId,
  latitude,
  longitude,
  requiredCoordinates,
  onAddress,
  onCityId,
  onCoordinates,
  onSelect,
  onAccessibilityChange,
  onServicesChange,
  onGalleryChange,
}: Props) {
  function toggleItem(list: string[], value: string, onChange: (next: string[]) => void) {
    onChange(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  }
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
        <Field label="Correo electrónico de contacto (opcional)">
          <Input
            name="email"
            type="email"
            maxLength={160}
            placeholder="contacto@museo.org"
            defaultValue={email ?? ""}
          />
        </Field>
        <Field label="Sitio web principal (opcional)">
          <Input
            name="website"
            type="url"
            maxLength={255}
            placeholder="https://museo.org"
            defaultValue={website ?? ""}
          />
        </Field>
      </Box>

      <Accordion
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
            Horarios estructurados por día (opcional)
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
            {WEEK_DAYS.map(({ key, label }) => (
              <Field key={key} label={label}>
                <Input
                  name={`schedule_${key}`}
                  maxLength={80}
                  placeholder="Ej. 9:00 a. m. – 6:00 p. m. o Cerrado"
                  defaultValue={schedule?.[key] ?? ""}
                />
              </Field>
            ))}
          </Box>
        </AccordionDetails>
      </Accordion>

      <Accordion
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
            Redes sociales independientes (opcional)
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
            {SOCIAL_NETWORKS.map(({ key, label, placeholder }) => (
              <Field key={key} label={label}>
                <Input
                  name={`social_${key}`}
                  type="url"
                  maxLength={255}
                  placeholder={placeholder}
                  defaultValue={socialLinks?.[key] ?? ""}
                />
              </Field>
            ))}
          </Box>
        </AccordionDetails>
      </Accordion>

      <Box sx={{ display: "grid", gap: 1.5 }}>
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>
            Accesibilidad (opcional)
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {PLACE_ACCESSIBILITY_OPTIONS.map((opt) => {
              const active = accessibility.includes(opt.value);
              return (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  clickable
                  size="small"
                  color={active ? "secondary" : "default"}
                  variant={active ? "filled" : "outlined"}
                  onClick={() => toggleItem(accessibility, opt.value, onAccessibilityChange)}
                />
              );
            })}
          </Box>
        </Box>
        <Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>
            Servicios disponibles (opcional)
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {PLACE_SERVICE_OPTIONS.map((opt) => {
              const active = services.includes(opt.value);
              return (
                <Chip
                  key={opt.value}
                  label={opt.label}
                  clickable
                  size="small"
                  color={active ? "secondary" : "default"}
                  variant={active ? "filled" : "outlined"}
                  onClick={() => toggleItem(services, opt.value, onServicesChange)}
                />
              );
            })}
          </Box>
        </Box>
      </Box>

      <Box sx={{ display: "grid", gap: 1.25 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          Galería de fotografías ({gallery.length}/12, opcional)
        </Typography>
        {gallery.length > 0 && (
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))",
              gap: 1.25,
            }}
          >
            {gallery.map((item) => (
              <Box
                key={item.id}
                sx={{
                  position: "relative",
                  borderRadius: 1.5,
                  overflow: "hidden",
                  border: "1px solid #d9e1dc",
                  aspectRatio: "4 / 3",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={item.alt || "Foto de galería"}
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
                <IconButton
                  type="button"
                  size="small"
                  aria-label="Quitar fotografía de la galería"
                  onClick={() => onGalleryChange(gallery.filter((g) => g.id !== item.id))}
                  sx={{
                    position: "absolute",
                    top: 4,
                    right: 4,
                    bgcolor: "rgba(18, 43, 35, 0.85)",
                    color: "#fff",
                    "&:hover": { bgcolor: "#ac421d" },
                  }}
                >
                  <X size={14} aria-hidden="true" />
                </IconButton>
              </Box>
            ))}
          </Box>
        )}
        {gallery.length < 12 && (
          <ImageUploader
            kind="PLACE"
            showPreview={false}
            onUploaded={(url, mediaId) => {
              if (mediaId && !gallery.some((g) => g.id === mediaId)) {
                onGalleryChange([...gallery, { id: mediaId, url, alt: null }]);
              }
            }}
          />
        )}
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
