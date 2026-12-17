import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Mis favoritos" };
import { CalendarDays, Compass, Heart, MapPin } from "lucide-react";
import { Box, Chip, Paper, Stack, Typography } from "@mui/material";
import { requireUser } from "@/lib/auth/guards";
import { favoriteService } from "@/lib/services/favorite.service";
import { PageContainer } from "@/components/ui/page-container";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { NextLinkAdapter } from "@/components/ui/next-link-adapter";
import { FavoriteButton } from "@/components/favorite-button";
import {
  formatBogotaDateTime,
  formatPriceCOP,
  resolveCategoryPresentation,
} from "@/lib/utils/format";

function coverUrl(
  coverMedia: { url: string } | null,
  categories: { category: { name: string } }[],
) {
  return coverMedia?.url || resolveCategoryPresentation(categories).illustrationUrl;
}

export default async function DashboardFavoritesPage() {
  const actor = await requireUser("/dashboard/favoritos");
  const [events, places] = await favoriteService.list(actor.id);
  const now = new Date();
  const totalFavorites = events.length + places.length;

  return (
    <PageContainer component="main">
      <DashboardPageHeader
        title="Favoritos"
        description="Eventos y lugares publicados que guardaste para volver a consultarlos rápidamente."
        action={
          <Chip
            icon={<Heart size={15} aria-hidden="true" />}
            label={`${totalFavorites} ${totalFavorites === 1 ? "guardado" : "guardados"}`}
            color="primary"
            variant="outlined"
            sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
          />
        }
      />

      <Box component="section" aria-labelledby="favorites-events" sx={{ mt: 3 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 1,
            mb: 2,
          }}
        >
          <Typography
            component="h2"
            variant="h5"
            id="favorites-events"
            sx={{ display: "inline-flex", alignItems: "center", gap: 1, fontWeight: 700 }}
          >
            <CalendarDays size={20} aria-hidden="true" />
            Eventos ({events.length})
          </Typography>
          <Button component={NextLinkAdapter} href="/eventos" variant="outline">
            Explorar eventos
          </Button>
        </Box>

        {events.length === 0 ? (
          <EmptyState>
            Aún no has guardado eventos.{" "}
            <Link href="/eventos" style={{ textDecoration: "underline", fontWeight: 700 }}>
              Explorar eventos
            </Link>
          </EmptyState>
        ) : (
          <Stack spacing={1.5}>
            {events.map(({ event }) => {
              const nextOcc =
                event.occurrences.find((occ) => occ.endsAt > now) ?? event.occurrences.at(-1);
              return (
                <Paper
                  key={event.id}
                  component="article"
                  variant="outlined"
                  sx={{
                    overflow: "hidden",
                    borderRadius: 2,
                    borderColor: "#d9e1dc",
                    bgcolor: "background.paper",
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "148px minmax(0, 1fr) auto" },
                    alignItems: "center",
                  }}
                >
                  <Box
                    component="img"
                    src={coverUrl(event.coverMedia, event.categories)}
                    alt=""
                    width={296}
                    height={180}
                    loading="lazy"
                    sx={{
                      width: "100%",
                      height: { xs: 140, sm: "100%" },
                      minHeight: { sm: 118 },
                      objectFit: "cover",
                      display: "block",
                      bgcolor: "#f8dfb2",
                    }}
                  />
                  <Box sx={{ p: 2, minWidth: 0, overflowWrap: "anywhere" }}>
                    <Typography variant="h6" component="h3" sx={{ m: 0, fontWeight: 700 }}>
                      <Link
                        href={`/eventos/${event.slug}`}
                        style={{
                          color: "var(--cultura-forest)",
                          textDecoration: "underline",
                          textUnderlineOffset: "4px",
                        }}
                      >
                        {event.name}
                      </Link>
                    </Typography>
                    {event.summary && (
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{
                          mt: 0.5,
                          display: "-webkit-box",
                          overflow: "hidden",
                          WebkitBoxOrient: "vertical",
                          WebkitLineClamp: 2,
                        }}
                      >
                        {event.summary}
                      </Typography>
                    )}
                    <Box
                      sx={{
                        mt: 1,
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 1.5,
                        alignItems: "center",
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
                      {event.place && (
                        <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                          <MapPin size={15} aria-hidden="true" />
                          <span>{event.place.name}</span>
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
                  </Box>
                  <Box sx={{ px: 2, pb: { xs: 2, sm: 0 }, justifySelf: { sm: "end" } }}>
                    <FavoriteButton type="event" targetId={event.id} saved />
                  </Box>
                </Paper>
              );
            })}
          </Stack>
        )}
      </Box>

      <Box component="section" aria-labelledby="favorites-places" sx={{ mt: 5 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 1,
            mb: 2,
          }}
        >
          <Typography
            component="h2"
            variant="h5"
            id="favorites-places"
            sx={{ display: "inline-flex", alignItems: "center", gap: 1, fontWeight: 700 }}
          >
            <Compass size={20} aria-hidden="true" />
            Lugares ({places.length})
          </Typography>
          <Button component={NextLinkAdapter} href="/lugares" variant="outline">
            Explorar lugares
          </Button>
        </Box>

        {places.length === 0 ? (
          <EmptyState>
            Aún no has guardado lugares.{" "}
            <Link href="/lugares" style={{ textDecoration: "underline", fontWeight: 700 }}>
              Explorar lugares
            </Link>
          </EmptyState>
        ) : (
          <Stack spacing={1.5}>
            {places.map(({ place }) => (
              <Paper
                key={place.id}
                component="article"
                variant="outlined"
                sx={{
                  overflow: "hidden",
                  borderRadius: 2,
                  borderColor: "#d9e1dc",
                  bgcolor: "background.paper",
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "148px minmax(0, 1fr) auto" },
                  alignItems: "center",
                }}
              >
                <Box
                  component="img"
                  src={coverUrl(place.coverMedia, place.categories)}
                  alt=""
                  width={296}
                  height={180}
                  loading="lazy"
                  sx={{
                    width: "100%",
                    height: { xs: 140, sm: "100%" },
                    minHeight: { sm: 118 },
                    objectFit: "cover",
                    display: "block",
                    bgcolor: "#f8dfb2",
                  }}
                />
                <Box sx={{ p: 2, minWidth: 0, overflowWrap: "anywhere" }}>
                  <Typography variant="h6" component="h3" sx={{ m: 0, fontWeight: 700 }}>
                    <Link
                      href={`/lugares/${place.slug}`}
                      style={{
                        color: "var(--cultura-forest)",
                        textDecoration: "underline",
                        textUnderlineOffset: "4px",
                      }}
                    >
                      {place.name}
                    </Link>
                  </Typography>
                  {place.summary && (
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{
                        mt: 0.5,
                        display: "-webkit-box",
                        overflow: "hidden",
                        WebkitBoxOrient: "vertical",
                        WebkitLineClamp: 2,
                      }}
                    >
                      {place.summary}
                    </Typography>
                  )}
                  <Box
                    sx={{
                      mt: 1,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.5,
                      fontSize: "0.85rem",
                      color: "text.secondary",
                    }}
                  >
                    <MapPin size={15} aria-hidden="true" />
                    <span>
                      {place.city.name} · {place.address}
                    </span>
                  </Box>
                </Box>
                <Box sx={{ px: 2, pb: { xs: 2, sm: 0 }, justifySelf: { sm: "end" } }}>
                  <FavoriteButton type="place" targetId={place.id} saved />
                </Box>
              </Paper>
            ))}
          </Stack>
        )}
      </Box>
    </PageContainer>
  );
}
