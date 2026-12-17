import type { Metadata } from "next";
import { EventList, type EventParams } from "@/components/events/event-list";
import { CatalogPageHeader } from "@/components/public/catalog-page-header";
import { PageContainer } from "@/components/ui/page-container";

export const metadata: Metadata = {
  title: "Eventos culturales",
  description:
    "Consulta la agenda cultural con eventos próximos, en curso y finalizados por categoría, fecha, ciudad y entrada libre.",
  alternates: { canonical: "/eventos" },
  openGraph: {
    title: "Eventos culturales",
    description:
      "Consulta la agenda cultural con eventos próximos, en curso y finalizados por categoría, fecha, ciudad y entrada libre.",
  },
};

export default async function EventsPage({ searchParams }: { searchParams: Promise<EventParams> }) {
  return (
    <PageContainer component="main">
      <CatalogPageHeader
        title="Eventos culturales"
        description="Filtra la agenda por fecha, categoría, ciudad o entrada libre en horario de Colombia."
      />
      <EventList input={await searchParams} />
    </PageContainer>
  );
}
