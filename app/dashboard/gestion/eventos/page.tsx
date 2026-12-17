import type { Metadata } from "next";
import { EventList, type EventParams } from "@/components/events/event-list";

export const metadata: Metadata = { title: "Gestión de eventos" };
import { requireContentManager } from "@/lib/auth/guards";
import { Role } from "@/generated/prisma/client";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { NextLinkAdapter } from "@/components/ui/next-link-adapter";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";

export default async function ManagedEventsPage({
  searchParams,
}: {
  searchParams: Promise<EventParams>;
}) {
  const actor = await requireContentManager();
  return (
    <PageContainer component="main">
      <DashboardPageHeader
        title={actor.role === Role.ADMIN ? "Eventos" : "Mis eventos"}
        description={
          actor.role === Role.ADMIN
            ? "Gestiona fechas, publicación y acciones administrativas."
            : "Gestiona tus borradores, publicaciones y archivos."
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
      <EventList input={await searchParams} actor={actor} />
    </PageContainer>
  );
}
