<<<<<<< HEAD
import { CatalogCard, CatalogGrid } from "@/components/public/catalog";
import Link from "next/link";
=======
import { PlaceCard } from "@/components/places/place-card";
import { ContentFilters } from "@/components/ui/content-filters";
>>>>>>> origin/master
import { placeService } from "@/lib/services/place.service";
import { categoryService } from "@/lib/services/category.service";
import { EmptyState } from "@/components/ui/empty-state";
import { Box } from "@mui/material";
import { Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";

export default async function PlacesPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    cityId?: string;
    category?: string;
    lat?: string;
    lng?: string;
    radius?: string;
  }>;
}) {
  const query = await searchParams;
  const radius = Number(query.radius);
  const lat = Number(query.lat);
  const lng = Number(query.lng);
  const nearby =
    Number.isFinite(lat) && Number.isFinite(lng) && [5000, 10000, 25000, 50000].includes(radius);
  const [categories, { data }] = await Promise.all([
    categoryService.list("PLACE"),
    nearby
      ? { data: await placeService.nearbyDetails(lat, lng, radius) }
      : placeService.list({
        page: 1,
        pageSize: 20,
        sort: "newest",
        search: query.search,
        category: query.category,
        cityId: query.cityId,
      }),
  ]);
  return (
    <>
      <PageContainer component="main">
        <Typography
          component="h1"
          variant="h3"
          sx={{
            mb: 3,
            fontWeight: 700,
            fontFamily: "Georgia,serif",
            fontSize: "clamp(2rem,5vw,3.4rem)",
            letterSpacing: "-.035em",
          }}
        >
          Lugares para descubrir
        </Typography>
<<<<<<< HEAD
        <Box
          component="form"
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "minmax(0,1fr) auto" },
            alignItems: "center",
            gap: 1,
            mb: 4,
          }}
        >
          {query.cityId && <input type="hidden" name="cityId" value={query.cityId} />}
          <SearchInput
            name="search"
            defaultValue={query.search}
            placeholder="Busca un lugar"
            aria-label="Buscar lugares"
          />
          <Button type="submit" sx={{ minHeight: 44 }}>
            Buscar
          </Button>
        </Box>
        {(query.search || query.cityId || nearby) && (
          <Box sx={{ mb: 2 }}>
            <Link href="/lugares">
              <strong>Limpiar filtros</strong>
            </Link>
          </Box>
        )}
        <CatalogGrid>
          {data.map((item) => (
            <CatalogCard key={item.id} item={item} />
=======
        <ContentFilters
          search={query.search}
          category={query.category}
          categories={categories}
          lat={query.lat}
          lng={query.lng}
          radius={query.radius}
          searchPlaceholder="Busca un lugar"
        />
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: 2,
          }}
        >
          {data.map((place) => (
            <PlaceCard key={place.id} place={place} />
>>>>>>> origin/master
          ))}
        </CatalogGrid>
        {data.length === 0 && (
          <EmptyState>No hay lugares que coincidan con la búsqueda.</EmptyState>
        )}
      </PageContainer>
    </>
  );
}
