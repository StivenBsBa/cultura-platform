import { requireContentManager } from "@/lib/auth/guards";

import { categoryService } from "@/lib/services/category.service";
import { ContentForm } from "@/components/admin/content-form";
import { Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";

export default async function NewManagedEventPage() {
  const actor = await requireContentManager();
  const categories = await categoryService.list("EVENT");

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
        Crear evento
      </Typography>
      <Typography component="p" color="text.secondary">
        Elige un lugar publicado y agrega las fechas de tu evento.
      </Typography>
      <ContentForm
        actorId={actor.id}
        kind="event"
        panelPath="/dashboard/gestion/eventos"
        categories={categories.map((category) => ({ id: category.id, name: category.name }))}
      />
    </PageContainer>
  );
}
