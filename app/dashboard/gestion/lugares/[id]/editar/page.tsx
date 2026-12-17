import { locationRepository } from "@/lib/repositories/location.repository";
import { placeParams, type PlaceParams } from "@/components/places/place-list";
import { placeRepository } from "@/lib/repositories/place.repository";
import { redirect } from "next/navigation";
import { requireContentManager } from "@/lib/auth/guards";
import { canManageContent } from "@/lib/permissions";
import { placeService } from "@/lib/services/place.service";
import { categoryService } from "@/lib/services/category.service";
import { ContentForm } from "@/components/admin/content-form";
import { Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";

export default async function EditPlacePage({
  params,
  searchParams,
}: {
  searchParams: Promise<PlaceParams>;
  params: Promise<{ id: string }>;
}) {
  const actor = await requireContentManager();
  const { id } = await params;
  const place = await placeService.findById(id);
  if (!place || !canManageContent(actor, place.authorId)) redirect("/dashboard");

  const search = new URLSearchParams(placeParams(await searchParams, true)).toString();
  const [categories, cities, point] = await Promise.all([
    categoryService.list("PLACE"),
    locationRepository.cityOptions(),
    placeRepository.coordinates(id),
  ]);
  const content =
    place.content && typeof place.content === "object" && !Array.isArray(place.content)
      ? (place.content as object)
      : null;

  return (
    <PageContainer component="main" sx={{ maxWidth: 1160 }}>
      <Typography
        component="h1"
        variant="h3"
        sx={{
          fontFamily: "Georgia,serif",
          fontWeight: 700,
          fontSize: "clamp(2rem,4vw,3rem)",
          mb: 1,
        }}
      >
        Editar lugar
      </Typography>
      <Typography component="p" color="text.secondary">
        Revisa la dirección y ajusta el marcador si cambió la ubicación.
      </Typography>
      <ContentForm
        actorId={actor.id}
        withdrawn={place.withdrawnByAdmin && actor.role !== "ADMIN"}
        foreign={actor.id !== place.authorId}
        version={place.updatedAt.toISOString()}
        kind="place"
        cities={cities.map((city) => ({ id: city.id, name: city.name + ", " + city.region.name }))}
        panelPath={"/dashboard/gestion/lugares" + (search ? "?" + search : "")}
        categories={categories.map((category) => ({ id: category.id, name: category.name }))}
        initial={{
          ...point,
          id: place.id,
          name: place.name,
          slug: place.slug,
          summary: place.summary,
          content,
          coverMediaId: place.coverMediaId,
          coverUrl: place.coverMedia?.url,
          categoryIds: place.categories.map(({ categoryId }) => categoryId),
          status: place.status,
          address: place.address,
          openingHours: place.openingHours,
          phone: place.phone,
          email: place.email,
          website: place.website,
          schedule: place.schedule,
          socialLinks: place.socialLinks,
          accessibility: place.accessibility,
          services: place.services,
          gallery: place.gallery.map(({ media }) => ({
            id: media.id,
            url: media.url,
            alt: media.alt,
          })),
          cityId: place.cityId,
        }}
      />
    </PageContainer>
  );
}
