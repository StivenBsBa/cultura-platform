import { Role } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { searchVariants } from "@/lib/utils/search";

const publicUser = {
  id: true,
  name: true,
  email: true,
  image: true,
  role: true,
  createdAt: true,
  updatedAt: true,
  mustChangePassword: true,
} as const;
export const userRepository = {
  findSessionById: (id: string) =>
    prisma.user.findUnique({
      where: { id },
      select: { passwordHash: true, role: true, mustChangePassword: true },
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
      pending: total(all.filter((row) => row.status === "PENDING_REVIEW")),
    };
  },
  create: (data: { name: string; email: string; passwordHash: string; role?: Role }) =>
    prisma.user.create({ data, select: publicUser }),
  findMany: (skip: number, take: number, search?: string, excludeId?: string) =>
    prisma.user.findMany({
      skip,
      take,
      select: publicUser,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      where: {
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
        ...(search
          ? {
              OR: searchVariants(search).flatMap((term) => [
                { name: { contains: term, mode: "insensitive" as const } },
                { email: { contains: term, mode: "insensitive" as const } },
              ]),
            }
          : {}),
      },
    }),
  count: (search?: string, excludeId?: string) =>
    prisma.user.count({
      where: {
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
        ...(search
          ? {
              OR: searchVariants(search).flatMap((term) => [
                { name: { contains: term, mode: "insensitive" as const } },
                { email: { contains: term, mode: "insensitive" as const } },
              ]),
            }
          : {}),
      },
    }),
  updateRole: (id: string, role: Role) =>
    prisma.user.update({ where: { id }, data: { role }, select: publicUser }),
  findAdminExcept: (id: string) =>
    prisma.user.findFirst({ where: { role: Role.ADMIN, NOT: { id } }, select: { id: true } }),
  updateProfile: (id: string, data: { name?: string; email?: string; image?: string | null }) =>
    prisma.user.update({ where: { id }, data, select: publicUser }),
  updatePassword: (id: string, passwordHash: string, mustChangePassword: boolean) =>
    prisma.user.update({
      where: { id },
      data: { passwordHash, mustChangePassword },
      select: publicUser,
    }),
  async remove(id: string) {
    const user = await prisma.user.findUnique({
      where: { id },
      include: { _count: { select: { events: true, places: true, mediaAssets: true } } },
    });
    if (!user) throw new Error("NOT_FOUND");
    if (user._count.events || user._count.places || user._count.mediaAssets)
      throw new Error("USER_HAS_CONTENT");
    await prisma.user.delete({ where: { id } });
  },
};
