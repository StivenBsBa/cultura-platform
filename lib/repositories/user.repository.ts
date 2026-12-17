import { Prisma, Role } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

const publicUser = {
  id: true,
  name: true,
  email: true,
  image: true,
  bio: true,
  organization: true,
  phone: true,
  website: true,
  socialLinks: true,
  cityId: true,
  city: { select: { id: true, name: true, region: { select: { name: true } } } },
  lastLoginAt: true,
  role: true,
  createdAt: true,
  updatedAt: true,
  mustChangePassword: true,
} as const;

export type ProfileUpdateData = {
  name?: string;
  email?: string;
  image?: string | null;
  bio?: string | null;
  organization?: string | null;
  phone?: string | null;
  website?: string | null;
  socialLinks?: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput;
  cityId?: string | null;
};
export const userRepository = {
  findSessionById: (id: string) =>
    prisma.user.findUnique({
      where: { id },
      select: { name: true, email: true, passwordHash: true, role: true, mustChangePassword: true },
    }),
  findAuthByEmail: (email: string) =>
    prisma.user.findUnique({ where: { email }, select: { ...publicUser, passwordHash: true } }),
  findPublicById: (id: string) => prisma.user.findUnique({ where: { id }, select: publicUser }),
  async profileStats(id: string, includeContent = true) {
    const byAuthor = { authorId: id };
    const [events, places, eventFavorites, placeFavorites] = await Promise.all([
      includeContent ? prisma.event.groupBy({ by: ["status"], where: byAuthor, _count: true }) : [],
      includeContent ? prisma.place.groupBy({ by: ["status"], where: byAuthor, _count: true }) : [],
      prisma.eventFavorite.count({ where: { userId: id, event: { status: "PUBLISHED" } } }),
      prisma.placeFavorite.count({ where: { userId: id, place: { status: "PUBLISHED" } } }),
    ]);
    const total = (rows: typeof events) => rows.reduce((sum, row) => sum + row._count, 0);
    const all = [...events, ...places];
    return {
      events: total(events),
      places: total(places),
      eventFavorites,
      placeFavorites,
      favorites: eventFavorites + placeFavorites,
      published: total(all.filter((row) => row.status === "PUBLISHED")),
    };
  },
  create: (data: {
    name: string;
    email: string;
    passwordHash: string;
    role?: Role;
    bio?: string | null;
    organization?: string | null;
    phone?: string | null;
    website?: string | null;
    socialLinks?: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput;
    cityId?: string | null;
  }) => prisma.user.create({ data, select: publicUser }),
  countManaged: (actorId: string) => prisma.user.count({ where: { id: { not: actorId } } }),
  updateProfile: (id: string, data: ProfileUpdateData) =>
    prisma.user.update({ where: { id }, data, select: publicUser }),
  updateProfileWithOwnedAvatar: (id: string, data: ProfileUpdateData & { image: string }) =>
    prisma.$transaction(async (tx) => {
      const media = await tx.mediaAsset.findFirst({
        where: {
          ownerId: id,
          url: data.image,
          objectKey: { startsWith: `users/${id}/` },
          mimeType: { startsWith: "image/" },
          deletionState: "ACTIVE",
        },
        select: { id: true },
      });
      if (!media) throw new Error("INVALID_AVATAR");
      return tx.user.update({ where: { id }, data, select: publicUser });
    }),
  recordLogin: (id: string) =>
    prisma.user.update({
      where: { id },
      data: { lastLoginAt: new Date() },
      select: { id: true },
    }),
  finishPasswordChange: (id: string, passwordHash: string, updatedAt: Date) =>
    prisma.user.update({
      where: { id, updatedAt, mustChangePassword: true },
      data: { passwordHash, mustChangePassword: false },
      select: { id: true },
    }),
};
