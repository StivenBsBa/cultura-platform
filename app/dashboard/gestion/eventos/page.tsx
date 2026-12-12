import { requireContentManager } from "@/lib/auth/guards";
import { eventRepository } from "@/lib/repositories/event.repository";
import { ContentTableActions } from "@/components/admin/content-table-actions";
import { EventCard } from "@/components/events/event-card";
import { Role } from "@/generated/prisma/client";
import { contentActionsFor } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Box } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { NextLinkAdapter } from "@/components/ui/next-link-adapter";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";

export default async function ManagedEventsPage() {
  const actor = await requireContentManager();
  const events = await eventRepository.findMany(
    actor.role === Role.ADMIN ? {} : { authorId: actor.id },
    0,
    50,
    { createdAt: "desc" },
  );

  return (
    <PageContainer component="main">
      <DashboardPageHeader
        title={actor.role === Role.ADMIN ? "Eventos" : "Mis eventos"}
        description={
          actor.role === Role.ADMIN
            ? "Gestiona fechas, publicación y acciones administrativas."
            : "Tus borradores y propuestas aparecen aquí."
        }
        action={
          <Button
            sx={{ minHeight: 44 }}
            component={NextLinkAdapter}
            href="/dashboard/gestion/eventos/nuevo"
          >
            Crear evento
          </Button>
        }
      />
      {events.length === 0 ? (
        <EmptyState>Todavía no hay eventos.</EmptyState>
      ) : (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              md: "repeat(2,minmax(0,1fr))",
              xl: "repeat(2,minmax(0,1fr))",
            },
            gap: 2,
          }}
        >
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              actions={
                <ContentTableActions
                  row={{ id: event.id, name: event.name, status: event.status }}
                  kind="events"
                  actions={contentActionsFor(
                    actor,
                    event.authorId,
                    event.author.role,
                    event.status,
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
