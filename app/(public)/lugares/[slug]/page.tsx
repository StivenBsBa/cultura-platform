import { CatalogDetailHeader } from "@/components/public/catalog";
import Link from "next/link";
import { FavoriteButton } from "@/components/favorite-button";
import { currentActor } from "@/lib/auth/session";
import { favoriteService } from "@/lib/services/favorite.service";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { placeService } from "@/lib/services/place.service";
import { RichTextRenderer } from "@/components/editor/rich-text-renderer";
import { Box, Typography } from "@mui/material";
import { PageContainer } from "@/components/ui/page-container";
const cleanJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const place = await placeService.findPublicBySlug((await params).slug);
  return place
    ? {
        title: place.name,
        description: (place.summary ?? "").slice(0, 160),
        alternates: { canonical: `/lugares/${place.slug}` },
        openGraph: {
          title: place.name,
          description: (place.summary ?? "").slice(0, 160),
        },
      }
    : {};
}
export default async function PlacePage({ params }: { params: Promise<{ slug: string }> }) {
  const place = await placeService.findPublicBySlug((await params).slug);
  if (!place) notFound();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TouristAttraction",
    name: place.name,
    description: place.summary ?? "",
    address: {
      "@type": "PostalAddress",
      streetAddress: place.address,
      addressLocality: place.city.name,
    },
  };
  const actor = await currentActor();
  const saved = actor ? await favoriteService.has(actor.id, "place", place.id) : false;
  return (
    <PageContainer component="main">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: cleanJson(jsonLd) }} />
      <Box sx={{ mb: 3, color: "secondary.main", fontWeight: 700 }}>
        <Link href="/lugares">← Ver lugares</Link>
      </Box>
      <CatalogDetailHeader
        item={place}
        city={place.city.name + ", " + place.city.region.country.name}
      >
        <Typography component="p">{place.address}</Typography>
        <FavoriteButton type="place" targetId={place.id} saved={saved} />
      </CatalogDetailHeader>
      <Box
        sx={{
          maxWidth: 840,
          overflowWrap: "anywhere",
          "& > p": { mb: 1.5 },
          "& > section": { mt: 3 },
        }}
      >
        <Typography component="p">{place.summary ?? ""}</Typography>
        <RichTextRenderer content={place.content as never} />
      </Box>
    </PageContainer>
  );
}
