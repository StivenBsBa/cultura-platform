import { CategoryScope, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
const allCounts = { _count: { select: { events: true, places: true } } } as const;
const publicCounts = {
  _count: {
    select: {
      events: { where: { event: { status: "PUBLISHED", occurrences: { some: {} } } } },
      places: { where: { place: { status: "PUBLISHED" } } },
    },
  },
} satisfies Prisma.CategoryInclude;
const orderBy = { name: "asc" } as const;

export const categoryRepository = {
  count: () => prisma.category.count(),
  listAdmin: () => prisma.category.findMany({ orderBy, include: allCounts }),
  list: (scope?: CategoryScope) =>
    prisma.category.findMany({
      where: scope ? { OR: [{ scope }, { scope: CategoryScope.BOTH }] } : undefined,
      orderBy,
      include: publicCounts,
    }),
  findById: (id: string) => prisma.category.findUnique({ where: { id } }),
  findUsableIds: (ids: string[], scope: CategoryScope) =>
    ids.length
      ? prisma.category.findMany({
          where: { id: { in: ids }, OR: [{ scope }, { scope: CategoryScope.BOTH }] },
          select: { id: true },
        })
      : Promise.resolve([]),
  findBySlug: (slug: string) => prisma.category.findUnique({ where: { slug } }),
  create: (data: Prisma.CategoryCreateInput) =>
    prisma.category.create({ data, include: allCounts }),
  async update(
    id: string,
    data: Pick<Prisma.CategoryCreateInput, "name" | "scope" | "slug" | "description">,
  ) {
    try {
      return await prisma.category.update({
        where: {
          id,
          ...(data.scope === "EVENT" && { places: { none: {} } }),
          ...(data.scope === "PLACE" && { events: { none: {} } }),
        },
        data,
        include: allCounts,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025" &&
        (await prisma.category.findUnique({ where: { id }, select: { id: true } }))
      )
        throw new Error("CATEGORY_IN_USE");
      throw error;
    }
  },
  async remove(id: string) {
    const result = await prisma.category.deleteMany({
      where: { id, events: { none: {} }, places: { none: {} } },
    });
    if (!result.count) {
      const existing = await prisma.category.findUnique({ where: { id }, select: { id: true } });
      throw new Error(existing ? "CATEGORY_IN_USE" : "NOT_FOUND");
    }
  },
};
