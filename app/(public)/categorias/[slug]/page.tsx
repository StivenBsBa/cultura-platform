import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Box, Chip, Typography } from "@mui/material";
import { ArrowRight } from "lucide-react";
import { currentActor } from "@/lib/auth/session";
import { categoryService } from "@/lib/services/category.service";
import { eventService } from "@/lib/services/event.service";
import { favoriteService } from "@/lib/services/favorite.service";
import { placeService } from "@/lib/services/place.service";
import { PageContainer } from "@/components/ui/page-container";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationNav } from "@/components/ui/pagination-nav";
import { CatalogCard, CatalogGrid } from "@/components/public/catalog";

const findCategory = cache(categoryService.findBySlug);
const PAGE_SIZE = 12;
const scopeLabel = { EVENT: "Solo eventos", PLACE: "Solo lugares", BOTH: "Eventos y lugares" };

type CategorySearchParams = {
  eventsPage?: string;
  placesPage?: string;
};

function parsePositivePage(value?: string) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 10000 ? n : 1;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const category = await findCategory((await params).slug);
  if (!category) return {};
  const description = (
    category.description || `Explora eventos y lugares culturales en la categoría ${category.name}.`
  ).slice(0, 160);
  return {
    title: category.name,
    description,
    alternates: { canonical: `/categorias/${category.slug}` },
    openGraph: {
      title: category.name,
      description,
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<CategorySearchParams>;
}) {
  const { slug } = await params;
  const category = await findCategory(slug);
  if (!category) notFound();

  const query = await searchParams;
  const eventsPage = parsePositivePage(query.eventsPage);
  const placesPage = parsePositivePage(query.placesPage);
  const now = new Date();

  const showEvents = category.scope !== "PLACE";
  const showPlaces = category.scope !== "EVENT";

  const [events, places, actor] = await Promise.all([
    showEvents
      ? eventService.list({
          page: eventsPage,
          pageSize: PAGE_SIZE,
          category: slug,
          period: "all",
          sort: "newest",
        })
      : Promise.resolve({ data: [], total: 0 }),
    showPlaces
      ? placeService.list({
          page: placesPage,
          pageSize: PAGE_SIZE,
          category: slug,
          sort: "newest",
        })
      : Promise.resolve({ data: [], total: 0 }),
    currentActor(),
  ]);

  const favorites = actor ? await favoriteService.listIds(actor.id) : null;
  const total = events.total + places.total;
  const eventPages = Math.ceil(events.total / PAGE_SIZE);
  const placePages = Math.ceil(places.total / PAGE_SIZE);

  const pageHref = (updates: Partial<{ eventsPage: number; placesPage: number }>) => {
    const next = new URLSearchParams();
    const ep = updates.eventsPage ?? eventsPage;
    const pp = updates.placesPage ?? placesPage;
    if (ep > 1) next.set("eventsPage", String(ep));
    if (pp > 1) next.set("placesPage", String(pp));
    const qs = next.toString();
    return `/categorias/${category.slug}${qs ? "?" + qs : ""}`;
  };

  return (
    <PageContainer component="main" sx={{ overflowWrap: "anywhere" }}>
      <Box sx={{ mb: 3, color: "secondary.main", fontWeight: 700 }}>
        <Link href="/categorias">← Ver categorías</Link>
      </Box>

      <Box sx={{ mb: 4, maxWidth: 860 }}>
        <Chip
          label={scopeLabel[category.scope]}
          size="small"
          color="secondary"
          variant="outlined"
          sx={{ mb: 1.5 }}
        />
        <Typography
          component="h1"
          variant="h3"
          sx={{
            fontFamily: "Georgia, serif",
            fontSize: "clamp(2rem, 5vw, 3.4rem)",
            letterSpacing: "-.035em",
            fontWeight: 700,
            mb: 1,
          }}
        >
          {category.name}
        </Typography>
        {category.description && (
          <Typography
            component="p"
            color="text.secondary"
            sx={{ fontSize: "1.05rem", lineHeight: 1.6, mb: 1.5 }}
          >
            {category.description}
          </Typography>
        )}
        <Typography component="p" sx={{ fontVariantNumeric: "tabular-nums" }}>
          <strong>
            {total} {total === 1 ? "publicación" : "publicaciones"}
          </strong>
        </Typography>
      </Box>

      {showEvents && (
        <Box component="section" aria-labelledby="category-events" sx={{ mt: 4 }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 1.5,
              mb: 2,
            }}
          >
            <Typography
              component="h2"
              variant="h5"
              id="category-events"
              sx={{ fontWeight: 700, fontFamily: "Georgia, serif" }}
            >
              Eventos ({events.total})
            </Typography>
            {events.total > 0 && (
              <Link
                href={"/eventos?period=all&category=" + category.slug}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  color: "#205e4b",
                  fontWeight: 700,
                  fontSize: "0.94rem",
                }}
              >
                Filtrar en Eventos ({events.total}) <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}
          </Box>
          {events.data.length === 0 ? (
            <EmptyState>No hay eventos publicados en esta categoría.</EmptyState>
          ) : (
            <CatalogGrid>
              {events.data.map((event) => (
                <CatalogCard
                  key={event.id}
                  item={event}
                  from={now}
                  heading="h3"
                  showFavorite={Boolean(actor)}
                  favoriteSaved={favorites?.eventIds.has(event.id)}
                  query={new URLSearchParams({
                    category: category.slug,
                    period: "all",
                    session: event.sessionId,
                  }).toString()}
                />
              ))}
            </CatalogGrid>
          )}
          <PaginationNav
            page={eventsPage}
            pages={eventPages}
            label="Paginación de eventos en la categoría"
            href={(target) => pageHref({ eventsPage: target })}
          />
        </Box>
      )}

      {showPlaces && (
        <Box component="section" aria-labelledby="category-places" sx={{ mt: 5 }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 1.5,
              mb: 2,
            }}
          >
            <Typography
              component="h2"
              variant="h5"
              id="category-places"
              sx={{ fontWeight: 700, fontFamily: "Georgia, serif" }}
            >
              Lugares ({places.total})
            </Typography>
            {places.total > 0 && (
              <Link
                href={"/lugares?category=" + category.slug}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  color: "#205e4b",
                  fontWeight: 700,
                  fontSize: "0.94rem",
                }}
              >
                Filtrar en Lugares ({places.total}) <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}
          </Box>
          {places.data.length === 0 ? (
            <EmptyState>No hay lugares publicados en esta categoría.</EmptyState>
          ) : (
            <CatalogGrid>
              {places.data.map((place) => (
                <CatalogCard
                  key={place.id}
                  item={place}
                  heading="h3"
                  showFavorite={Boolean(actor)}
                  favoriteSaved={favorites?.placeIds.has(place.id)}
                  query={new URLSearchParams({ category: category.slug }).toString()}
                />
              ))}
            </CatalogGrid>
          )}
          <PaginationNav
            page={placesPage}
            pages={placePages}
            label="Paginación de lugares en la categoría"
            href={(target) => pageHref({ placesPage: target })}
          />
        </Box>
      )}
    </PageContainer>
  );
}
