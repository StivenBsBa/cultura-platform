import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  PrismaClient,
  ContentStatus,
  Role,
  CategoryScope,
  Prisma,
} from "../generated/prisma/client";
import { hashPassword } from "../lib/auth/password";
import { requirePostgresUrlForRole } from "../lib/db/connection-url";
import { DEMO_EVENTS, DEMO_PLACES, LEGACY_CATEGORY_SLUGS, SEED_CATEGORIES } from "./seed-data";

const connectionString = requirePostgresUrlForRole(
  process.env.MIGRATION_DATABASE_URL,
  "MIGRATION_DATABASE_URL",
  "cultura_migrator",
);
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

async function normalizeLegacyCategorySlugs() {
  for (const [legacySlug, canonicalSlug] of Object.entries(LEGACY_CATEGORY_SLUGS)) {
    const legacy = await prisma.category.findUnique({ where: { slug: legacySlug } });
    if (!legacy) continue;

    const canonical = await prisma.category.findUnique({ where: { slug: canonicalSlug } });
    if (!canonical) {
      await prisma.category.update({
        where: { id: legacy.id },
        data: { slug: canonicalSlug },
      });
      continue;
    }

    const [legacyEvents, legacyPlaces] = await Promise.all([
      prisma.eventCategory.findMany({ where: { categoryId: legacy.id } }),
      prisma.placeCategory.findMany({ where: { categoryId: legacy.id } }),
    ]);

    if (legacyEvents.length) {
      await prisma.eventCategory.createMany({
        data: legacyEvents.map((row) => ({ eventId: row.eventId, categoryId: canonical.id })),
        skipDuplicates: true,
      });
    }
    if (legacyPlaces.length) {
      await prisma.placeCategory.createMany({
        data: legacyPlaces.map((row) => ({ placeId: row.placeId, categoryId: canonical.id })),
        skipDuplicates: true,
      });
    }
    await prisma.category.delete({ where: { id: legacy.id } });
  }
}

async function main() {
  const password = process.env.SEED_USER_PASSWORD;
  if (!password) throw new Error("SEED_USER_PASSWORD required");
  const passwordHash = await hashPassword(password);

  const country = await prisma.country.upsert({
    where: { code: "CO" },
    update: {},
    create: { name: "Colombia", code: "CO", slug: "colombia" },
  });
  const region = await prisma.region.upsert({
    where: { countryId_slug: { countryId: country.id, slug: "antioquia" } },
    update: {},
    create: { name: "Antioquia", slug: "antioquia", countryId: country.id },
  });
  const city = await prisma.city.upsert({
    where: { regionId_slug: { regionId: region.id, slug: "medellin" } },
    update: {},
    create: { name: "Medellín", slug: "medellin", regionId: region.id },
  });

  await normalizeLegacyCategorySlugs();

  const categories = await Promise.all(
    SEED_CATEGORIES.map((category) =>
      prisma.category.upsert({
        where: { slug: category.slug },
        update: {
          name: category.name,
          description: category.description,
          scope: CategoryScope[category.scope],
        },
        create: {
          name: category.name,
          slug: category.slug,
          description: category.description,
          scope: CategoryScope[category.scope],
        },
      }),
    ),
  );
  const categoryBySlug = new Map(categories.map((category) => [category.slug, category]));

  const admin = await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: { name: "Admin local", email: "admin@example.com", passwordHash, role: Role.ADMIN },
  });
  await prisma.user.upsert({
    where: { email: "creator@example.com" },
    update: {},
    create: {
      name: "Creador local",
      email: "creator@example.com",
      passwordHash,
      role: Role.CREATOR,
    },
  });
  await prisma.user.upsert({
    where: { email: "user@example.com" },
    update: {},
    create: { name: "Usuario local", email: "user@example.com", passwordHash, role: Role.USER },
  });

  const placeBySlug = new Map<string, string>();

  for (const demo of DEMO_PLACES) {
    const place = await prisma.place.upsert({
      where: { slug: demo.slug },
      update: {
        name: demo.name,
        summary: demo.summary,
        address: demo.address,
      },
      create: {
        name: demo.name,
        slug: demo.slug,
        summary: demo.summary,
        address: demo.address,
        status: ContentStatus.PUBLISHED,
        cityId: city.id,
        authorId: admin.id,
      },
    });
    placeBySlug.set(demo.slug, place.id);

    await prisma.$executeRaw(
      Prisma.sql`UPDATE "Place" SET location = ST_SetSRID(ST_MakePoint(${demo.lng}, ${demo.lat}), 4326)::geography WHERE id = ${place.id}`,
    );

    const categoryIds = demo.categorySlugs.map((slug) => {
      const match = categoryBySlug.get(slug);
      if (!match) throw new Error(`Unknown place category slug: ${slug}`);
      return match.id;
    });

    await prisma.placeCategory.createMany({
      data: categoryIds.map((categoryId) => ({ placeId: place.id, categoryId })),
      skipDuplicates: true,
    });
  }

  for (const demo of DEMO_EVENTS) {
    const placeId = placeBySlug.get(demo.placeSlug);
    if (!placeId) throw new Error(`Unknown demo place slug: ${demo.placeSlug}`);

    const event = await prisma.event.upsert({
      where: { slug: demo.slug },
      update: {
        name: demo.name,
        summary: demo.summary,
        price: new Prisma.Decimal(demo.price),
        capacity: demo.capacity ?? null,
        placeId,
      },
      create: {
        name: demo.name,
        slug: demo.slug,
        summary: demo.summary,
        price: new Prisma.Decimal(demo.price),
        capacity: demo.capacity ?? null,
        status: ContentStatus.PUBLISHED,
        placeId,
        authorId: admin.id,
      },
    });

    const categoryIds = demo.categorySlugs.map((slug) => {
      const match = categoryBySlug.get(slug);
      if (!match) throw new Error(`Unknown event category slug: ${slug}`);
      return match.id;
    });

    await prisma.eventCategory.createMany({
      data: categoryIds.map((categoryId) => ({ eventId: event.id, categoryId })),
      skipDuplicates: true,
    });

    const existingOccurrences = await prisma.eventOccurrence.findMany({
      where: { eventId: event.id },
      select: { startsAt: true, endsAt: true },
    });
    const existingKeys = new Set(
      existingOccurrences.map((occ) => `${occ.startsAt.getTime()}-${occ.endsAt.getTime()}`),
    );

    const missingOccurrences = demo.occurrences
      .map((occ) => ({
        startsAt: new Date(occ.startsAt),
        endsAt: new Date(occ.endsAt),
        timezone: occ.timezone ?? "America/Bogota",
      }))
      .filter((occ) => !existingKeys.has(`${occ.startsAt.getTime()}-${occ.endsAt.getTime()}`));

    if (missingOccurrences.length) {
      await prisma.eventOccurrence.createMany({
        data: missingOccurrences.map((occ) => ({
          eventId: event.id,
          startsAt: occ.startsAt,
          endsAt: occ.endsAt,
          timezone: occ.timezone,
          status: ContentStatus.PUBLISHED,
        })),
      });
    }
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
