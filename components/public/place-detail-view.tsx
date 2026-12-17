import type { ReactNode } from "react";
import Link from "next/link";
import { Box, Chip, Paper, Stack, Typography } from "@mui/material";
import { CalendarDays, Clock, Globe, Mail, MapPin, Phone } from "lucide-react";
import {
  ACCESSIBILITY_LABELS,
  SERVICE_LABELS,
  SOCIAL_NETWORKS,
  WEEK_DAYS,
  normalizePlaceSchedule,
  normalizePlaceSocialLinks,
} from "@/lib/content/place-attributes";
import { CatalogDetailHeader } from "@/components/public/catalog";
import { DetailActions } from "@/components/public/detail-actions";
import { RichTextRenderer } from "@/components/editor/rich-text-renderer";
import { PlaceMap } from "@/components/maps/place-map";
import { formatBogotaDateTime, formatPriceCOP } from "@/lib/utils/format";

export type PlaceDetailData = {
  name: string;
  slug: string;
  summary: string | null;
  content: unknown;
  address: string;
  openingHours?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  schedule?: unknown;
  socialLinks?: unknown;
  accessibility?: string[];
  services?: string[];
  gallery?: Array<{ media: { id: string; url: string; alt?: string | null } }>;
  coverMedia: { url: string; alt?: string | null } | null;
  categories: Array<{ category: { id: string; name: string; slug?: string } }>;
  cityLabel: string;
};

export type PlaceRelatedEvent = {
  slug: string;
  name: string;
  price: number | string | { toString(): string };
  occurrences: Array<{ startsAt: Date; endsAt: Date }>;
};

export function PlaceDetailView({
  place,
  point,
  events = [],
  now = new Date(),
  preview = false,
  favoriteAction,
}: {
  place: PlaceDetailData;
  point?: { latitude: number; longitude: number };
  events?: PlaceRelatedEvent[];
  now?: Date;
  preview?: boolean;
  favoriteAction?: ReactNode;
}) {
  const schedule = normalizePlaceSchedule(place.schedule);
  const socialLinks = normalizePlaceSocialLinks(place.socialLinks);
  const gallery = place.gallery ?? [];
  const accessibility = place.accessibility ?? [];
  const services = place.services ?? [];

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
          <Link href="/lugares">Lugares</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{place.name}</span>
        </Box>
      )}

      <CatalogDetailHeader item={place} city={place.cityLabel} heading={preview ? "h2" : "h1"}>
        <Typography component="p">{place.address || "Dirección por definir"}</Typography>
        {place.categories.length > 0 && (
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", my: 1.5 }}>
            {place.categories.map(({ category }) =>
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
          {place.summary && (
            <Typography component="p" sx={{ fontSize: "1.06rem", lineHeight: 1.65 }}>
              {place.summary}
            </Typography>
          )}
          <RichTextRenderer content={place.content as never} />

          {gallery.length > 0 && (
            <Box component="section" aria-labelledby={preview ? undefined : "place-gallery"}>
              <Typography
                component={preview ? "h3" : "h2"}
                variant="h5"
                id={preview ? undefined : "place-gallery"}
                sx={{ mb: 1.5, fontWeight: 700, fontFamily: "Georgia, serif" }}
              >
                Galería ({gallery.length})
              </Typography>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "repeat(2, minmax(0, 1fr))",
                    sm: "repeat(3, minmax(0, 1fr))",
                  },
                  gap: 1.5,
                }}
              >
                {gallery.map(({ media }) => (
                  <Box
                    key={media.id}
                    sx={{
                      borderRadius: 1.5,
                      overflow: "hidden",
                      border: "1px solid #d9e1dc",
                      aspectRatio: "4 / 3",
                      bgcolor: "#f3f6f4",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={media.url}
                      alt={media.alt || place.name}
                      loading="lazy"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                      }}
                    />
                  </Box>
                ))}
              </Box>
            </Box>
          )}

          {(accessibility.length > 0 || services.length > 0) && (
            <Box component="section" sx={{ display: "grid", gap: 1.5 }}>
              {accessibility.length > 0 && (
                <Box>
                  <Typography
                    component={preview ? "h3" : "h2"}
                    variant="subtitle1"
                    sx={{ fontWeight: 700, mb: 0.75 }}
                  >
                    Accesibilidad
                  </Typography>
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                    {accessibility.map((item) => (
                      <Chip
                        key={item}
                        size="small"
                        label={ACCESSIBILITY_LABELS[item] ?? item}
                        color="secondary"
                        variant="outlined"
                      />
                    ))}
                  </Box>
                </Box>
              )}
              {services.length > 0 && (
                <Box>
                  <Typography
                    component={preview ? "h3" : "h2"}
                    variant="subtitle1"
                    sx={{ fontWeight: 700, mb: 0.75 }}
                  >
                    Servicios disponibles
                  </Typography>
                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                    {services.map((item) => (
                      <Chip
                        key={item}
                        size="small"
                        label={SERVICE_LABELS[item] ?? item}
                        variant="outlined"
                      />
                    ))}
                  </Box>
                </Box>
              )}
            </Box>
          )}

          {events.length > 0 && (
            <Box
              component="section"
              aria-labelledby={preview ? undefined : "place-events"}
              sx={{ overflowWrap: "anywhere" }}
            >
              <Typography
                component={preview ? "h3" : "h2"}
                variant="h5"
                id={preview ? undefined : "place-events"}
                sx={{ mb: 1.5, fontWeight: 700, fontFamily: "Georgia, serif" }}
              >
                Eventos en este lugar ({events.length})
              </Typography>
              <Stack spacing={1.5}>
                {events.map((event) => {
                  const nextOcc =
                    event.occurrences.find((occ) => occ.endsAt > now) ?? event.occurrences.at(-1);
                  const schedule = normalizePlaceSchedule(place.schedule);
                  const socialLinks = normalizePlaceSocialLinks(place.socialLinks);
                  const gallery = place.gallery ?? [];
                  const accessibility = place.accessibility ?? [];
                  const services = place.services ?? [];

                  return (
                    <Paper
                      key={event.slug}
                      variant="outlined"
                      sx={{
                        p: 2,
                        borderRadius: 1.5,
                        borderColor: "#d9e1dc",
                        bgcolor: "background.paper",
                        display: "flex",
                        flexDirection: "column",
                        gap: 0.75,
                      }}
                    >
                      <Link
                        href={"/eventos/" + event.slug}
                        style={{
                          fontWeight: 700,
                          textDecoration: "underline",
                          textUnderlineOffset: "4px",
                          color: "var(--cultura-forest)",
                        }}
                      >
                        {event.name}
                      </Link>
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: 1,
                          fontSize: "0.85rem",
                          color: "text.secondary",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {nextOcc && (
                          <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                            <CalendarDays size={15} aria-hidden="true" />
                            <span>{formatBogotaDateTime(nextOcc.startsAt)}</span>
                          </Box>
                        )}
                        <Typography
                          component="span"
                          variant="body2"
                          sx={{ fontWeight: 700, color: "primary.main" }}
                        >
                          {formatPriceCOP(event.price)}
                        </Typography>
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
          aria-label="Ficha rápida del lugar"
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
            Información del lugar
          </Typography>

          <Stack spacing={1.15} sx={{ fontSize: "0.9rem" }}>
            <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
              <MapPin size={16} aria-hidden="true" color="#205948" style={{ marginTop: 2 }} />
              <span>
                {place.address || "Dirección por definir"} · {place.cityLabel}
              </span>
            </Box>
            {place.openingHours && (
              <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
                <Clock size={16} aria-hidden="true" color="#205948" style={{ marginTop: 2 }} />
                <span>
                  <strong>Horarios:</strong> {place.openingHours}
                </span>
              </Box>
            )}
            {place.phone && (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Phone size={16} aria-hidden="true" color="#205948" />
                <span>{place.phone}</span>
              </Box>
            )}
            {place.email && (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                <Mail size={16} aria-hidden="true" color="#205948" style={{ flexShrink: 0 }} />
                <a
                  href={`mailto:${place.email}`}
                  style={{
                    textDecoration: "underline",
                    color: "var(--cultura-forest)",
                    overflowWrap: "anywhere",
                  }}
                >
                  {place.email}
                </a>
              </Box>
            )}
            {place.website && (
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                <Globe size={16} aria-hidden="true" color="#205948" style={{ flexShrink: 0 }} />
                <a
                  href={place.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    textDecoration: "underline",
                    color: "var(--cultura-forest)",
                    overflowWrap: "anywhere",
                  }}
                >
                  {place.website}
                </a>
              </Box>
            )}
            {schedule && (
              <Box sx={{ display: "grid", gap: 0.5, pt: 0.5 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: "#153c32" }}>
                  Horarios por día
                </Typography>
                {WEEK_DAYS.filter(({ key }) => schedule[key]).map(({ key, label }) => (
                  <Box
                    key={key}
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 1,
                      fontSize: "0.82rem",
                    }}
                  >
                    <strong>{label}:</strong>
                    <span>{schedule[key]}</span>
                  </Box>
                ))}
              </Box>
            )}
            {socialLinks && (
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, pt: 0.5 }}>
                {SOCIAL_NETWORKS.filter(({ key }) => socialLinks[key]).map(({ key, label }) => (
                  <a
                    key={key}
                    href={socialLinks[key]}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ textDecoration: "none" }}
                  >
                    <Chip size="small" label={label} variant="outlined" clickable />
                  </a>
                ))}
              </Box>
            )}
          </Stack>

          <DetailActions title={place.name} point={point} disabled={preview} />

          {point && (
            <Box component="section" aria-labelledby={preview ? undefined : "place-location"}>
              <Typography
                component={preview ? "h4" : "h2"}
                variant="subtitle2"
                id={preview ? undefined : "place-location"}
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
