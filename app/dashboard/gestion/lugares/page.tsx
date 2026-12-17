import type { Metadata } from "next";
import { PlaceList, type PlaceParams } from "@/components/places/place-list";

export const metadata: Metadata = { title: "Gestión de lugares" };
import { requireContentManager } from "@/lib/auth/guards";
import { Role } from "@/generated/prisma/client";
import { Button } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { NextLinkAdapter } from "@/components/ui/next-link-adapter";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";

export default async function ManagedPlacesPage({
  searchParams,
}: {
  searchParams: Promise<PlaceParams>;
}) {
  const actor = await requireContentManager();
  return (
    <PageContainer component="main">
      <DashboardPageHeader
        title={actor.role === Role.ADMIN ? "Lugares" : "Mis lugares"}
        description={
          actor.role === Role.ADMIN
            ? "Gestiona ubicaciones, publicación y acciones administrativas."
            : "Gestiona tus borradores, publicaciones y archivos."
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
      <PlaceList input={await searchParams} actor={actor} />
    </PageContainer>
  );
}
