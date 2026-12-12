import { CatalogCard, CatalogGrid } from "@/components/public/catalog";
import Link from "next/link";
import { EventFilters } from "@/components/events/event-filters";
import { eventService } from "@/lib/services/event.service";
import { EmptyState } from "@/components/ui/empty-state";

import { Box, Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";

export const dynamic = "force-dynamic";

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const query = await searchParams;
  const from = new Date();
  const { data } = await eventService.list({
    page: 1,
    pageSize: 20,
    sort: "upcoming",
    search: query.search,
    category: query.category,
    period: query.period as "today" | "weekend" | "next_7_days" | undefined,
    free: query.free === "true",
  });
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
          Eventos culturales
        </Typography>
        <EventFilters
          category={query.category}
          search={query.search}
          period={query.period}
          free={query.free === "true"}
        />
        {(query.search || query.category || query.free === "true" || query.period) && (
          <Box sx={{ mb: 2 }}>
            <Link href="/eventos">
              <strong>Limpiar filtros</strong>
            </Link>
          </Box>
        )}
        <CatalogGrid>
          {data.map((item) => (
            <CatalogCard key={item.id} item={item} from={from} />
          ))}
        </CatalogGrid>
        {data.length === 0 && (
          <EmptyState>No hay eventos que coincidan con los filtros.</EmptyState>
        )}
      </PageContainer>
    </>
  );
}
