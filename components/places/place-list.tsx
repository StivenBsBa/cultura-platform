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
import { placeQuerySchema } from "@/lib/validations/place.schema";
import { locationRepository } from "@/lib/repositories/location.repository";
import { placeService } from "@/lib/services/place.service";
import { categoryService } from "@/lib/services/category.service";
import { favoriteService } from "@/lib/services/favorite.service";
import { PlaceFilters } from "./place-filters";
import { PlaceCard } from "./place-card";

export type PlaceParams = Record<string, string | string[] | undefined>;
export function placeParams(input: PlaceParams, managed = false) {
  const params: Record<string, string> = {};
  for (const key of [
    "search",
    "category",
    "city",
    "cityId",
    "accessibility",
    "services",
    "lat",
    "lng",
    "radius",
    "sort",
    "page",
    ...(managed ? ["status"] : []),
  ]) {
    const value = input[key];
    if (typeof value === "string" && value.trim()) params[key] = value.trim();
  }
  return params;
}
export async function PlaceList({ input, actor }: { input: PlaceParams; actor?: Actor }) {
  const path = actor ? "/dashboard/gestion/lugares" : "/lugares";
  const params = placeParams(input, !!actor);
  const { status, ...filters } = params;
  const parsed = placeQuerySchema.safeParse({
    ...filters,
    sort: filters.sort ?? (filters.radius ? "distance" : "newest"),
    pageSize: 12,
  });
  const [categories, cities] = await Promise.all([
    categoryService.list("PLACE"),
    locationRepository.publishedPlaceCities(),
  ]);
  if (
    !parsed.success ||
    (status && !Object.values(ContentStatus).includes(status as ContentStatus)) ||
    (filters.category && !categories.some((c) => c.slug === filters.category))
  ) {
    return (
      <EmptyState>
        Filtros inválidos.{" "}
        <Button component={NextLinkAdapter} href={path}>
          Limpiar filtros
        </Button>
      </EmptyState>
    );
  }
  const query = parsed.data;
  const [{ data, total }, publicActor] = await Promise.all([
    actor
      ? placeService.managed(actor, query, status as ContentStatus | undefined)
      : placeService.list(query),
    actor ? Promise.resolve(null) : currentActor(),
  ]);
  const favorites = publicActor ? await favoriteService.listIds(publicActor.id) : null;
  const pages = Math.ceil(total / query.pageSize);
  const search = new URLSearchParams(params).toString();
  const href = (page: number) =>
    path + "?" + new URLSearchParams({ ...params, page: String(page) });
  return (
    <>
      <PlaceFilters
        path={path}
        params={params}
        cities={cities.map((c) => ({ id: c.id, name: c.name + ", " + c.region.name }))}
        categories={categories.map(({ slug, name }) => ({ slug, name }))}
        managed={!!actor}
      />
      <Typography role="status" sx={{ mb: 2, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
        {total} {total === 1 ? "lugar" : "lugares"}
        {query.radius ? " · Radio de " + query.radius / 1000 + " km" : ""}
      </Typography>
      {!data.length ? (
        <EmptyState>
          {query.page > 1
            ? "No hay lugares en esta página."
            : "No hay lugares que coincidan con la búsqueda."}
        </EmptyState>
      ) : actor ? (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(min(100%, 290px),1fr))",
            gap: 2,
          }}
        >
          {data.map((place) => (
            <PlaceCard
              heading="h2"
              key={place.id}
              place={place}
              actions={
                <ContentTableActions
                  row={{
                    version: place.updatedAt.toISOString(),
                    withdrawn: place.withdrawnByAdmin,
                    id: place.id,
                    name: place.name,
                    status: place.status,
                  }}
                  kind="places"
                  editQuery={search}
                  actions={contentActionsFor(actor, place)}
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
              query={search}
              showFavorite={Boolean(publicActor)}
              favoriteSaved={favorites?.placeIds.has(item.id)}
            />
          ))}
        </CatalogGrid>
      )}
      <PaginationNav page={query.page} pages={pages} label="Paginación de lugares" href={href} />
    </>
  );
}
