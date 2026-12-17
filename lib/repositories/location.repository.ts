import crypto from "node:crypto";
import { ContentStatus, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { slugify } from "@/lib/utils/slug";
import { searchVariants } from "@/lib/utils/search";
import type { CityDraft } from "@/lib/validations/common";

const cuid = () => "c" + crypto.randomBytes(12).toString("hex");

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
  async ensureCity(draft: CityDraft) {
    const countryName = draft.country.trim();
    const countryCode = draft.countryCode.trim().toUpperCase();
    const countrySlug = slugify(countryName) || countryCode.toLowerCase();
    const regionName = draft.region.trim();
    const regionSlug = slugify(regionName);
    const cityName = draft.name.trim();
    const citySlug = slugify(cityName);
    if (!regionSlug || !citySlug) throw new Error("INVALID_CITY");

    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "Country" ("id", "name", "code", "slug")
        VALUES (${cuid()}, ${countryName}, ${countryCode}, ${countrySlug})
        ON CONFLICT ("code") DO NOTHING
      `);
      const [country] = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT "id" FROM "Country" WHERE "code" = ${countryCode} LIMIT 1
      `);
      if (!country) throw new Error("INVALID_CITY");

      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "Region" ("id", "name", "slug", "countryId")
        VALUES (${cuid()}, ${regionName}, ${regionSlug}, ${country.id})
        ON CONFLICT ("countryId", "slug") DO NOTHING
      `);
      const [region] = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT "id" FROM "Region" WHERE "countryId" = ${country.id} AND "slug" = ${regionSlug} LIMIT 1
      `);
      if (!region) throw new Error("INVALID_CITY");

      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "City" ("id", "name", "slug", "regionId")
        VALUES (${cuid()}, ${cityName}, ${citySlug}, ${region.id})
        ON CONFLICT ("regionId", "slug") DO NOTHING
      `);
      const [city] = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT "id" FROM "City" WHERE "regionId" = ${region.id} AND "slug" = ${citySlug} LIMIT 1
      `);
      if (!city) throw new Error("INVALID_CITY");
      return city.id;
    });
  },
};
