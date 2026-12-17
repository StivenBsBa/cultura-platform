import { ContentStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { slugify } from "@/lib/utils/slug";
import { searchVariants } from "@/lib/utils/search";

function searchByNameOrSlug(query: string) {
  const slug = slugify(query);
  return [
    { name: { equals: query.trim().normalize("NFC"), mode: "insensitive" as const } },
    ...searchVariants(query).map((term) => ({
      name: { contains: term, mode: "insensitive" as const },
    })),
    ...(slug ? [{ slug: { contains: slug } }] : []),
  ];
}

export const locationRepository = {
  publishedPlaceCities: () =>
    prisma.city.findMany({
      where: { places: { some: { status: ContentStatus.PUBLISHED } } },
      select: { id: true, name: true, region: { select: { name: true } } },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    }),
  cityOptions: () =>
    prisma.city.findMany({
      select: { id: true, name: true, region: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
  searchCities: (query: string) =>
    prisma.city.findMany({
      where: { OR: searchByNameOrSlug(query) },
      take: 5,
      select: { id: true, name: true, region: { select: { name: true } } },
    }),
  searchPublishedPlaces: (query: string) =>
    prisma.place.findMany({
      where: { status: ContentStatus.PUBLISHED, OR: searchByNameOrSlug(query) },
      take: 5,
      select: {
        id: true,
        name: true,
        address: true,
        slug: true,
        cityId: true,
        city: { select: { name: true, region: { select: { name: true } } } },
      },
    }),
  findCitiesByRegion: (regionId: string) =>
    prisma.city.findMany({
      where: { regionId },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
};
