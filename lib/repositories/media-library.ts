import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { Actor } from "@/lib/permissions";
import { z } from "zod";
import { tokenizeSearchQuery } from "@/lib/utils/search";

import type { LibraryItem, LibraryQuery } from "@/types/media-library";

export type { LibraryItem, LibraryQuery };

const date = z.iso.date().catch("");
export const libraryQuery = z.object({
  q: z.string().trim().max(180).catch(""),
  owner: z.string().trim().max(254).catch(""),
  usage: z.enum(["", "used", "free"]).catch(""),
  type: z.enum(["", "jpeg", "png", "webp"]).catch(""),
  from: date,
  to: date,
  missing: z.literal("1").optional().catch(undefined),
  sort: z.enum(["newest", "oldest", "largest"]).catch("newest"),
  page: z.coerce.number().int().positive().max(10000000).catch(1),
});
export const pageSize = 16;
type Row = Omit<LibraryItem, "createdAt"> & { createdAt: Date };

// One reference per publication and placement, even when a Tiptap node is repeated.
function references(table: "Event" | "Place") {
  const source = table === "Event" ? Prisma.sql`"Event"` : Prisma.sql`"Place"`;
  const gallery =
    table === "Place"
      ? Prisma.sql` UNION ALL SELECT "placeId" AS id, "mediaId" AS asset, 'body' AS kind FROM "PlaceGalleryMedia"`
      : Prisma.empty;
  return Prisma.sql`SELECT id,"coverMediaId" AS asset,'cover' AS kind FROM ${source} WHERE "coverMediaId" IS NOT NULL
 UNION ALL SELECT DISTINCT id, jsonb_path_query(content,'$.** ? (@.type == "image").attrs.mediaId', '{}',true) #>> '{}' AS asset,'body' AS kind FROM ${source} WHERE content IS NOT NULL${gallery}`;
}
export async function listLibrary(actor: Actor, query: LibraryQuery) {
  const clauses = [Prisma.sql`true`];
  if (actor.role !== "ADMIN") clauses.push(Prisma.sql`m."ownerId"=${actor.id}`);
  else if (query.owner)
    clauses.push(
      Prisma.sql`(u.id=${query.owner} OR strpos(lower(u.email),lower(${query.owner}))>0 OR strpos(lower(u.name),lower(${query.owner}))>0)`,
    );
  if (query.q) {
    const tokens = tokenizeSearchQuery(query.q);
    const haystack = Prisma.sql`translate(lower(normalize(concat_ws(' ',m.alt,regexp_replace(m."objectKey",'^.*/',''),m.id),NFC)),'áéíóúüñ','aeiouun')`;
    if (tokens.length > 0 && !/[._-]/.test(query.q)) {
      for (const token of tokens) {
        clauses.push(Prisma.sql`strpos(${haystack}, ${token}) > 0`);
      }
    } else {
      clauses.push(
        Prisma.sql`strpos(${haystack},translate(lower(${query.q.normalize("NFC")}),'áéíóúüñ','aeiouun'))>0`,
      );
    }
  }
  if (query.missing) clauses.push(Prisma.sql`coalesce(trim(m.alt),'')=''`);
  if (query.type) clauses.push(Prisma.sql`m."mimeType"=${"image/" + query.type}`);
  if (query.from) clauses.push(Prisma.sql`m."createdAt">=${query.from}::date+interval '5 hours'`);
  if (query.to) clauses.push(Prisma.sql`m."createdAt"<${query.to}::date+interval '29 hours'`);
  const order = {
    newest: Prisma.sql`"createdAt" DESC,id`,
    oldest: Prisma.sql`"createdAt",id`,
    largest: Prisma.sql`size DESC NULLS LAST,id`,
  }[query.sort];
  const used = Prisma.sql`(e.asset IS NOT NULL OR p.asset IS NOT NULL OR a.image IS NOT NULL)`;
  if (query.usage) clauses.push(Prisma.sql`${used}=${query.usage === "used"}`);
  const rows = await prisma.$queryRaw<(Row & { total: number })[]>`
 WITH events AS (${references("Event")}), places AS (${references("Place")}),
 filtered AS (
 SELECT m.id,m."ownerId",m.url,m.alt,m."mimeType",m.width,m.height,m.size,m."createdAt",m."deletionState",
 coalesce(regexp_replace(m."objectKey",'^.*/',''),m.id) filename,
 json_build_object('name',u.name,'email',u.email) AS owner,
 json_build_object('eventCovers',coalesce(e.covers,0),'placeCovers',coalesce(p.covers,0),'eventContent',coalesce(e.body,0),'placeContent',coalesce(p.body,0),'avatars',coalesce(a.n,0)) AS usage
 FROM "MediaAsset" m JOIN "User" u ON u.id=m."ownerId"
 LEFT JOIN (SELECT asset,count(*) FILTER(WHERE kind='cover') covers,count(*) FILTER(WHERE kind='body') body FROM events GROUP BY asset) e ON e.asset=m.id
 LEFT JOIN (SELECT asset,count(*) FILTER(WHERE kind='cover') covers,count(*) FILTER(WHERE kind='body') body FROM places GROUP BY asset) p ON p.asset=m.id
 LEFT JOIN (SELECT image,count(*) n FROM "User" WHERE image IS NOT NULL GROUP BY image) a ON a.image=m.url
 WHERE ${Prisma.join(clauses, " AND ")}
 ), totals AS (SELECT count(*)::int total FROM filtered)
 SELECT * FROM totals LEFT JOIN (SELECT * FROM filtered ORDER BY ${order} LIMIT ${pageSize}
 OFFSET (SELECT least(${(query.page - 1) * pageSize},greatest(0,(total-1)/${pageSize})*${pageSize}) FROM totals)) items ON true ORDER BY ${order}`;
  const total = rows[0].total;
  const page = Math.min(query.page, Math.max(1, Math.ceil(total / pageSize)));
  const items = total
    ? rows.map(({ total: _, ...row }) => ({ ...row, createdAt: row.createdAt.toISOString() }))
    : [];
  return { items, total, page };
}

export async function referenceDetails(actor: Actor, id: string, offset: number) {
  const asset = await prisma.mediaAsset.findFirst({
    where: { id, ownerId: actor.role === "ADMIN" ? undefined : actor.id },
    select: { url: true },
  });
  if (!asset) return null;
  const admin = actor.role === "ADMIN";
  const rows = await prisma.$queryRaw<{ id: string; kind: string; name: string }[]>`
 WITH docs AS (
 SELECT 'Evento' kind,id,name,"coverMediaId",content,"authorId" FROM "Event"
 UNION ALL SELECT 'Lugar',id,name,"coverMediaId",content,"authorId" FROM "Place"
 )
 SELECT kind,id,name FROM docs WHERE (${admin} OR "authorId"=${actor.id}) AND
 ("coverMediaId"=${id} OR jsonb_path_exists(content,'$.** ? (@.type == "image" && @.attrs.mediaId == $id)',jsonb_build_object('id',${id}::text)))
 UNION ALL SELECT 'Avatar',id,name FROM "User" WHERE image=${asset.url} AND (${admin} OR id=${actor.id})
 ORDER BY kind,id LIMIT 11 OFFSET ${offset}`;
  return { items: rows.slice(0, 10), more: rows.length > 10 };
}
