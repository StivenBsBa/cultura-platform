import { cache } from "react";
import { placeParams, type PlaceParams } from "@/components/places/place-list";
import { placeRepository } from "@/lib/repositories/place.repository";
import { PlaceDetailView } from "@/components/public/place-detail-view";
import Link from "next/link";
import { FavoriteButton } from "@/components/favorite-button";
import { currentActor } from "@/lib/auth/session";
import { favoriteService } from "@/lib/services/favorite.service";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { placeService } from "@/lib/services/place.service";
import { normalizePlaceSocialLinks } from "@/lib/content/place-attributes";
import { Box } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";

const findPlace = cache(placeService.findPublicBySlug);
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
  const place = await findPlace((await params).slug);
  return place
    ? {
        title: place.name,
        description: (place.summary ?? "").slice(0, 160),
        alternates: { canonical: `/lugares/${place.slug}` },
        openGraph: {
          title: place.name,
          description: (place.summary ?? "").slice(0, 160),
          ...(place.coverMedia?.url ? { images: [{ url: place.coverMedia.url }] } : {}),
        },
      }
    : {};
}

export default async function PlacePage({
  params,
  searchParams,
}: {
  searchParams: Promise<PlaceParams>;
  params: Promise<{ slug: string }>;
}) {
  const place = await findPlace((await params).slug);
  if (!place) notFound();
  const now = new Date();
  const search = new URLSearchParams(placeParams(await searchParams)).toString();
  const [point, events, actor] = await Promise.all([
    placeRepository.coordinates(place.id),
    placeRepository.relatedEvents(place.id),
    currentActor(),
  ]);
  const saved = actor ? await favoriteService.has(actor.id, "place", place.id) : false;

  const siteBase = (process.env.AUTH_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const absoluteImage = place.coverMedia?.url
    ? place.coverMedia.url.startsWith("http")
      ? place.coverMedia.url
      : `${siteBase}${place.coverMedia.url}`
    : undefined;
  const socialUrls = Object.values(normalizePlaceSocialLinks(place.socialLinks) ?? {});
  const sameAs = [place.website, ...socialUrls].filter((url): url is string => Boolean(url));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TouristAttraction",
    url: `${siteBase}/lugares/${place.slug}`,
    geo: point ? { "@type": "GeoCoordinates", ...point } : undefined,
    name: place.name,
    description: place.summary ?? "",
    ...(absoluteImage ? { image: absoluteImage } : {}),
    ...(place.phone ? { telephone: place.phone } : {}),
    ...(place.email ? { email: place.email } : {}),
    ...(sameAs.length === 1 ? { sameAs: sameAs[0] } : sameAs.length > 1 ? { sameAs } : {}),
    ...(place.openingHours ? { openingHours: place.openingHours } : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: place.address,
      addressLocality: place.city.name,
      addressRegion: place.city.region.name,
      addressCountry: place.city.region.country.code,
    },
  };

  return (
    <PageContainer component="main">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: cleanJson(jsonLd) }} />
      <Box sx={{ mb: 3, color: "secondary.main", fontWeight: 700 }}>
        <Link href={"/lugares" + (search ? "?" + search : "")}>← Ver lugares</Link>
      </Box>
      <PlaceDetailView
        place={{
          ...place,
          cityLabel: place.city.name + ", " + place.city.region.country.name,
        }}
        point={point}
        events={events}
        now={now}
        favoriteAction={<FavoriteButton type="place" targetId={place.id} saved={saved} />}
      />
    </PageContainer>
  );
}
