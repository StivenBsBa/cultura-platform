import type { ReactNode } from "react";
import Link from "next/link";
import { Box, Chip, Paper, Stack, Typography } from "@mui/material";
import { CalendarDays, MapPin, Users, Video } from "lucide-react";
import { CatalogDetailHeader } from "@/components/public/catalog";
import { DetailActions } from "@/components/public/detail-actions";
import { RichTextRenderer } from "@/components/editor/rich-text-renderer";
import { PlaceMap } from "@/components/maps/place-map";
import { formatBogotaDateTime, formatPriceCOP } from "@/lib/utils/format";

const MODALITY_LABELS: Record<string, string> = {
  IN_PERSON: "Presencial",
  VIRTUAL: "Virtual",
  HYBRID: "Híbrido",
};

export type EventDetailOccurrence = {
  id?: string;
  startsAt: Date | string;
  endsAt: Date | string;
  isRescheduled?: boolean;
  rescheduleNote?: string | null;
};

export type EventDetailData = {
  name: string;
  slug: string;
  summary: string | null;
  content: unknown;
  price: number | string | { toString(): string };
  capacity: number | null;
  modality?: "IN_PERSON" | "VIRTUAL" | "HYBRID" | null;
  registrationUrl?: string | null;
  virtualUrl?: string | null;
  virtualUrlPrivate?: boolean;
  audience?: string | null;
  coverMedia: { url: string; alt?: string | null } | null;
  categories: Array<{ category: { id: string; name: string; slug?: string } }>;
  place?: {
    name: string;
    slug?: string;
    address: string;
    city: { name: string };
  } | null;
  occurrences: EventDetailOccurrence[];
};

function toDate(value: Date | string): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function EventDetailView({
  event,
  point,
  selectedSessionId,
  now = new Date(),
  preview = false,
  favoriteAction,
}: {
  event: EventDetailData;
  point?: { latitude: number; longitude: number };
  selectedSessionId?: string;
  now?: Date;
  preview?: boolean;
  favoriteAction?: ReactNode;
}) {
  const validOccurrences = event.occurrences.flatMap((occ, idx) => {
    const startsAt = toDate(occ.startsAt);
    const endsAt = toDate(occ.endsAt);
    return startsAt && endsAt
      ? [
          {
            key: occ.id ?? `occ-${idx}`,
            id: occ.id,
            startsAt,
            endsAt,
            isRescheduled: Boolean(occ.isRescheduled),
            rescheduleNote: occ.rescheduleNote ?? null,
          },
        ]
      : [];
  });

  const occurrence =
    validOccurrences.find((o) => selectedSessionId && o.id === selectedSessionId) ??
    validOccurrences.find((o) => o.endsAt > now) ??
    validOccurrences.at(-1);

  const modalityLabel = MODALITY_LABELS[event.modality ?? "IN_PERSON"] ?? "Presencial";

  return (
    <>
      {!preview && (
        <Box
          component="nav"
          aria-label="Ruta de navegación"
          sx={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 0.75,
            mb: 1.5,
            fontSize: "0.85rem",
            color: "text.secondary",
            "& a": { color: "inherit", textDecoration: "underline", textUnderlineOffset: "3px" },
          }}
        >
          <Link href="/">Inicio</Link>
          <span aria-hidden="true">/</span>
          <Link href="/eventos">Eventos</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{event.name}</span>
        </Box>
      )}

      <CatalogDetailHeader
        item={event}
        city={
          event.place?.city.name ??
          (event.modality === "VIRTUAL" ? "Evento virtual" : "Ubicación no disponible")
        }
        heading={preview ? "h2" : "h1"}
      >
        {occurrence && (
          <Typography component="p">
            <strong>
              {occurrence.endsAt <= now
                ? "Finalizado"
                : occurrence.startsAt <= now
                  ? "En curso"
                  : "Fecha"}
            </strong>
            {" · "}
            <time dateTime={occurrence.startsAt.toISOString()}>
              {formatBogotaDateTime(occurrence.startsAt)}
            </time>
          </Typography>
        )}
        {event.place && (
          <Typography component="p">
            <strong>Lugar:</strong>{" "}
            {!preview && event.place.slug ? (
              <Link
                href={`/lugares/${event.place.slug}`}
                style={{ textDecoration: "underline", textUnderlineOffset: "4px" }}
              >
                {event.place.name}
              </Link>
            ) : (
              event.place.name
            )}
          </Typography>
        )}
        <Typography component="p" sx={{ fontVariantNumeric: "tabular-nums" }}>
          <strong>Precio:</strong> {formatPriceCOP(event.price)}
        </Typography>
        {event.capacity !== null && (
          <Typography component="p" sx={{ fontVariantNumeric: "tabular-nums" }}>
            <strong>Aforo:</strong> {event.capacity} personas
          </Typography>
        )}
        {event.categories.length > 0 && (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, my: 1.5 }}>
            {event.categories.map(({ category }) =>
              !preview && category.slug ? (
                <Link
                  key={category.id}
                  href={"/categorias/" + category.slug}
                  style={{ textDecoration: "none" }}
                >
                  <Chip
                    label={category.name}
                    size="small"
                    color="secondary"
                    variant="outlined"
                    sx={{ cursor: "pointer", "&:hover": { bgcolor: "var(--cultura-mint)" } }}
                  />
                </Link>
              ) : (
                <Chip
                  key={category.id}
                  label={category.name}
                  size="small"
                  color="secondary"
                  variant="outlined"
                />
              ),
            )}
          </Box>
        )}
        {favoriteAction && <Box sx={{ mt: 1.5 }}>{favoriteAction}</Box>}
      </CatalogDetailHeader>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: preview
            ? "minmax(0, 1fr)"
            : { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 340px" },
          gap: { xs: 3, lg: 4 },
          alignItems: "start",
        }}
      >
        <Box
          sx={{
            minWidth: 0,
            overflowWrap: "anywhere",
            "& > p": { mb: 1.5 },
            "& > section": { mt: 4 },
          }}
        >
          {event.summary && (
            <Typography component="p" sx={{ fontSize: "1.06rem", lineHeight: 1.65 }}>
              {event.summary}
            </Typography>
          )}
          <RichTextRenderer content={event.content as never} />

          {validOccurrences.length > 0 && (
            <Box component="section" aria-labelledby={preview ? undefined : "event-schedule"}>
              <Typography
                component={preview ? "h3" : "h2"}
                variant="h5"
                id={preview ? undefined : "event-schedule"}
                sx={{ mb: 1.5, fontWeight: 700, fontFamily: "Georgia, serif" }}
              >
                Fechas y horarios
              </Typography>
              <Stack component="ul" spacing={1} sx={{ listStyle: "none", p: 0, m: 0 }}>
                {validOccurrences.map((session) => {
                  const statusLabel =
                    session.endsAt <= now
                      ? "Finalizado"
                      : session.startsAt <= now
                        ? "En curso"
                        : "Próxima";
                  const isSelected = occurrence?.key === session.key;
                  return (
                    <Paper
                      key={session.key}
                      component="li"
                      variant="outlined"
                      sx={{
                        px: 2,
                        py: 1.25,
                        borderRadius: 1.5,
                        borderColor: isSelected ? "secondary.main" : "#d9e1dc",
                        bgcolor: isSelected ? "#f3f8f5" : "background.paper",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: 1,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      <span>
                        <time dateTime={session.startsAt.toISOString()}>
                          {formatBogotaDateTime(session.startsAt)}
                        </time>{" "}
                        a{" "}
                        <time dateTime={session.endsAt.toISOString()}>
                          {formatBogotaDateTime(session.endsAt)}
                        </time>
                      </span>
                      <Box
                        sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}
                      >
                        {session.isRescheduled && (
                          <Chip
                            size="small"
                            label={
                              session.rescheduleNote
                                ? `Reprogramada · ${session.rescheduleNote}`
                                : "Reprogramada"
                            }
                            color="warning"
                            variant="outlined"
                          />
                        )}
                        <Chip
                          size="small"
                          label={statusLabel}
                          color={statusLabel === "Finalizado" ? "default" : "secondary"}
                          variant={statusLabel === "Próxima" ? "outlined" : "filled"}
                        />
                      </Box>
                    </Paper>
                  );
                })}
              </Stack>
            </Box>
          )}
        </Box>

        <Paper
          component="aside"
          variant="outlined"
          aria-label="Ficha rápida del evento"
          sx={{
            p: 2.25,
            borderRadius: 2,
            borderColor: "#d9e1dc",
            bgcolor: "var(--cultura-surface)",
            display: "grid",
            gap: 1.75,
            position: preview ? "static" : { lg: "sticky" },
            top: preview ? undefined : { lg: "calc(var(--cultura-header-height) + 20px)" },
          }}
        >
          <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 800, color: "#153c32" }}>
            Datos clave
          </Typography>

          <Stack spacing={1.15} sx={{ fontSize: "0.9rem" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Video size={16} aria-hidden="true" color="#205948" />
              <span>
                <strong>Modalidad:</strong> {modalityLabel}
              </span>
            </Box>
            {event.audience && (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Users size={16} aria-hidden="true" color="#205948" />
                <span>
                  <strong>Público:</strong> {event.audience}
                </span>
              </Box>
            )}
            {occurrence && (
              <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
                <CalendarDays
                  size={16}
                  aria-hidden="true"
                  color="#205948"
                  style={{ marginTop: 2 }}
                />
                <span>{formatBogotaDateTime(occurrence.startsAt)}</span>
              </Box>
            )}
            {event.virtualUrl && (
              <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
                <Video size={16} aria-hidden="true" color="#205948" style={{ marginTop: 2 }} />
                <a
                  href={event.virtualUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    textDecoration: "underline",
                    color: "var(--cultura-forest)",
                    fontWeight: 600,
                    overflowWrap: "anywhere",
                  }}
                >
                  Enlace de transmisión
                </a>
              </Box>
            )}
            {event.virtualUrlPrivate && !event.virtualUrl && (
              <Typography variant="caption" color="text.secondary">
                El enlace de transmisión es privado. Inicia sesión para consultarlo.
              </Typography>
            )}
            {event.place && (
              <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
                <MapPin size={16} aria-hidden="true" color="#205948" style={{ marginTop: 2 }} />
                <span>
                  {event.place.name}
                  {event.place.address ? ` · ${event.place.address}` : ""}
                </span>
              </Box>
            )}
          </Stack>

          <DetailActions
            title={event.name}
            point={point}
            registrationUrl={event.registrationUrl}
            disabled={preview}
            calendarEvent={
              occurrence
                ? {
                    title: event.name,
                    description: event.summary,
                    location: event.place
                      ? `${event.place.name}${event.place.address ? `, ${event.place.address}` : ""}`
                      : undefined,
                    startsAtIso: occurrence.startsAt.toISOString(),
                    endsAtIso: occurrence.endsAt.toISOString(),
                  }
                : undefined
            }
          />

          {point && event.place && (
            <Box component="section" aria-labelledby={preview ? undefined : "event-location"}>
              <Typography
                component={preview ? "h4" : "h2"}
                variant="subtitle2"
                id={preview ? undefined : "event-location"}
                sx={{ mb: 1, fontWeight: 700 }}
              >
                Ubicación
              </Typography>
              <PlaceMap
                {...point}
                height={{ xs: 200, sm: 220 }}
                ariaLabel={preview ? "Mapa de vista previa" : "Mapa de lugares"}
              />
            </Box>
          )}
        </Paper>
      </Box>
    </>
  );
}
