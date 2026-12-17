import { assertContentVersion, publicationChange } from "./content-publication";
import { ContentStatus, Prisma } from "@/generated/prisma/client";
import { canCreateContent, type Actor } from "@/lib/permissions";
import { placeRepository } from "@/lib/repositories/place.repository";
import { richTextForStorage } from "@/lib/content/rich-text-media";
import {
  assertCategoryScope,
  assertContentMediaAccess,
  assertCoverAccess,
} from "@/lib/services/content-media-access";
import { slugify } from "@/lib/utils/slug";
import type { z } from "zod";
import type {
  placeCreateSchema,
  placeQuerySchema,
  placeUpdateSchema,
} from "@/lib/validations/place.schema";

type PlaceCreate = z.infer<typeof placeCreateSchema>;
type PlaceUpdate = z.infer<typeof placeUpdateSchema>;
type PlaceQuery = z.infer<typeof placeQuerySchema>;
export const placeService = {
  list: (query: PlaceQuery) => placeRepository.page(query, { status: ContentStatus.PUBLISHED }),
  managed(actor: Actor, query: PlaceQuery, status?: ContentStatus) {
    if (!canCreateContent(actor)) throw new Error("FORBIDDEN");
    return placeRepository.page(query, {
      status,
      authorId: actor.role === "ADMIN" ? undefined : actor.id,
    });
  },
  findById: (id: string) => placeRepository.findById(id),
  findBySlug: (slug: string) => placeRepository.findBySlug(slug),
  findPublicById: (id: string) => placeRepository.findPublishedById(id),
  findPublicBySlug: (slug: string) => placeRepository.findPublishedBySlug(slug),
  nearby: (lat: number, lng: number, radius: number) =>
    placeRepository.findNearby(lat, lng, radius),
  async nearbyDetails(lat: number, lng: number, radius: number) {
    const nearby = await placeRepository.findNearby(lat, lng, radius);
    const places = await placeRepository.findPublishedByIds(nearby.map((item) => item.id));
    const byId = new Map(places.map((place) => [place.id, place]));
    return nearby.flatMap((item) =>
      byId.get(item.id) ? [{ ...byId.get(item.id)!, distanceMeters: item.distanceMeters }] : [],
    );
  },
  async create(actor: Actor, input: PlaceCreate) {
    if (!canCreateContent(actor)) throw new Error("FORBIDDEN");
    await assertCoverAccess(actor, input.coverMediaId);
    await assertContentMediaAccess(actor, input.content);
    await assertCategoryScope(input.categoryIds, "PLACE");
    const initialStatus = input.status ?? ContentStatus.DRAFT;
    if (initialStatus === "ARCHIVED") throw new Error("FORBIDDEN");
    return placeRepository.create(
      {
        name: input.name,
        slug:
          input.slug ||
          `${slugify(input.name).slice(0, 165).replace(/-+$/, "") || "lugar"}-${Date.now().toString(36)}`,
        summary: input.summary,
        content:
          input.content == null
            ? Prisma.JsonNull
            : (richTextForStorage(input.content) as Prisma.InputJsonValue),
        coverMedia: input.coverMediaId ? { connect: { id: input.coverMediaId } } : undefined,
        address: input.address,
        ...(input.openingHours !== undefined ? { openingHours: input.openingHours } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.website !== undefined ? { website: input.website } : {}),
        author: { connect: { id: actor.id } },
        city: { connect: { id: input.cityId } },
        categories: {
          create: input.categoryIds.map((categoryId) => ({
            category: { connect: { id: categoryId } },
          })),
        },
        status: initialStatus,
      },
      input.lat,
      input.lng,
    );
  },
  async update(actor: Actor, id: string, input: PlaceUpdate, version?: string | null) {
    const place = await placeRepository.findById(id);
    if (!place) throw new Error("NOT_FOUND");
    const { fields, transition } = publicationChange(actor, place, input.status, version);
    await assertCoverAccess(actor, input.coverMediaId);
    await assertContentMediaAccess(actor, input.content);
    await assertCategoryScope(input.categoryIds, "PLACE");

    const { lat, lng, categoryIds, cityId, coverMediaId, content, ...rest } = input;
    const data: Prisma.PlaceUpdateInput = {
      ...rest,
      ...fields,
      ...(content !== undefined
        ? {
            content:
              content === null
                ? Prisma.JsonNull
                : (richTextForStorage(content) as Prisma.InputJsonValue),
          }
        : {}),
      ...(cityId !== undefined ? { city: { connect: { id: cityId } } } : {}),
      ...(coverMediaId !== undefined
        ? {
            coverMedia: coverMediaId ? { connect: { id: coverMediaId } } : { disconnect: true },
          }
        : {}),
      ...(categoryIds !== undefined
        ? {
            categories: {
              deleteMany: {},
              create: categoryIds.map((categoryId) => ({
                category: { connect: { id: categoryId } },
              })),
            },
          }
        : {}),
    };
    return placeRepository.update(
      id,
      data,
      place.updatedAt,
      transition,
      lat !== undefined && lng !== undefined ? { lat, lng } : undefined,
    );
  },
  async delete(actor: Actor, id: string, version?: string | null) {
    const place = await placeRepository.findById(id);
    if (!place) throw new Error("NOT_FOUND");
    assertContentVersion(actor, place, version);
    await placeRepository.delete(id, place.updatedAt);
  },
};
