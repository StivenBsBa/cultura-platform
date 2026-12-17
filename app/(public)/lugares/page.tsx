import type { Metadata } from "next";
import { PlaceList, type PlaceParams } from "@/components/places/place-list";
import { CatalogPageHeader } from "@/components/public/catalog-page-header";
import { PageContainer } from "@/components/ui/page-container";

export const metadata: Metadata = {
  title: "Lugares culturales",
  description:
    "Explora museos, bibliotecas, teatros, parques, centros culturales y espacios patrimoniales por ciudad, categoría o cercanía.",
  alternates: { canonical: "/lugares" },
  openGraph: {
    title: "Lugares culturales",
    description:
      "Explora museos, bibliotecas, teatros, parques, centros culturales y espacios patrimoniales por ciudad, categoría o cercanía.",
  },
};

export default async function PlacesPage({ searchParams }: { searchParams: Promise<PlaceParams> }) {
  return (
    <PageContainer component="main">
      <CatalogPageHeader
        title="Lugares para descubrir"
        description="Encuentra museos, parques, bibliotecas y espacios culturales por ciudad, temática o radio geográfico."
      />
      <PlaceList input={await searchParams} />
    </PageContainer>
  );
}
