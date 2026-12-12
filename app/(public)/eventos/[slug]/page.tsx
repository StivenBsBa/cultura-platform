import { CatalogDetailHeader } from "@/components/public/catalog";
import Link from "next/link";
import { FavoriteButton } from "@/components/favorite-button";
import { currentActor } from "@/lib/auth/session";
import { favoriteService } from "@/lib/services/favorite.service";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eventService } from "@/lib/services/event.service";
import { RichTextRenderer } from "@/components/editor/rich-text-renderer";
import { Box, Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
const cleanJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const event = await eventService.findPublicBySlug((await params).slug);
  return event
    ? {
        title: event.name,
        description: (event.summary ?? "").slice(0, 160),
        alternates: { canonical: `/eventos/${event.slug}` },
        openGraph: {
          title: event.name,
          description: (event.summary ?? "").slice(0, 160),
        },
      }
    : {};
}
export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const event = await eventService.findPublicBySlug((await params).slug);
  if (!event) notFound();
  const now = new Date();
  const occurrence = event.occurrences.find((o) => o.endsAt >= now) ?? event.occurrences.at(-1);
  const formatDate = new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Bogota",
  });
  const formatPrice = new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  const price = Number(event.price);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.name,
    description: event.summary ?? "",
    startDate: occurrence?.startsAt.toISOString(),
    endDate: occurrence?.endsAt.toISOString(),
    location: { "@type": "Place", name: event.place.name, address: event.place.address },
  };
  const actor = await currentActor();
  const saved = actor ? await favoriteService.has(actor.id, "event", event.id) : false;
  return (
    <PageContainer component="main">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: cleanJson(jsonLd) }} />
      <Box sx={{ mb: 3, color: "secondary.main", fontWeight: 700 }}>
        <Link href="/eventos">← Ver eventos</Link>
      </Box>
      <CatalogDetailHeader item={event} city={event.place.city.name}>
        {occurrence && (
          <Typography component="p">
            <strong>{occurrence.endsAt < now ? "Última fecha" : "Fecha"}</strong>
            {" · "}
            <time dateTime={occurrence.startsAt.toISOString()}>
              {formatDate.format(occurrence.startsAt)}
            </time>
          </Typography>
        )}
        <Typography component="p">
          <strong>Lugar:</strong>{" "}
          <Link href={`/lugares/${event.place.slug}`} style={{ textDecoration: "underline" }}>
            {event.place.name}
          </Link>
        </Typography>
        <Typography component="p">
          <strong>Precio:</strong> {price === 0 ? "Entrada libre" : formatPrice.format(price)}
        </Typography>
        {event.capacity !== null && (
          <Typography component="p">
            <strong>Aforo:</strong> {event.capacity} personas
          </Typography>
        )}
        <FavoriteButton type="event" targetId={event.id} saved={saved} />
      </CatalogDetailHeader>
      <Box
        sx={{
          maxWidth: 840,
          overflowWrap: "anywhere",
          "& > p": { mb: 1.5 },
          "& > section": { mt: 3 },
        }}
      >
        <Typography component="p">{event.summary ?? ""}</Typography>
        <RichTextRenderer content={event.content as never} />
        {event.occurrences.length > 0 && (
          <Box component="section" aria-labelledby="event-schedule">
            <Typography component="h2" variant="h5" id="event-schedule">
              Fechas y horarios
            </Typography>
            <ul>
              {event.occurrences.map((session) => (
                <li key={session.id}>
                  <time dateTime={session.startsAt.toISOString()}>
                    {formatDate.format(session.startsAt)}
                  </time>{" "}
                  a{" "}
                  <time dateTime={session.endsAt.toISOString()}>
                    {formatDate.format(session.endsAt)}
                  </time>
                </li>
              ))}
            </ul>
          </Box>
        )}
      </Box>
    </PageContainer>
  );
}
