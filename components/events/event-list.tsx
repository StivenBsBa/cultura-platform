import { Box, Typography } from "@mui/material";
import { Button } from "@/components/ui/button";
import { NextLinkAdapter } from "@/components/ui/next-link-adapter";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationNav } from "@/components/ui/pagination-nav";
import { CatalogCard, CatalogGrid } from "@/components/public/catalog";
import { ContentTableActions } from "@/components/admin/content-table-actions";
import { ContentStatus } from "@/generated/prisma/client";
import { currentActor } from "@/lib/auth/session";
import { type Actor, contentActionsFor } from "@/lib/permissions";
import { eventQuerySchema } from "@/lib/validations/event.schema";
import { locationRepository } from "@/lib/repositories/location.repository";
import { eventService } from "@/lib/services/event.service";
import { categoryService } from "@/lib/services/category.service";
import { favoriteService } from "@/lib/services/favorite.service";
import { EventFilters } from "./event-filters";
import { EventCard } from "./event-card";

export type EventParams = Record<string, string | string[] | undefined>;
export function eventParams(input: EventParams, managed = false) {
  const params: Record<string, string> = {};
  for (const key of [
    "search",
    "category",
    "city",
    "cityId",
    "startsFrom",
    "startsTo",
    "date",
    "period",
    "modality",
    "free",
    "minPrice",
    "maxPrice",
    "sort",
    "page",
    ...(managed ? ["status"] : []),
  ]) {
    const value = input[key];
    if (typeof value === "string" && value.trim()) params[key] = value.trim();
  }
  return params;
}
export async function EventList({ input, actor }: { input: EventParams; actor?: Actor }) {
  const path = actor ? "/dashboard/gestion/eventos" : "/eventos";
  const params = eventParams(input, !!actor);
  const { status, ...filters } = params;
  const parsed = eventQuerySchema.safeParse({
    ...filters,
    period: filters.period ?? (actor ? "all" : "upcoming"),
    sort: filters.sort ?? (actor ? "newest" : "upcoming"),
    pageSize: 12,
  });
  const [categories, cities] = await Promise.all([
    categoryService.list("EVENT"),
    locationRepository.publishedPlaceCities(),
  ]);
  if (
    !parsed.success ||
    (status && !Object.values(ContentStatus).includes(status as ContentStatus)) ||
    (params.category && !categories.some((c) => c.slug === params.category))
  )
    return (
      <EmptyState>
        Revisa las fechas y filtros.{" "}
        <Button component={NextLinkAdapter} href={path}>
          Limpiar filtros
        </Button>
      </EmptyState>
    );
  const query = parsed.data;
  const now = new Date();
  const [{ data, total }, publicActor] = await Promise.all([
    actor
      ? eventService.managed(actor, query, status as ContentStatus | undefined)
      : eventService.list(query),
    actor ? Promise.resolve(null) : currentActor(),
  ]);
  const favorites = publicActor ? await favoriteService.listIds(publicActor.id) : null;
  const pages = Math.ceil(total / query.pageSize);
  const search = new URLSearchParams(params).toString();
  const href = (page: number) =>
    path + "?" + new URLSearchParams({ ...params, page: String(page) });
  return (
    <>
      <EventFilters
        path={path}
        params={params}
        cities={cities.map((c) => ({ id: c.id, name: c.name + ", " + c.region.name }))}
        categories={categories.map(({ slug, name }) => ({ slug, name }))}
        managed={!!actor}
      />
      <Typography role="status" sx={{ mb: 2, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
        {total} {total === 1 ? "evento" : "eventos"}
      </Typography>
      {!data.length ? (
        <EmptyState>No hay eventos que coincidan con los filtros.</EmptyState>
      ) : actor ? (
        <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 2 }}>
          {data.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              actions={
                <ContentTableActions
                  row={{
                    version: event.updatedAt.toISOString(),
                    withdrawn: event.withdrawnByAdmin,
                    id: event.id,
                    name: event.name,
                    status: event.status,
                  }}
                  kind="events"
                  editQuery={search}
                  actions={contentActionsFor(actor, event)}
                />
              }
            />
          ))}
        </Box>
      ) : (
        <CatalogGrid>
          {data.map((item) => (
            <CatalogCard
              key={item.id}
              item={item}
              from={now}
              showFavorite={Boolean(publicActor)}
              favoriteSaved={favorites?.eventIds.has(item.id)}
              query={new URLSearchParams({ ...params, session: item.sessionId }).toString()}
            />
          ))}
        </CatalogGrid>
      )}
      <PaginationNav page={query.page} pages={pages} label="Paginación de eventos" href={href} />
    </>
  );
}
