import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@/generated/prisma/client";

export const mediaRepository = {
  coverOptions: (ownerId: string | undefined, skip: number, take: number) =>
    prisma.mediaAsset.findMany({
      where: {
        ownerId,
        deletionState: "ACTIVE",
        mimeType: { in: ["image/png", "image/jpeg", "image/webp"] },
      },
      select: { id: true, alt: true },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip,
      take,
    }),
  count: () => prisma.mediaAsset.count(),
  findById: (id: string) => prisma.mediaAsset.findUnique({ where: { id } }),
  findByObjectKey: (objectKey: string) => prisma.mediaAsset.findUnique({ where: { objectKey } }),
  findByLegacyKey: (objectKey: string) =>
    prisma.mediaAsset.findFirst({
      where: { url: `/api/v1/uploads/object?key=${encodeURIComponent(objectKey)}` },
    }),
  findManyByIds: (ids: string[]) =>
    prisma.mediaAsset.findMany({
      where: { id: { in: ids } },
      select: { id: true, ownerId: true, deletionState: true },
    }),
  async isPubliclyReferenced(mediaId: string) {
    const refs = await prisma.$queryRaw<Array<{ allowed: boolean }>>`
      SELECT (
        EXISTS (
          SELECT 1 FROM (
            SELECT "coverMediaId",content,status,"withdrawnByAdmin" FROM "Event"
            UNION ALL SELECT "coverMediaId",content,status,"withdrawnByAdmin" FROM "Place"
          ) r
          WHERE (r."coverMediaId"=${mediaId} OR jsonb_path_exists(r.content,
            '$.** ? (@.type == "image" && @.attrs.mediaId == $id)',jsonb_build_object('id',${mediaId}::text)))
          AND r.status='PUBLISHED' AND NOT r."withdrawnByAdmin"
        )
        OR EXISTS (
          SELECT 1 FROM "PlaceGalleryMedia" pg
          JOIN "Place" p ON p.id = pg."placeId"
          WHERE pg."mediaId"=${mediaId} AND p.status='PUBLISHED' AND NOT p."withdrawnByAdmin"
        )
      ) AS allowed`;
    return Boolean(refs[0]?.allowed);
  },
  updateAlt: (id: string, alt: string | null, ownerId?: string) =>
    prisma.mediaAsset.update({
      where: { id, ownerId, deletionState: "ACTIVE" },
      data: { alt },
      select: { id: true, alt: true },
    }),
  removeClaimed: async (id: string) => {
    const result = await prisma.mediaAsset.deleteMany({
      where: { id, deletionState: "DELETING" },
    });
    if (result.count !== 1) throw new Error("MEDIA_DELETE_NOT_CLAIMED");
  },
  releaseDeletion: (id: string) =>
    prisma.mediaAsset.updateMany({
      where: { id, deletionState: "DELETING" },
      data: { deletionState: "ACTIVE", deletionStartedAt: null },
    }),
  async claimDeletion(id: string, ownerId?: string) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "MediaAsset" WHERE id = ${id} FOR UPDATE`;
      const media = await tx.mediaAsset.findUnique({ where: { id } });
      if (!media || (ownerId !== undefined && media.ownerId !== ownerId))
        return { kind: "missing" as const };
      if (
        media.deletionState === "DELETING" &&
        media.deletionStartedAt &&
        Date.now() - media.deletionStartedAt.getTime() < 60_000
      )
        return { kind: "busy" as const };
      const usage = await this.usage(id, tx, media.url);
      if (Object.values(usage).some(Boolean)) return { kind: "referenced" as const, usage };
      await tx.mediaAsset.update({
        where: { id },
        data: { deletionState: "DELETING", deletionStartedAt: new Date() },
      });
      return { kind: "claimed" as const, media };
    });
  },
  create: (data: {
    url: string;
    objectKey: string;
    alt?: string;
    mimeType?: string;
    size?: number;
    width?: number | null;
    height?: number | null;
    provider: string;
    ownerId: string;
  }) => prisma.mediaAsset.create({ data }),
  async usage(id: string, db: Prisma.TransactionClient = prisma, knownUrl?: string) {
    const mediaUrl =
      knownUrl ??
      (await db.mediaAsset.findUnique({ where: { id }, select: { url: true } }))?.url ??
      null;
    const [eventCovers, placeCovers, placeGalleries, eventContent, placeContent, avatars] =
      await Promise.all([
        db.event.count({ where: { coverMediaId: id } }),
        db.place.count({ where: { coverMediaId: id } }),
        db.placeGalleryMedia.count({ where: { mediaId: id } }),
        db.$queryRaw<[{ count: bigint }]>`
        SELECT COUNT(*)::bigint AS count FROM "Event"
        WHERE jsonb_path_exists(content,
          '$.** ? (@.type == "image" && @.attrs.mediaId == $id)',
          jsonb_build_object('id', ${id}::text))
      `,
        db.$queryRaw<[{ count: bigint }]>`
        SELECT COUNT(*)::bigint AS count FROM "Place"
        WHERE jsonb_path_exists(content,
          '$.** ? (@.type == "image" && @.attrs.mediaId == $id)',
          jsonb_build_object('id', ${id}::text))
      `,
        mediaUrl ? db.user.count({ where: { image: mediaUrl } }) : Promise.resolve(0),
      ]);
    return {
      eventCovers,
      placeCovers,
      placeGalleries,
      eventContent: Number(eventContent[0]?.count ?? 0),
      placeContent: Number(placeContent[0]?.count ?? 0),
      avatars,
    };
  },
};
