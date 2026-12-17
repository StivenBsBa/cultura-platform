import { staleWrite, recordTransition, type Transition } from "./audit.repository";
import { Prisma, type ContentStatus } from "@/generated/prisma/client";
import type { PlaceQuery } from "@/lib/validations/place.schema";
import { prisma } from "@/lib/db/prisma";
import { tokenizeSearchQuery } from "@/lib/utils/search";

const include = {
  coverMedia: { select: { id: true, url: true, alt: true } },
  author: { select: { id: true, name: true } },
  city: { include: { region: { include: { country: true } } } },
  categories: { include: { category: true } },
  gallery: {
    orderBy: { position: "asc" as const },
    include: { media: { select: { id: true, url: true, alt: true } } },
  },
};
export const placeRepository = {
  async coordinates(id: string) {
    const [point] = await prisma.$queryRaw<{ latitude: number; longitude: number }[]>(Prisma.sql`
      SELECT ST_Y(location::geometry) AS latitude, ST_X(location::geometry) AS longitude
      FROM "Place" WHERE id = ${id} AND location IS NOT NULL`);
    return point;
  },
  relatedEvents: (placeId: string) =>
    prisma.event.findMany({
      where: { placeId, status: "PUBLISHED", occurrences: { some: {} } },
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        occurrences: {
          orderBy: { startsAt: "asc" },
          select: { id: true, startsAt: true, endsAt: true },
        },
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    }),
  async page(query: PlaceQuery, scope: { authorId?: string; status?: ContentStatus }) {
    const filters: Prisma.Sql[] = [Prisma.sql`TRUE`];
    if (scope.status) filters.push(Prisma.sql`p.status = ${scope.status}::"ContentStatus"`);
    if (scope.authorId) filters.push(Prisma.sql`p."authorId" = ${scope.authorId}`);
    if (query.cityId) filters.push(Prisma.sql`p."cityId" = ${query.cityId}`);
    if (query.city) filters.push(Prisma.sql`c.slug = ${query.city}`);
    if (query.category)
      filters.push(
        Prisma.sql`EXISTS (SELECT 1 FROM "PlaceCategory" pc JOIN "Category" cat ON pc."categoryId"=cat.id WHERE pc."placeId"=p.id AND cat.slug=${query.category})`,
      );
    if (query.accessibility) {
      const items = query.accessibility
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (items.length > 0) filters.push(Prisma.sql`p.accessibility @> ${items}::text[]`);
    }
    if (query.services) {
      const items = query.services
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (items.length > 0) filters.push(Prisma.sql`p.services @> ${items}::text[]`);
    }
    if (query.search) {
      const tokens = tokenizeSearchQuery(query.search);
      const haystack = Prisma.sql`translate(lower(concat_ws(' ',p.name,p.summary,p.address,c.name,r.name,
        (SELECT string_agg(cat.name,' ') FROM "PlaceCategory" pc JOIN "Category" cat ON cat.id=pc."categoryId" WHERE pc."placeId"=p.id)
      )), 'áéíóúüñ','aeiouun')`;
      if (tokens.length > 0) {
        for (const token of tokens) {
          filters.push(Prisma.sql`strpos(${haystack}, ${token}) > 0`);
        }
      } else {
        const term = query.search.normalize("NFC").replace(/\s+/g, " ");
        filters.push(
          Prisma.sql`strpos(${haystack}, translate(lower(${term}), 'áéíóúüñ','aeiouun')) > 0`,
        );
      }
    }
    let distance = Prisma.sql`NULL::float8`;
    if (query.radius && query.lat !== undefined && query.lng !== undefined) {
      const point = Prisma.sql`ST_SetSRID(ST_MakePoint(${query.lng}, ${query.lat}),4326)::geography`;
      filters.push(Prisma.sql`ST_DWithin(p.location,${point},${query.radius})`);
      distance = Prisma.sql`ST_Distance(p.location,${point})`;
    }
    const order =
      query.sort === "name"
        ? Prisma.sql`p.name ASC`
        : query.sort === "distance"
          ? Prisma.sql`distance ASC`
          : Prisma.sql`p."createdAt" DESC`;
    const city =
      query.city || query.search ? Prisma.sql`JOIN "City" c ON c.id=p."cityId"` : Prisma.empty;
    const region = query.search ? Prisma.sql`JOIN "Region" r ON r.id=c."regionId"` : Prisma.empty;
    const source = Prisma.sql`FROM "Place" p ${city} ${region} WHERE ${Prisma.join(filters, " AND ")}`;
    const [rows, [count]] = await Promise.all([
      prisma.$queryRaw<{ id: string; distance: number | null }[]>(
        Prisma.sql`SELECT p.id,${distance} AS distance ${source} ORDER BY ${order},p.id LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}`,
      ),
      prisma.$queryRaw<{ total: bigint }[]>(Prisma.sql`SELECT count(*) AS total ${source}`),
    ]);
    const places = rows.length
      ? await prisma.place.findMany({
          where: { ...scope, id: { in: rows.map((row) => row.id) } },
          include,
        })
      : [];
    const byId = new Map(places.map((place) => [place.id, place]));
    return {
      total: Number(count.total),
      data: rows.flatMap((row) => {
        const place = byId.get(row.id);
        return place ? [{ ...place, distanceMeters: row.distance ?? undefined }] : [];
      }),
    };
  },
  findById: (id: string) => prisma.place.findUnique({ where: { id }, include }),
  findBySlug: (slug: string) => prisma.place.findUnique({ where: { slug }, include }),
  findPublishedById: (id: string) =>
    prisma.place.findFirst({ where: { id, status: "PUBLISHED" }, include }),
  findPublishedBySlug: (slug: string) =>
    prisma.place.findFirst({ where: { slug, status: "PUBLISHED" }, include }),
  findMany: (where: Prisma.PlaceWhereInput, skip: number, take: number) =>
    prisma.place.findMany({
      where,
      skip,
      take,
      include,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    }),
  count: (where: Prisma.PlaceWhereInput) => prisma.place.count({ where }),
  findPublishedByIds: (ids: string[]) =>
    prisma.place.findMany({ where: { id: { in: ids }, status: "PUBLISHED" }, include }),
  countAll: () => prisma.place.count(),
  async findWithinRadius(lat: number, lng: number, radius: number) {
    return prisma.$queryRaw<Array<{ id: string; distanceMeters: number }>>(Prisma.sql`
      SELECT id, ST_Distance(location, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography) AS "distanceMeters"
      FROM "Place"
      WHERE "status" = 'PUBLISHED'
        AND location IS NOT NULL
        AND ST_DWithin(location, ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography, ${radius})
      ORDER BY "distanceMeters" ASC`);
  },
  findNearby(lat: number, lng: number, radius: number) {
    return this.findWithinRadius(lat, lng, radius);
  },
  calculateDistance(lat: number, lng: number, radius: number) {
    return this.findWithinRadius(lat, lng, radius);
  },
  async create(data: Prisma.PlaceCreateInput, lat: number, lng: number) {
    return prisma.$transaction(async (tx) => {
      const place = await tx.place.create({ data, include });
      await tx.$executeRaw(
        Prisma.sql`UPDATE "Place" SET location = ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography WHERE id = ${place.id}`,
      );
      return place;
    });
  },
  async update(
    id: string,
    data: Prisma.PlaceUpdateInput,
    updatedAt: Date,
    transition?: Transition,
    coordinates?: { lat: number; lng: number },
  ) {
    return prisma.$transaction(async (tx) => {
      const place = await tx.place
        .update({
          where: { id, updatedAt },
          data: { ...data, updatedAt: new Date(Math.max(Date.now(), updatedAt.getTime() + 1)) },
          include,
        })
        .catch(staleWrite);
      await recordTransition(tx, "PLACE", id, transition);
      if (coordinates)
        await tx.$executeRaw(
          Prisma.sql`UPDATE "Place" SET location = ST_SetSRID(ST_MakePoint(${coordinates.lng}, ${coordinates.lat}), 4326)::geography WHERE id = ${id}`,
        );
      return place;
    });
  },
  delete: (id: string, updatedAt: Date) =>
    prisma.place.delete({ where: { id, updatedAt } }).catch(staleWrite),
};
