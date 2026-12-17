import { cache } from "react";
import { placeRepository } from "@/lib/repositories/place.repository";
import { eventParams, type EventParams } from "@/components/events/event-list";
import { EventDetailView } from "@/components/public/event-detail-view";
import Link from "next/link";
import { FavoriteButton } from "@/components/favorite-button";
import { currentActor } from "@/lib/auth/session";
import { favoriteService } from "@/lib/services/favorite.service";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eventService } from "@/lib/services/event.service";
import { Box } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";

const findEvent = cache(eventService.findPublicBySlug);
const cleanJson = (value: unknown) =>
  JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const event = await findEvent((await params).slug);
  return event
    ? {
        title: event.name,
        description: (event.summary ?? "").slice(0, 160),
        alternates: { canonical: `/eventos/${event.slug}` },
        openGraph: {
          title: event.name,
          description: (event.summary ?? "").slice(0, 160),
          ...(event.coverMedia?.url ? { images: [{ url: event.coverMedia.url }] } : {}),
        },
      }
    : {};
}

export default async function EventPage({
  params,
  searchParams,
}: {
  searchParams: Promise<EventParams>;
  params: Promise<{ slug: string }>;
}) {
  const event = await findEvent((await params).slug);
  if (!event) notFound();
  const now = new Date();
  const query = await searchParams;
  const search = new URLSearchParams(eventParams(query)).toString();
  const [point, actor] = await Promise.all([
    event.place ? placeRepository.coordinates(event.place.id) : Promise.resolve(undefined),
    currentActor(),
  ]);
  const saved = actor ? await favoriteService.has(actor.id, "event", event.id) : false;

  const occurrence =
    event.occurrences.find((o) => o.id === query.session) ??
    event.occurrences.find((o) => o.endsAt > now) ??
    event.occurrences.at(-1);
  const siteBase = (process.env.AUTH_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const absoluteImage = event.coverMedia?.url
    ? event.coverMedia.url.startsWith("http")
      ? event.coverMedia.url
      : `${siteBase}${event.coverMedia.url}`
    : undefined;
  const priceValue = Number(event.price);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.name,
    url: `${siteBase}/eventos/${event.slug}`,
    description: event.summary ?? "",
    eventAttendanceMode:
      event.modality === "VIRTUAL"
        ? "https://schema.org/OnlineEventAttendanceMode"
        : event.modality === "HYBRID"
          ? "https://schema.org/MixedEventAttendanceMode"
          : "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    isAccessibleForFree: priceValue === 0,
    ...(absoluteImage ? { image: absoluteImage } : {}),
    startDate: occurrence?.startsAt.toISOString(),
    endDate: occurrence?.endsAt.toISOString(),
    offers: {
      "@type": "Offer",
      price: priceValue,
      priceCurrency: "COP",
      url: `${siteBase}/eventos/${event.slug}`,
    },
    location: event.place
      ? {
          "@type": "Place",
          name: event.place.name,
          address: {
            "@type": "PostalAddress",
            streetAddress: event.place.address,
            addressLocality: event.place.city.name,
          },
        }
      : undefined,
  };

  return (
    <PageContainer component="main">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: cleanJson(jsonLd) }} />
      <Box sx={{ mb: 3, color: "secondary.main", fontWeight: 700 }}>
        <Link href={"/eventos" + (search ? "?" + search : "")}>← Ver eventos</Link>
      </Box>
      <EventDetailView
        event={event}
        point={point}
        selectedSessionId={typeof query.session === "string" ? query.session : undefined}
        now={now}
        favoriteAction={<FavoriteButton type="event" targetId={event.id} saved={saved} />}
      />
    </PageContainer>
  );
}
