import { eventParams, type EventParams } from "@/components/events/event-list";
import { redirect } from "next/navigation";
import { requireContentManager } from "@/lib/auth/guards";
import { canManageContent } from "@/lib/permissions";
import { eventService } from "@/lib/services/event.service";

import { categoryService } from "@/lib/services/category.service";
import { ContentForm } from "@/components/admin/content-form";
import { Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";

export default async function EditEventPage({
  params,
  searchParams,
}: {
  searchParams: Promise<EventParams>;
  params: Promise<{ id: string }>;
}) {
  const actor = await requireContentManager();
  const { id } = await params;
  const event = await eventService.findById(id);
  if (!event || !canManageContent(actor, event.authorId)) redirect("/dashboard");

  const categories = await categoryService.list("EVENT");
  const search = new URLSearchParams(eventParams(await searchParams, true)).toString();
  const content =
    event.content && typeof event.content === "object" && !Array.isArray(event.content)
      ? (event.content as object)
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
        Editar evento
      </Typography>
      <ContentForm
        actorId={actor.id}
        withdrawn={event.withdrawnByAdmin && actor.role !== "ADMIN"}
        foreign={actor.id !== event.authorId}
        version={event.updatedAt.toISOString()}
        kind="event"
        panelPath={"/dashboard/gestion/eventos" + (search ? "?" + search : "")}
        categories={categories.map((category) => ({ id: category.id, name: category.name }))}
        initial={{
          id: event.id,
          name: event.name,
          slug: event.slug,
          summary: event.summary,
          content,
          coverMediaId: event.coverMediaId,
          coverUrl: event.coverMedia?.url,
          categoryIds: event.categories.map(({ categoryId }) => categoryId),
          status: event.status,
          price: event.price.toString(),
          capacity: event.capacity,
          modality: event.modality,
          registrationUrl: event.registrationUrl,
          virtualUrl: event.virtualUrl,
          virtualUrlPrivate: event.virtualUrlPrivate,
          audience: event.audience,
          placeId: event.placeId ?? undefined,
          occurrences: event.occurrences.map((occurrence) => ({
            id: occurrence.id,
            startsAt: occurrence.startsAt.toISOString(),
            endsAt: occurrence.endsAt.toISOString(),
            timezone: occurrence.timezone,
            isRescheduled: occurrence.isRescheduled,
            rescheduleNote: occurrence.rescheduleNote,
          })),
        }}
      />
    </PageContainer>
  );
}
