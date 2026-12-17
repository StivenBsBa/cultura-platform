import { prisma } from "@/lib/db/prisma";
import { ContentStatus } from "@/generated/prisma/client";

const eventFavoriteInclude = {
  event: {
    select: {
      id: true,
      name: true,
      slug: true,
      summary: true,
      price: true,
      status: true,
      coverMedia: { select: { id: true, url: true, alt: true } },
      categories: { select: { category: { select: { id: true, name: true, slug: true } } } },
      occurrences: {
        orderBy: { startsAt: "asc" as const },
        select: { id: true, startsAt: true, endsAt: true, timezone: true },
      },
      place: {
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          address: true,
          city: { select: { name: true, slug: true } },
        },
      },
    },
  },
} as const;

const placeFavoriteInclude = {
  place: {
    select: {
      id: true,
      name: true,
      slug: true,
      summary: true,
      address: true,
      status: true,
      coverMedia: { select: { id: true, url: true, alt: true } },
      categories: { select: { category: { select: { id: true, name: true, slug: true } } } },
      city: { select: { name: true, slug: true } },
    },
  },
} as const;

export const favoriteRepository = {
  async has(userId: string, type: "event" | "place", targetId: string) {
    return Boolean(
      type === "event"
        ? await prisma.eventFavorite.findUnique({
            where: { userId_eventId: { userId, eventId: targetId } },
            select: { eventId: true },
          })
        : await prisma.placeFavorite.findUnique({
            where: { userId_placeId: { userId, placeId: targetId } },
            select: { placeId: true },
          }),
    );
  },
  async listIds(userId: string) {
    const [events, places] = await Promise.all([
      prisma.eventFavorite.findMany({
        where: { userId, event: { status: ContentStatus.PUBLISHED } },
        select: { eventId: true },
      }),
      prisma.placeFavorite.findMany({
        where: { userId, place: { status: ContentStatus.PUBLISHED } },
        select: { placeId: true },
      }),
    ]);
    return {
      eventIds: new Set(events.map((row) => row.eventId)),
      placeIds: new Set(places.map((row) => row.placeId)),
    };
  },
  list: (userId: string) =>
    Promise.all([
      prisma.eventFavorite.findMany({
        where: { userId, event: { status: ContentStatus.PUBLISHED } },
        include: eventFavoriteInclude,
        orderBy: { createdAt: "desc" },
      }),
      prisma.placeFavorite.findMany({
        where: { userId, place: { status: ContentStatus.PUBLISHED } },
        include: placeFavoriteInclude,
        orderBy: { createdAt: "desc" },
      }),
    ]),
  isPublishedEvent: async (id: string) =>
    Boolean(
      await prisma.event.findFirst({
        where: { id, status: ContentStatus.PUBLISHED },
        select: { id: true },
      }),
    ),
  isPublishedPlace: async (id: string) =>
    Boolean(
      await prisma.place.findFirst({
        where: { id, status: ContentStatus.PUBLISHED },
        select: { id: true },
      }),
    ),
  addEvent: (userId: string, eventId: string) =>
    prisma.eventFavorite.upsert({
      where: { userId_eventId: { userId, eventId } },
      create: { userId, eventId },
      update: {},
    }),
  addPlace: (userId: string, placeId: string) =>
    prisma.placeFavorite.upsert({
      where: { userId_placeId: { userId, placeId } },
      create: { userId, placeId },
      update: {},
    }),
  removeEvent: (userId: string, eventId: string) =>
    prisma.eventFavorite.deleteMany({ where: { userId, eventId } }),
  removePlace: (userId: string, placeId: string) =>
    prisma.placeFavorite.deleteMany({ where: { userId, placeId } }),
};
