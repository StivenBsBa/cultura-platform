import type { MetadataRoute } from "next";
import { ContentStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.AUTH_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  const now = new Date();
  const staticEntries: MetadataRoute.Sitemap = [
    "",
    "/eventos",
    "/lugares",
    "/categorias",
    "/acerca",
    "/privacidad",
    "/terminos",
  ].map((path) => ({
    url: `${base}${path}`,
    lastModified: now,
  }));

  try {
    const [events, places, categories] = await Promise.all([
      prisma.event.findMany({
        where: { status: ContentStatus.PUBLISHED, occurrences: { some: {} } },
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 1000,
      }),
      prisma.place.findMany({
        where: { status: ContentStatus.PUBLISHED },
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 1000,
      }),
      prisma.category.findMany({
        select: { slug: true, updatedAt: true },
        orderBy: { slug: "asc" },
        take: 500,
      }),
    ]);

    return [
      ...staticEntries,
      ...categories.map((item) => ({
        url: `${base}/categorias/${item.slug}`,
        lastModified: item.updatedAt,
      })),
      ...events.map((item) => ({
        url: `${base}/eventos/${item.slug}`,
        lastModified: item.updatedAt,
      })),
      ...places.map((item) => ({
        url: `${base}/lugares/${item.slug}`,
        lastModified: item.updatedAt,
      })),
    ];
  } catch {
    return staticEntries;
  }
}
