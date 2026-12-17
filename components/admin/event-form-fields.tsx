import { useState, type ReactNode } from "react";
import { formatEventInput } from "@/lib/utils/event-time";
import { formatPriceCOP } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { PlaceSelector, type SelectedPlaceDetails } from "@/components/events/place-selector";
import { Input, Select } from "@/components/ui/form-field";
import { Box, Chip, FormControlLabel, MenuItem, Paper, Switch, Typography } from "@mui/material";
import { Copy } from "lucide-react";

export type OccurrenceDraft = {
  id?: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  isRescheduled?: boolean;
  rescheduleNote?: string | null;
};

type Props = {
  placeId?: string;
  price?: string;
  capacity?: number | string | null;
  modality?: "IN_PERSON" | "VIRTUAL" | "HYBRID";
  registrationUrl?: string | null;
  virtualUrl?: string | null;
  virtualUrlPrivate?: boolean;
  audience?: string | null;
  occurrences: OccurrenceDraft[];
  onPlaceChange: () => void;
  onPlaceDetails?: (place: SelectedPlaceDetails | null) => void;
  onChange: (items: OccurrenceDraft[]) => void;
};

const empty = (): OccurrenceDraft => ({ startsAt: "", endsAt: "", timezone: "America/Bogota" });

function shiftLocalDateTime(raw: string, days: number, timezone: string): string {
  const formatted = formatEventInput(raw, timezone);
  if (!formatted) return "";
  const parsed = new Date(`${formatted}:00-05:00`);
  if (Number.isNaN(parsed.getTime())) return "";
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return formatEventInput(parsed.toISOString(), timezone);
}

export function EventFormFields({
  placeId,
  price,
  capacity,
  modality = "IN_PERSON",
  registrationUrl,
  virtualUrl,
  virtualUrlPrivate = false,
  audience,
  occurrences,
  onChange,
  onPlaceChange,
  onPlaceDetails,
}: Props) {
  const [priceValue, setPriceValue] = useState(price ?? "0");
  const [currentModality, setCurrentModality] = useState<"IN_PERSON" | "VIRTUAL" | "HYBRID">(
    modality,
  );
  const [privateStream, setPrivateStream] = useState(virtualUrlPrivate);
  const numericPrice = Number(priceValue);
  const isFree = priceValue !== "" && Number.isFinite(numericPrice) && numericPrice === 0;
  const priceLabel =
    priceValue !== "" && Number.isFinite(numericPrice) && numericPrice >= 0
      ? formatPriceCOP(numericPrice)
      : null;

  function duplicateOccurrence(index: number, days: number) {
    if (occurrences.length >= 50) return;
    const base = occurrences[index];
    const next: OccurrenceDraft = {
      startsAt: shiftLocalDateTime(base.startsAt, days, base.timezone),
      endsAt: shiftLocalDateTime(base.endsAt, days, base.timezone),
      timezone: base.timezone,
    };
    onChange([...occurrences.slice(0, index + 1), next, ...occurrences.slice(index + 1)]);
  }

  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <PlaceSelector initialId={placeId} onChange={onPlaceChange} onPlaceDetails={onPlaceDetails} />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
          gap: 2,
          alignItems: "start",
        }}
      >
        <Box sx={{ display: "grid", gap: 0.75 }}>
          <Field label="Precio en COP (0 si es gratis)">
            <Input
              name="price"
              type="number"
              min="0"
              step="0.01"
              value={priceValue}
              onChange={(event) => setPriceValue(event.target.value)}
            />
          </Field>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1,
              flexWrap: "wrap",
            }}
          >
            <FormControlLabel
              sx={{ m: 0 }}
              control={
                <Switch
                  size="small"
                  checked={isFree}
                  onChange={(event) => setPriceValue(event.target.checked ? "0" : "20000")}
                />
              }
              label={<Typography variant="body2">Entrada libre</Typography>}
            />
            {priceLabel && (
              <Chip
                size="small"
                label={priceLabel}
                color={numericPrice === 0 ? "secondary" : "default"}
                variant="outlined"
              />
            )}
          </Box>
        </Box>

        <Field label="Capacidad (opcional)">
          <Input
            name="capacity"
            type="number"
            min="1"
            placeholder="Ej. 120"
            defaultValue={capacity ?? ""}
          />
        </Field>

        <Field label="Modalidad">
          <Select
            name="modality"
            inputProps={{ "aria-label": "Modalidad" }}
            value={currentModality}
            onChange={(event) =>
              setCurrentModality(event.target.value as "IN_PERSON" | "VIRTUAL" | "HYBRID")
            }
          >
            <MenuItem value="IN_PERSON">Presencial</MenuItem>
            <MenuItem value="VIRTUAL">Virtual</MenuItem>
            <MenuItem value="HYBRID">Híbrido</MenuItem>
          </Select>
        </Field>

        <Field label="Público recomendado (opcional)">
          <Input
            name="audience"
            maxLength={120}
            placeholder="Ej. Todo público, Familiar, +14 años"
            defaultValue={audience ?? ""}
          />
        </Field>

        <Box sx={{ gridColumn: { sm: "1 / -1" }, display: "grid", gap: 1.5 }}>
          <Field label="Enlace de inscripción o boletería (opcional)">
            <Input
              name="registrationUrl"
              type="url"
              maxLength={255}
              placeholder="https://inscripciones.tu-evento.org"
              defaultValue={registrationUrl ?? ""}
            />
          </Field>

          {currentModality !== "IN_PERSON" && (
            <Box sx={{ display: "grid", gap: 1 }}>
              <Field label="Enlace de transmisión o acceso virtual (opcional)">
                <Input
                  name="virtualUrl"
                  type="url"
                  maxLength={255}
                  placeholder="https://meet.jit.si/... o https://youtube.com/live/..."
                  defaultValue={virtualUrl ?? ""}
                />
              </Field>
              <FormControlLabel
                sx={{ m: 0 }}
                control={
                  <Switch
                    name="virtualUrlPrivate"
                    size="small"
                    checked={privateStream}
                    onChange={(event) => setPrivateStream(event.target.checked)}
                  />
                }
                label={
                  <Typography variant="body2" color="text.secondary">
                    Mantener enlace virtual privado (visible solo para usuarios autenticados)
                  </Typography>
                }
              />
            </Box>
          )}
        </Box>
      </Box>

      <Box component="section" aria-label="Fechas del evento" sx={{ display: "grid", gap: 1.5 }}>
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 2,
            flexWrap: "wrap",
          }}
        >
          <Box>
            <Typography component="h3" variant="h6" sx={{ fontWeight: 700 }}>
              Fechas y horarios
            </Typography>
            <Typography component="p" variant="body2" color="text.secondary">
              Agrega todas las funciones o sesiones del evento en horario de Colombia.
            </Typography>
          </Box>
          <Button
            type="button"
            variant="secondary"
            disabled={occurrences.length >= 50}
            onClick={() => onChange([...occurrences, empty()])}
          >
            Agregar fecha
          </Button>
        </Box>
        {occurrences.map((item, index) => (
          <Paper
            component="fieldset"
            key={item.id ?? `new-${index}`}
            variant="outlined"
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2,minmax(0,1fr))" },
              alignItems: "end",
              gap: 1.5,
              p: 2,
              borderRadius: 1.5,
              borderColor: "#d9e1dc",
              minWidth: 0,
              "& input": { minWidth: 0 },
              bgcolor: "#fafaf7",
            }}
          >
            <legend style={{ fontWeight: 700, padding: "0 6px", color: "#153c32" }}>
              Fecha {index + 1}
            </legend>
            <Field label="Inicio">
              <Input
                type="datetime-local"
                required
                value={formatEventInput(item.startsAt, item.timezone)}
                onChange={(event) =>
                  onChange(
                    occurrences.map((value, position) =>
                      position === index ? { ...value, startsAt: event.target.value } : value,
                    ),
                  )
                }
              />
            </Field>
            <Field label="Fin">
              <Input
                type="datetime-local"
                required
                value={formatEventInput(item.endsAt, item.timezone)}
                onChange={(event) =>
                  onChange(
                    occurrences.map((value, position) =>
                      position === index ? { ...value, endsAt: event.target.value } : value,
                    ),
                  )
                }
              />
            </Field>
            <Field label="Zona horaria">
              <Input
                required
                value={item.timezone}
                onChange={(event) =>
                  onChange(
                    occurrences.map((value, position) =>
                      position === index ? { ...value, timezone: event.target.value } : value,
                    ),
                  )
                }
              />
            </Field>
            <Box sx={{ display: "grid", gap: 0.75 }}>
              <FormControlLabel
                sx={{ m: 0 }}
                control={
                  <Switch
                    size="small"
                    checked={Boolean(item.isRescheduled)}
                    onChange={(event) =>
                      onChange(
                        occurrences.map((value, position) =>
                          position === index
                            ? {
                                ...value,
                                isRescheduled: event.target.checked,
                                rescheduleNote: event.target.checked ? value.rescheduleNote : "",
                              }
                            : value,
                        ),
                      )
                    }
                  />
                }
                label={<Typography variant="body2">Marcar como reprogramada</Typography>}
              />
              {item.isRescheduled && (
                <Input
                  placeholder="Nota de reprogramación (opcional)"
                  maxLength={200}
                  value={item.rescheduleNote ?? ""}
                  onChange={(event) =>
                    onChange(
                      occurrences.map((value, position) =>
                        position === index
                          ? { ...value, rescheduleNote: event.target.value }
                          : value,
                      ),
                    )
                  }
                />
              )}
            </Box>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, justifyContent: "flex-end" }}>
              {item.startsAt && item.endsAt && occurrences.length < 50 && (
                <>
                  <Button
                    variant="outline"
                    type="button"
                    startIcon={<Copy size={14} aria-hidden="true" />}
                    onClick={() => duplicateOccurrence(index, 1)}
                    sx={{ fontSize: "0.8rem", px: 1.25 }}
                  >
                    +1 día
                  </Button>
                  <Button
                    variant="outline"
                    type="button"
                    startIcon={<Copy size={14} aria-hidden="true" />}
                    onClick={() => duplicateOccurrence(index, 7)}
                    sx={{ fontSize: "0.8rem", px: 1.25 }}
                  >
                    +1 semana
                  </Button>
                </>
              )}
              <Button
                variant="ghost"
                type="button"
                disabled={occurrences.length === 1}
                onClick={() => onChange(occurrences.filter((_, position) => position !== index))}
              >
                Eliminar fecha
              </Button>
            </Box>
          </Paper>
        ))}
      </Box>
    </Box>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box
      component="label"
      sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 0.75, fontWeight: 600 }}
    >
      {label}
      {children}
    </Box>
  );
}
