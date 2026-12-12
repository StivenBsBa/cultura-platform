import { requireContentManager } from "@/lib/auth/guards";
import { placeRepository } from "@/lib/repositories/place.repository";
import { ContentTableActions } from "@/components/admin/content-table-actions";
import { PlaceCard } from "@/components/places/place-card";
import { Role } from "@/generated/prisma/client";
import { contentActionsFor } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Box } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
import { NextLinkAdapter } from "@/components/ui/next-link-adapter";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";

export default async function ManagedPlacesPage() {
  const actor = await requireContentManager();
  const places = await placeRepository.findMany(
    actor.role === Role.ADMIN ? {} : { authorId: actor.id },
    0,
    50,
  );

  return (
    <PageContainer component="main">
      <DashboardPageHeader
        title={actor.role === Role.ADMIN ? "Lugares" : "Mis lugares"}
        description={
          actor.role === Role.ADMIN
            ? "Gestiona ubicaciones, publicación y acciones administrativas."
            : "Tus borradores y propuestas aparecen aquí."
        }
        action={
          <Button
            sx={{ minHeight: 44 }}
            component={NextLinkAdapter}
            href="/dashboard/gestion/lugares/nuevo"
          >
            Crear lugar
          </Button>
        }
      />
      {places.length === 0 ? (
        <EmptyState>Todavía no hay lugares.</EmptyState>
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
          {places.map((place) => (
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
