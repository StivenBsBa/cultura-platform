<<<<<<< HEAD
import { CatalogCard, CatalogGrid } from "@/components/public/catalog";
import Link from "next/link";
import { EventFilters } from "@/components/events/event-filters";
=======
import { EventCard } from "@/components/events/event-card";
import { ContentFilters } from "@/components/ui/content-filters";
>>>>>>> origin/master
import { eventService } from "@/lib/services/event.service";
import { categoryService } from "@/lib/services/category.service";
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
<<<<<<< HEAD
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
=======
  const selectedDate = query.date;
  const startsFrom = selectedDate ? new Date(`${selectedDate}T00:00:00`) : undefined;
  const startsTo = selectedDate ? new Date(`${selectedDate}T23:59:59.999`) : undefined;
  const [categories, { data }] = await Promise.all([
    categoryService.list("EVENT"),
    eventService.list({
      page: 1,
      pageSize: 20,
      sort: "upcoming",
      search: query.search,
      category: query.category,
      startsFrom,
      startsTo,
      period: query.period as "today" | "weekend" | "next_7_days" | undefined,
      free: query.free === "true",
    }),
  ]);
  return (
    <>
      <PageContainer component="main">
        <Typography component="h1" variant="h3" sx={{ mb: 2 }}>
          Eventos culturales
        </Typography>
        <ContentFilters
          search={query.search}
          period={query.period}
          category={query.category}
          categories={categories}
          free={query.free === "true"}
          includeFree
          includeDate
          date={query.date}
          includePeriod
          periodOptions={[
            { value: "today", label: "Hoy" },
            { value: "weekend", label: "Fin de semana" },
            { value: "next_7_days", label: "7 días" },
          ]}
          searchPlaceholder="Buscar eventos"
        />
        <Box
>>>>>>> origin/master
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
