import { requireModerator } from "@/lib/auth/guards";
import { eventRepository } from "@/lib/repositories/event.repository";
import { placeRepository } from "@/lib/repositories/place.repository";
import { ModerationEventTable } from "@/components/admin/moderation-event-table";
import { PlaceCard } from "@/components/places/place-card";
import { ContentTableActions } from "@/components/admin/content-table-actions";
import { Role } from "@/generated/prisma/client";
import { contentActionsFor } from "@/lib/permissions";
import { EmptyState } from "@/components/ui/empty-state";
import { Box, Chip, Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";

export default async function ManagedModerationPage() {
  const actor = await requireModerator();
  const pending = {
    status: "PENDING_REVIEW" as const,
    ...(actor.role === Role.ADMIN ? {} : { author: { role: Role.CREATOR } }),
  };
  const [visibleEvents, visiblePlaces] = await Promise.all([
    eventRepository.findMany(pending, 0, 100, { createdAt: "desc" }),
    placeRepository.findMany(pending, 0, 100),
  ]);
  const eventRows = visibleEvents.map((event) => ({
    ...event,
    price: event.price.toString(),
    createdAt: event.createdAt.toISOString(),
    author: event.author,
    occurrences: event.occurrences.map((occurrence) => ({
      ...occurrence,
      startsAt: occurrence.startsAt.toISOString(),
      endsAt: occurrence.endsAt.toISOString(),
    })),
    actions: contentActionsFor(actor, event.authorId, event.author.role, event.status),
  }));

  return (
    <PageContainer component="main">
      <DashboardPageHeader
        title="Moderación"
        description="Revisa cada propuesta antes de aprobarla o rechazarla. Las aprobadas aparecerán en el catálogo."
      />
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2,minmax(0,1fr))" },
          gap: 1.5,
          mb: 3,
        }}
      >
        {[
          { label: "Eventos pendientes", value: visibleEvents.length },
          { label: "Lugares pendientes", value: visiblePlaces.length },
        ].map((item) => (
          <Box
            key={item.label}
            sx={{
              p: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              bgcolor: "background.paper",
              border: "1px solid #dde4df",
              borderRadius: 1.5,
            }}
          >
            <Typography component="span" sx={{ fontWeight: 800 }}>
              {item.label}
            </Typography>
            <Chip label={item.value} color="warning" variant="outlined" />
          </Box>
        ))}
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
        <Typography component="h2" variant="h5" sx={{ m: 0 }}>
          Eventos pendientes
        </Typography>
        <Chip label={visibleEvents.length} size="small" />
      </Box>
      <ModerationEventTable initial={eventRows} />
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 3, mb: 1.5 }}>
        <Typography component="h2" variant="h5" sx={{ m: 0 }}>
          Lugares pendientes
        </Typography>
        <Chip label={visiblePlaces.length} size="small" />
      </Box>
      {visiblePlaces.length === 0 ? (
        <EmptyState>No hay lugares pendientes.</EmptyState>
      ) : (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2,minmax(0,1fr))",
              lg: "repeat(3,minmax(300px,1fr))",
            },
            gap: 2,
          }}
        >
          {visiblePlaces.map((place) => (
            <PlaceCard
              key={place.id}
              place={place}
              actions={
                <ContentTableActions
                  row={{ id: place.id, name: place.name, status: place.status }}
                  kind="places"
                  actions={contentActionsFor(
                    actor,
                    place.authorId,
                    place.author.role,
                    place.status,
                  )}
                />
              }
            />
          ))}
        </Box>
      )}
    </PageContainer>
  );
}
