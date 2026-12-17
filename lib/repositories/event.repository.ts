import { staleWrite, recordTransition, type Transition } from "./audit.repository";
import { Prisma } from "@/generated/prisma/client";
import type { EventQuery } from "@/lib/validations/event.schema";
import type { EventWindow } from "@/lib/utils/event-time";
import type { ContentStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { tokenizeSearchQuery } from "@/lib/utils/search";

const include = {
  coverMedia: { select: { id: true, url: true, alt: true } },
  author: { select: { id: true, name: true } },
  place: {
    select: {
      id: true,
      status: true,
      slug: true,
      name: true,
      address: true,
      city: { select: { name: true, slug: true } },
    },
  },
  occurrences: { orderBy: { startsAt: "asc" as const } },
  categories: { include: { category: true } },
};
export const eventRepository = {
  findById: (id: string) => prisma.event.findUnique({ where: { id }, include }),
  findBySlug: (slug: string) => prisma.event.findUnique({ where: { slug }, include }),
  findPublishedById: (id: string) =>
    prisma.event.findFirst({ where: { id, status: "PUBLISHED" }, include }),
  findPublishedBySlug: (slug: string) =>
    prisma.event.findFirst({ where: { slug, status: "PUBLISHED" }, include }),
  findMany: (
    where: Prisma.EventWhereInput,
    skip: number,
    take: number,
    orderBy: Prisma.EventOrderByWithRelationInput,
  ) => prisma.event.findMany({ where, skip, take, orderBy, include }),
  count: (where: Prisma.EventWhereInput) => prisma.event.count({ where }),
  async page(
    query: EventQuery,
    window: EventWindow,
    scope: { status?: ContentStatus; authorId?: string },
  ) {
    const terms: Prisma.Sql[] = [Prisma.sql`TRUE`];
    if (scope.status) terms.push(Prisma.sql`e.status=${scope.status}::"ContentStatus"`);
    if (scope.authorId) terms.push(Prisma.sql`e."authorId"=${scope.authorId}`);
    if (window.from) terms.push(Prisma.sql`o."endsAt" > ${window.from}`);
    if (window.until) terms.push(Prisma.sql`o."startsAt" < ${window.until}`);
    if (window.past)
      terms.push(
        Prisma.sql`NOT EXISTS (SELECT 1 FROM "EventOccurrence" active WHERE active."eventId"=e.id AND active."endsAt" > ${window.until})`,
      );
    if (query.category)
      terms.push(
        Prisma.sql`EXISTS(SELECT 1 FROM "EventCategory" ec JOIN "Category" cat ON cat.id=ec."categoryId" WHERE ec."eventId"=e.id AND cat.slug=${query.category})`,
      );
    if (query.modality) terms.push(Prisma.sql`e.modality=${query.modality}::"EventModality"`);
    if (query.free) terms.push(Prisma.sql`e.price=0`);
    if (query.minPrice !== undefined) terms.push(Prisma.sql`e.price>=${query.minPrice}`);
    if (query.maxPrice !== undefined) terms.push(Prisma.sql`e.price<=${query.maxPrice}`);
    const location =
      query.city || query.cityId || query.search
        ? Prisma.sql`LEFT JOIN "Place" p ON p.id=e."placeId" AND p.status='PUBLISHED' LEFT JOIN "City" c ON c.id=p."cityId" LEFT JOIN "Region" r ON r.id=c."regionId"`
        : Prisma.empty;
    if (query.cityId) terms.push(Prisma.sql`c.id=${query.cityId}`);
    if (query.city) terms.push(Prisma.sql`c.slug=${query.city}`);
    if (query.search) {
      const tokens = tokenizeSearchQuery(query.search);
      const haystack = Prisma.sql`translate(lower(concat_ws(' ',e.name,e.summary,p.name,p.address,c.name,r.name,
        (SELECT string_agg(cat.name,' ') FROM "EventCategory" ec JOIN "Category" cat ON cat.id=ec."categoryId" WHERE ec."eventId"=e.id)
      )), 'áéíóúüñ','aeiouun')`;
      if (tokens.length > 0) {
        for (const token of tokens) {
          terms.push(Prisma.sql`strpos(${haystack}, ${token}) > 0`);
        }
      } else {
        terms.push(
          Prisma.sql`strpos(${haystack}, translate(lower(${query.search.normalize("NFC").replace(/\s+/g, " ")}), 'áéíóúüñ','aeiouun')) > 0`,
        );
      }
    }
    const source = Prisma.sql`FROM "Event" e JOIN "EventOccurrence" o ON o."eventId"=e.id ${location} WHERE ${Prisma.join(terms, " AND ")}`;
    const chronological = window.past
      ? Prisma.sql`max(o."endsAt") DESC`
      : Prisma.sql`min(o."startsAt") ASC`;
    const order = {
      upcoming: chronological,
      newest: Prisma.sql`e."createdAt" DESC`,
      price_asc: Prisma.sql`e.price ASC`,
      price_desc: Prisma.sql`e.price DESC`,
    }[query.sort];
    const occurrenceOrder = window.past
      ? Prisma.sql`o."endsAt" DESC`
      : Prisma.sql`o."startsAt" ASC`;
    const [rows, [count]] = await Promise.all([
      prisma.$queryRaw<{ id: string; sessionId: string }[]>(Prisma.sql`
       SELECT e.id,(array_agg(o.id ORDER BY ${occurrenceOrder},o.id))[1] AS "sessionId"
       ${source} GROUP BY e.id ORDER BY ${order},e.id LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}`),
      prisma.$queryRaw<{ total: bigint }[]>(
        Prisma.sql`SELECT count(DISTINCT e.id) AS total ${source}`,
      ),
    ]);
    const events = rows.length
      ? await prisma.event.findMany({
          where: { ...scope, id: { in: rows.map((r) => r.id) } },
          include,
        })
      : [];
    const byId = new Map(events.map((event) => [event.id, event]));
    return {
      total: Number(count.total),
      data: rows.flatMap((row) => {
        const event = byId.get(row.id);
        return event ? [{ ...event, sessionId: row.sessionId }] : [];
      }),
    };
  },
  countAll: () => prisma.event.count(),
  create: (data: Prisma.EventCreateInput) => prisma.event.create({ data, include }),
  async update(
    id: string,
    data: Prisma.EventUpdateInput,
    updatedAt: Date,
    transition?: Transition,
  ) {
    return prisma.$transaction(async (tx) => {
      const event = await tx.event
        .update({
          where: { id, updatedAt },
          data: { ...data, updatedAt: new Date(Math.max(Date.now(), updatedAt.getTime() + 1)) },
          include,
        })
        .catch(staleWrite);
      await recordTransition(tx, "EVENT", id, transition);
      return event;
    });
  },
  delete: (id: string, updatedAt: Date) =>
    prisma.event.delete({ where: { id, updatedAt } }).catch(staleWrite),
};
