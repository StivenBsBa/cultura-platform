import { categoryService } from "@/lib/services/category.service";
import { eventService } from "@/lib/services/event.service";
import { placeService } from "@/lib/services/place.service";
import { Box, Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { EventCard } from "@/components/events/event-card";
import { PlaceCard } from "@/components/places/place-card";
export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = await categoryService.findBySlug(slug);
  if (!category)
    return (
      <PageContainer component="main">
        <Typography component="h1" variant="h3">
          Categoría no encontrada
        </Typography>
      </PageContainer>
    );
  const [events, places] = await Promise.all([
    category.scope === "PLACE"
      ? Promise.resolve({ data: [], total: 0 })
      : eventService.list({
          page: 1,
          pageSize: 50,
          category: slug,
          sort: "newest",
        }),
    category.scope === "EVENT"
      ? Promise.resolve({ data: [], total: 0 })
      : placeService.list({
          page: 1,
          pageSize: 50,
          category: slug,
          sort: "newest",
        }),
  ]);
  return (
    <PageContainer component="main">
      <Typography component="h1" variant="h3">
        {category.name}
      </Typography>
      <Typography component="p" color="text.secondary">
        {category.description}
      </Typography>
      <Typography component="p">
        <strong>{category._count.events + category._count.places} relacionados</strong>
      </Typography>
      <Box component="section" sx={{ mt: 3 }}>
        <Typography component="h2" variant="h5" sx={{ mb: 1.5 }}>
          Eventos ({events.total})
        </Typography>
        {events.data.length === 0 ? (
          <Typography component="p" color="text.secondary">
            No hay eventos publicados.
          </Typography>
        ) : (
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr", gap: 2 }}>
            {events.data.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </Box>
        )}
      </Box>
      <Box component="section" sx={{ mt: 4 }}>
        <Typography component="h2" variant="h5" sx={{ mb: 1.5 }}>
          Lugares ({places.total})
        </Typography>
        {places.data.length === 0 ? (
          <Typography component="p" color="text.secondary">
            No hay lugares publicados.
          </Typography>
        ) : (
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2,minmax(0,1fr))",
                lg: "repeat(3,minmax(0,1fr))",
              },
              gap: 2,
            }}
          >
            {places.data.map((place) => (
              <PlaceCard key={place.id} place={place} />
            ))}
          </Box>
        )}
      </Box>
    </PageContainer>
  );
}
