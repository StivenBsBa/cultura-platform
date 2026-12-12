import { locationRepository } from "@/lib/repositories/location.repository";
import { requireContentManager } from "@/lib/auth/guards";
import { categoryService } from "@/lib/services/category.service";
import { ContentForm } from "@/components/admin/content-form";
import { Role } from "@/generated/prisma/client";
import { Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";

export default async function NewManagedPlacePage() {
  const actor = await requireContentManager();
  const [categories, cities] = await Promise.all([
    categoryService.list("PLACE"),
    locationRepository.cityOptions(),
  ]);

  return (
    <PageContainer component="main" sx={{ maxWidth: 860 }}>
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
        Crear lugar
      </Typography>
      <Typography component="p" color="text.secondary">
        Elige la ciudad y confirma en el mapa dónde está el lugar.
      </Typography>
      <ContentForm
        actorId={actor.id}
        kind="place"
        cities={cities.map((city) => ({ id: city.id, name: city.name + ", " + city.region.name }))}
        panelPath="/dashboard/gestion/lugares"
        canPublishDirect={actor.role === Role.ADMIN}
        canDraft={actor.role !== Role.MODERATOR}
        categories={categories.map((category) => ({ id: category.id, name: category.name }))}
      />
    </PageContainer>
  );
}
