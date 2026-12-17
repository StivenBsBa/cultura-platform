import { NextRequest } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { apiData, apiError } from "@/lib/api/response";
import { currentActor } from "@/lib/auth/session";
import { canCreateContent, canManageUsers } from "@/lib/permissions";
import { normalizeSearchText, searchMatchesAll } from "@/lib/utils/search";
import type { SearchScope, SearchSuggestion } from "@/types/search";

const querySchema = z.object({
  scope: z
    .enum([
      "home",
      "events",
      "places",
      "categories",
      "admin_events",
      "admin_places",
      "admin_users",
      "admin_media",
    ])
    .default("events"),
  q: z.string().trim().min(1).max(120),
});

const STATUS_OPTIONS = [
  { value: "PUBLISHED", label: "Publicado" },
  { value: "DRAFT", label: "Borrador" },
  { value: "ARCHIVED", label: "Archivado" },
];

const ROLE_OPTIONS = [
  { value: "USER", label: "Usuario" },
  { value: "CREATOR", label: "Creador" },
];

const MEDIA_TYPE_OPTIONS = [
  { value: "jpeg", label: "JPG" },
  { value: "png", label: "PNG" },
  { value: "webp", label: "WebP" },
];

function dedupe(items: SearchSuggestion[], limit = 10): SearchSuggestion[] {
  const seen = new Set<string>();
  const result: SearchSuggestion[] = [];
  for (const item of items) {
    const key = `${item.kind}:${normalizeSearchText(item.label)}:${item.filterKey ?? ""}:${item.filterValue ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
    if (result.length >= limit) break;
  }
  return result;
}

export async function GET(request: NextRequest) {
  const parsed = querySchema.safeParse({
    scope: request.nextUrl.searchParams.get("scope") ?? "events",
    q: request.nextUrl.searchParams.get("q") ?? "",
  });
  if (!parsed.success) {
    return apiData([]);
  }

  const { scope, q } = parsed.data;
  const normalized = normalizeSearchText(q);
  if (!normalized) return apiData([]);

  const isPrivate = scope.startsWith("admin_");
  const actor = isPrivate ? await currentActor() : null;

  if (isPrivate) {
    if (!actor) return apiError("Unauthorized", 401);
    if (scope === "admin_users" && !canManageUsers(actor)) return apiError("Forbidden", 403);
    if (scope !== "admin_users" && !canCreateContent(actor)) return apiError("Forbidden", 403);
  }

  const suggestions: SearchSuggestion[] = [];
  const rawLower = q.normalize("NFC").toLowerCase();

  try {
    if (scope === "events" || scope === "admin_events" || scope === "home") {
      const onlyPublished = scope !== "admin_events";
      const authorFilter =
        scope === "admin_events" && actor && actor.role !== "ADMIN"
          ? Prisma.sql`AND e."authorId" = ${actor.id}`
          : Prisma.empty;
      const statusFilter = onlyPublished
        ? Prisma.sql`AND e.status = 'PUBLISHED'::"ContentStatus"`
        : Prisma.empty;

      const [categories, cities, events, places] = await Promise.all([
        prisma.$queryRaw<{ id: string; name: string; slug: string }[]>(Prisma.sql`
          SELECT id, name, slug FROM "Category"
          WHERE scope IN ('EVENT'::"CategoryScope", 'BOTH'::"CategoryScope")
            AND strpos(translate(lower(concat_ws(' ', name, description)), 'áéíóúüñ', 'aeiouun'), ${normalized}) > 0
          ORDER BY name ASC LIMIT 4`),
        prisma.$queryRaw<{ id: string; name: string; region: string }[]>(Prisma.sql`
          SELECT c.id, c.name, r.name AS region FROM "City" c
          JOIN "Region" r ON r.id = c."regionId"
          WHERE strpos(translate(lower(concat_ws(' ', c.name, r.name)), 'áéíóúüñ', 'aeiouun'), ${normalized}) > 0
          ORDER BY c.name ASC LIMIT 3`),
        prisma.$queryRaw<
          { id: string; name: string; slug: string; city: string | null }[]
        >(Prisma.sql`
          SELECT e.id, e.name, e.slug, c.name AS city
          FROM "Event" e
          LEFT JOIN "Place" p ON p.id = e."placeId" AND p.status = 'PUBLISHED'::"ContentStatus"
          LEFT JOIN "City" c ON c.id = p."cityId"
          WHERE strpos(translate(lower(concat_ws(' ', e.name, e.summary, p.name, c.name)), 'áéíóúüñ', 'aeiouun'), ${normalized}) > 0
            ${statusFilter} ${authorFilter}
          ORDER BY e."createdAt" DESC LIMIT 4`),
        prisma.$queryRaw<{ id: string; name: string; slug: string; city: string }[]>(Prisma.sql`
          SELECT p.id, p.name, p.slug, c.name AS city
          FROM "Place" p
          JOIN "City" c ON c.id = p."cityId"
          WHERE p.status = 'PUBLISHED'::"ContentStatus"
            AND strpos(translate(lower(concat_ws(' ', p.name, p.address, c.name)), 'áéíóúüñ', 'aeiouun'), ${normalized}) > 0
          ORDER BY p.name ASC LIMIT 3`),
      ]);

      for (const cat of categories) {
        suggestions.push({
          id: `cat-${cat.id}`,
          label: cat.name,
          subtitle: "Categoría",
          kind: "category",
          value: cat.name,
          filterKey: scope === "home" ? undefined : "category",
          filterValue: scope === "home" ? undefined : cat.slug,
          href: scope === "home" ? `/categorias/${cat.slug}` : undefined,
        });
      }
      for (const city of cities) {
        suggestions.push({
          id: `city-${city.id}`,
          label: city.name,
          subtitle: city.region,
          kind: "city",
          value: city.name,
          filterKey: scope === "home" ? undefined : "cityId",
          filterValue: scope === "home" ? undefined : city.id,
          href: scope === "home" ? `/eventos?cityId=${city.id}` : undefined,
        });
      }
      for (const ev of events) {
        suggestions.push({
          id: `event-${ev.id}`,
          label: ev.name,
          subtitle: ev.city ? `Evento · ${ev.city}` : "Evento",
          kind: "event",
          value: ev.name,
          href: scope === "home" ? `/eventos/${ev.slug}` : undefined,
        });
      }
      for (const pl of places) {
        suggestions.push({
          id: `place-${pl.id}`,
          label: pl.name,
          subtitle: `Lugar · ${pl.city}`,
          kind: "place",
          value: pl.name,
          href: scope === "home" ? `/lugares/${pl.slug}` : undefined,
        });
      }

      if (scope === "admin_events") {
        for (const st of STATUS_OPTIONS) {
          if (searchMatchesAll([st.label, st.value], q)) {
            suggestions.push({
              id: `status-${st.value}`,
              label: st.label,
              subtitle: "Estado",
              kind: "status",
              value: st.label,
              filterKey: "status",
              filterValue: st.value,
            });
          }
        }
      }
    } else if (scope === "places" || scope === "admin_places") {
      const onlyPublished = scope !== "admin_places";
      const authorFilter =
        scope === "admin_places" && actor && actor.role !== "ADMIN"
          ? Prisma.sql`AND p."authorId" = ${actor.id}`
          : Prisma.empty;
      const statusFilter = onlyPublished
        ? Prisma.sql`AND p.status = 'PUBLISHED'::"ContentStatus"`
        : Prisma.empty;

      const [categories, cities, places] = await Promise.all([
        prisma.$queryRaw<{ id: string; name: string; slug: string }[]>(Prisma.sql`
          SELECT id, name, slug FROM "Category"
          WHERE scope IN ('PLACE'::"CategoryScope", 'BOTH'::"CategoryScope")
            AND strpos(translate(lower(concat_ws(' ', name, description)), 'áéíóúüñ', 'aeiouun'), ${normalized}) > 0
          ORDER BY name ASC LIMIT 4`),
        prisma.$queryRaw<{ id: string; name: string; region: string }[]>(Prisma.sql`
          SELECT c.id, c.name, r.name AS region FROM "City" c
          JOIN "Region" r ON r.id = c."regionId"
          WHERE strpos(translate(lower(concat_ws(' ', c.name, r.name)), 'áéíóúüñ', 'aeiouun'), ${normalized}) > 0
          ORDER BY c.name ASC LIMIT 3`),
        prisma.$queryRaw<{ id: string; name: string; address: string; city: string }[]>(Prisma.sql`
          SELECT p.id, p.name, p.address, c.name AS city
          FROM "Place" p
          JOIN "City" c ON c.id = p."cityId"
          WHERE strpos(translate(lower(concat_ws(' ', p.name, p.summary, p.address, c.name)), 'áéíóúüñ', 'aeiouun'), ${normalized}) > 0
            ${statusFilter} ${authorFilter}
          ORDER BY p.name ASC LIMIT 5`),
      ]);

      for (const cat of categories) {
        suggestions.push({
          id: `cat-${cat.id}`,
          label: cat.name,
          subtitle: "Categoría",
          kind: "category",
          value: cat.name,
          filterKey: "category",
          filterValue: cat.slug,
        });
      }
      for (const city of cities) {
        suggestions.push({
          id: `city-${city.id}`,
          label: city.name,
          subtitle: city.region,
          kind: "city",
          value: city.name,
          filterKey: "cityId",
          filterValue: city.id,
        });
      }
      for (const pl of places) {
        suggestions.push({
          id: `place-${pl.id}`,
          label: pl.name,
          subtitle: `${pl.city} · ${pl.address}`,
          kind: "place",
          value: pl.name,
        });
      }

      if (scope === "admin_places") {
        for (const st of STATUS_OPTIONS) {
          if (searchMatchesAll([st.label, st.value], q)) {
            suggestions.push({
              id: `status-${st.value}`,
              label: st.label,
              subtitle: "Estado",
              kind: "status",
              value: st.label,
              filterKey: "status",
              filterValue: st.value,
            });
          }
        }
      }
    } else if (scope === "categories") {
      const categories = await prisma.$queryRaw<
        { id: string; name: string; slug: string; description: string }[]
      >(Prisma.sql`
        SELECT id, name, slug, description FROM "Category"
        WHERE strpos(translate(lower(concat_ws(' ', name, description, slug)), 'áéíóúüñ', 'aeiouun'), ${normalized}) > 0
        ORDER BY name ASC LIMIT 8`);

      for (const cat of categories) {
        suggestions.push({
          id: `cat-${cat.id}`,
          label: cat.name,
          subtitle: cat.description ? cat.description.slice(0, 64) : "Categoría",
          kind: "category",
          value: cat.name,
        });
      }
    } else if (scope === "admin_users" && actor) {
      const users = await prisma.$queryRaw<
        { id: string; name: string; email: string; organization: string | null }[]
      >(Prisma.sql`
        SELECT u.id, u.name, u.email, u.organization
        FROM "User" u
        LEFT JOIN "City" c ON c.id = u."cityId"
        WHERE u.id <> ${actor.id}
          AND (
            strpos(lower(u.email), ${rawLower}) > 0
            OR strpos(translate(lower(concat_ws(' ', u.name, u.organization, c.name)), 'áéíóúüñ', 'aeiouun'), ${normalized}) > 0
          )
        ORDER BY u."createdAt" DESC LIMIT 6`);

      for (const user of users) {
        suggestions.push({
          id: `user-${user.id}`,
          label: user.name,
          subtitle: user.organization ? `${user.email} · ${user.organization}` : user.email,
          kind: "user",
          value: user.name,
        });
      }
      for (const role of ROLE_OPTIONS) {
        if (searchMatchesAll([role.label, role.value], q)) {
          suggestions.push({
            id: `role-${role.value}`,
            label: role.label,
            subtitle: "Rol",
            kind: "role",
            value: role.label,
            filterKey: "role",
            filterValue: role.value,
          });
        }
      }
    } else if (scope === "admin_media" && actor) {
      const ownerFilter =
        actor.role === "ADMIN" ? Prisma.empty : Prisma.sql`AND m."ownerId" = ${actor.id}`;
      const assets = await prisma.$queryRaw<{ id: string; alt: string | null; filename: string }[]>(
        Prisma.sql`
          SELECT m.id, m.alt, coalesce(regexp_replace(m."objectKey", '^.*/', ''), m.id) AS filename
          FROM "MediaAsset" m
          WHERE strpos(translate(lower(concat_ws(' ', m.alt, regexp_replace(m."objectKey", '^.*/', ''))), 'áéíóúüñ', 'aeiouun'), ${normalized}) > 0
            ${ownerFilter}
          ORDER BY m."createdAt" DESC LIMIT 6`,
      );
      for (const asset of assets) {
        const label = asset.alt?.trim() || asset.filename;
        suggestions.push({
          id: `media-${asset.id}`,
          label,
          subtitle: asset.alt?.trim() ? asset.filename : "Imagen",
          kind: "media",
          value: label,
        });
      }
      for (const t of MEDIA_TYPE_OPTIONS) {
        if (searchMatchesAll([t.label, t.value], q)) {
          suggestions.push({
            id: `type-${t.value}`,
            label: t.label,
            subtitle: "Formato",
            kind: "keyword",
            value: t.label,
            filterKey: "type",
            filterValue: t.value,
          });
        }
      }
    }

    const response = apiData(dedupe(suggestions, 10));
    response.headers.set(
      "Cache-Control",
      isPrivate ? "private, no-store" : "public, max-age=30, stale-while-revalidate=60",
    );
    return response;
  } catch {
    return apiError("No se pudieron cargar las sugerencias.", 500);
  }
}

export type { SearchScope };
