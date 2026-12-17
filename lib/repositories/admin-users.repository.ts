import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { locationRepository } from "@/lib/repositories/location.repository";
import type { AdminUsersQuery, AdminUserUpdate } from "@/lib/validations/user.schema";

const selection = {
  id: true,
  name: true,
  email: true,
  role: true,
  image: true,
  bio: true,
  organization: true,
  phone: true,
  website: true,
  socialLinks: true,
  cityId: true,
  city: { select: { id: true, name: true, region: { select: { name: true } } } },
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      events: true,
      places: true,
      mediaAssets: true,
      eventFavorites: true,
      placeFavorites: true,
    },
  },
} as const;

export async function listAccounts(actorId: string, query: AdminUsersQuery) {
  const { search, role, sort, pageSize } = query;
  const clauses = [Prisma.sql`u.id <> ${actorId}`];
  if (role) clauses.push(Prisma.sql`u.role=${role}::"Role"`);
  if (search) {
    // Literal substrings keep +, @, dots, underscores and percent signs intact on email,
    // and normalized contiguous matching covers name, organization and city.
    const name = search.normalize("NFC").replace(/\s+/g, " ");
    const literalEmail = Prisma.sql`strpos(lower(u.email),lower(${search}))>0`;
    const profileHaystack = Prisma.sql`translate(lower(normalize(concat_ws(' ', u.name, u.organization, c.name), NFC)), 'áéíóúüñ','aeiouun')`;
    clauses.push(
      Prisma.sql`(${literalEmail} OR strpos(${profileHaystack}, translate(lower(${name}),'áéíóúüñ','aeiouun'))>0)`,
    );
  }
  const where = Prisma.join(clauses, " AND ");
  const order = {
    newest: Prisma.sql`u."createdAt" DESC,u.id DESC`,
    oldest: Prisma.sql`u."createdAt",u.id`,
    name: Prisma.sql`translate(lower(normalize(u.name,NFC)), 'áéíóúüñ','aeiouun'),u.id`,
  }[sort];
  return prisma.$transaction(
    async (tx) => {
      const [count] = await tx.$queryRaw<{ total: bigint }[]>(
        Prisma.sql`SELECT count(*) total FROM "User" u LEFT JOIN "City" c ON c.id=u."cityId" WHERE ${where}`,
      );
      const total = Number(count.total);
      const pages = Math.max(1, Math.ceil(total / pageSize));
      const page = Math.min(pages, query.page);
      const ids = total
        ? await tx.$queryRaw<{ id: string }[]>(
            Prisma.sql`SELECT u.id FROM "User" u LEFT JOIN "City" c ON c.id=u."cityId" WHERE ${where} ORDER BY ${order} LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
          )
        : [];
      const rows = ids.length
        ? await tx.user.findMany({ where: { id: { in: ids.map((r) => r.id) } }, select: selection })
        : [];
      const byId = new Map(rows.map((row) => [row.id, row]));
      return { page, pages, total, users: ids.map(({ id }) => byId.get(id)!) };
    },
    { isolationLevel: "RepeatableRead" },
  );
}

type Change =
  | { action: "edit"; data: Omit<AdminUserUpdate, "userId"> }
  | { action: "password"; passwordHash: string }
  | { action: "delete" };
export async function changeAccount(
  actorId: string,
  id: string,
  change: Change,
  version?: string | null,
) {
  if (actorId === id) throw Error("SELF");
  const resolvedDraftCityId =
    change.action === "edit" && change.data.cityDraft
      ? await locationRepository.ensureCity(change.data.cityDraft)
      : undefined;
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id }, select: selection });
    if (!user) throw Error("NOT_FOUND");
    if (user.role === "ADMIN") throw Error("FORBIDDEN");
    if (version != null && version !== JSON.stringify(user.updatedAt.toISOString()))
      throw Error("STALE_USER");
    const where = { id, updatedAt: user.updatedAt, role: user.role };
    const record = async (action: string, metadata: Prisma.InputJsonObject) => {
      await tx.auditLog.createMany({
        data: [{ actorId, action, entity: "USER", entityId: id, metadata }],
      });
    };
    if (change.action === "delete") {
      if (user.image || user._count.events || user._count.places || user._count.mediaAssets)
        throw Error("USER_HAS_CONTENT");
      await tx.user.delete({ where, select: { id: true } });
      await record("USER_DELETED", {
        role: user.role,
        favorites: user._count.eventFavorites + user._count.placeFavorites,
      });
      return null;
    }
    const updatedAt = new Date(Math.max(Date.now(), user.updatedAt.getTime() + 1));
    if (change.action === "password") {
      await tx.user.update({
        where,
        data: { passwordHash: change.passwordHash, mustChangePassword: true, updatedAt },
        select: { id: true },
      });
      await record("USER_PASSWORD_RESET", {});
      return { changed: true };
    }
    const { confirmDemotion, cityDraft: _cityDraft, socialLinks, ...rest } = change.data;
    const data = {
      ...rest,
      ...(resolvedDraftCityId !== undefined ? { cityId: resolvedDraftCityId } : {}),
    };
    if (user.role === "CREATOR" && data.role === "USER" && !confirmDemotion)
      throw Error("CONFIRM_DEMOTION");
    if (data.cityId) {
      const city = await tx.city.findUnique({
        where: { id: data.cityId },
        select: { id: true },
      });
      if (!city) throw Error("INVALID_CITY");
    }
    if (data.image) {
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
      if (!media) throw Error("INVALID_AVATAR");
    }
    const scalarFields = (
      [
        "name",
        "email",
        "image",
        "role",
        "bio",
        "organization",
        "phone",
        "website",
        "cityId",
      ] as const
    ).filter((key) => data[key] !== undefined && data[key] !== user[key]);
    const socialLinksChanged =
      socialLinks !== undefined &&
      JSON.stringify(socialLinks ?? null) !== JSON.stringify(user.socialLinks ?? null);
    const fields: string[] = [...scalarFields, ...(socialLinksChanged ? ["socialLinks"] : [])];
    if (!fields.length) return user;
    const updated = await tx.user.update({
      where,
      data: {
        ...data,
        ...(socialLinksChanged
          ? {
              socialLinks:
                socialLinks === null ? Prisma.JsonNull : (socialLinks as Prisma.InputJsonValue),
            }
          : {}),
        updatedAt,
      },
      select: selection,
    });
    await record(updated.role !== user.role ? "USER_ROLE_CHANGED" : "USER_UPDATED", {
      fields,
      previousRole: user.role,
      nextRole: updated.role,
    });
    return updated;
  });
}
