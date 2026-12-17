import { assertContentVersion, publicationChange } from "./content-publication";
import { ContentStatus, Prisma } from "@/generated/prisma/client";
import { canCreateContent, type Actor } from "@/lib/permissions";
import { eventRepository } from "@/lib/repositories/event.repository";
import { richTextForStorage } from "@/lib/content/rich-text-media";
import {
  assertCategoryScope,
  assertContentMediaAccess,
  assertCoverAccess,
} from "@/lib/services/content-media-access";
import { slugify } from "@/lib/utils/slug";
import type { z } from "zod";
import { eventWindow } from "@/lib/utils/event-time";
import type {
  eventCreateSchema,
  eventQuerySchema,
  eventUpdateSchema,
} from "@/lib/validations/event.schema";

type EventCreate = z.infer<typeof eventCreateSchema>;
type EventUpdate = z.infer<typeof eventUpdateSchema>;
type EventQuery = z.infer<typeof eventQuerySchema>;
// La publicación del evento no concede acceso a un lugar retirado del catálogo
// ni expone enlaces privados de transmisión a visitantes anónimos.
function publicEvent(
  event: NonNullable<Awaited<ReturnType<typeof eventRepository.findPublishedById>>>,
  authenticated = false,
) {
  const sanitized =
    event.virtualUrlPrivate && !authenticated ? { ...event, virtualUrl: null } : event;
  if (!sanitized.place) return sanitized;
  return sanitized.place.status === ContentStatus.PUBLISHED
    ? sanitized
    : { ...sanitized, place: undefined, placeId: undefined };
}
export const eventService = {
  async list(query: EventQuery, authenticated = false) {
    const now = new Date();
    const result = await eventRepository.page(query, eventWindow(query, now), {
      status: ContentStatus.PUBLISHED,
    });
    return {
      ...result,
      data: result.data.map((item) => ({
        ...publicEvent(item, authenticated),
        sessionId: item.sessionId,
      })),
    };
  },
  managed(actor: Actor, query: EventQuery, status?: ContentStatus) {
    if (!canCreateContent(actor)) throw new Error("FORBIDDEN");
    return eventRepository.page(query, eventWindow(query, new Date()), {
      status,
      authorId: actor.role === "ADMIN" ? undefined : actor.id,
    });
  },
  findById: (id: string) => eventRepository.findById(id),
  findBySlug: (slug: string) => eventRepository.findBySlug(slug),
  async findPublicById(id: string, authenticated = false) {
    const event = await eventRepository.findPublishedById(id);
    return event ? publicEvent(event, authenticated) : null;
  },
  async findPublicBySlug(slug: string, authenticated = false) {
    const event = await eventRepository.findPublishedBySlug(slug);
    return event ? publicEvent(event, authenticated) : null;
  },
  async create(actor: Actor, input: EventCreate) {
    if (!canCreateContent(actor)) throw new Error("FORBIDDEN");
    const initialStatus = input.status ?? ContentStatus.DRAFT;
    if (initialStatus === "ARCHIVED") throw new Error("FORBIDDEN");
    if (input.occurrences.some((o) => o.id)) throw new Error("INVALID_OCCURRENCE");
    const slug =
      input.slug ||
      `${slugify(input.name).slice(0, 165).replace(/-+$/, "") || "evento"}-${Date.now().toString(36)}`;
    await assertCoverAccess(actor, input.coverMediaId);
    await assertContentMediaAccess(actor, input.content);
    await assertCategoryScope(input.categoryIds, "EVENT");
    return eventRepository.create({
      name: input.name,
      slug,
      summary: input.summary,
      content:
        input.content == null
          ? Prisma.JsonNull
          : (richTextForStorage(input.content) as Prisma.InputJsonValue),
      coverMedia: input.coverMediaId ? { connect: { id: input.coverMediaId } } : undefined,
      price: new Prisma.Decimal(input.price),
      capacity: input.capacity,
      ...(input.modality !== undefined ? { modality: input.modality } : {}),
      ...(input.registrationUrl !== undefined ? { registrationUrl: input.registrationUrl } : {}),
      ...(input.virtualUrl !== undefined ? { virtualUrl: input.virtualUrl } : {}),
      ...(input.virtualUrlPrivate !== undefined
        ? { virtualUrlPrivate: input.virtualUrlPrivate }
        : {}),
      ...(input.audience !== undefined ? { audience: input.audience } : {}),
      author: { connect: { id: actor.id } },
      ...(input.placeId
        ? { place: { connect: { id: input.placeId, status: ContentStatus.PUBLISHED } } }
        : {}),
      categories: {
        create: input.categoryIds.map((categoryId) => ({
          category: { connect: { id: categoryId } },
        })),
      },
      occurrences: {
        create: input.occurrences.map(({ id: _, ...occurrence }) => ({
          ...occurrence,
          status: initialStatus,
        })),
      },
      status: initialStatus,
    });
  },
  async update(actor: Actor, id: string, input: EventUpdate, version?: string | null) {
    const event = await eventRepository.findById(id);
    if (!event) throw new Error("NOT_FOUND");
    const { fields, transition } = publicationChange(actor, event, input.status, version);
    await assertCoverAccess(actor, input.coverMediaId);
    await assertContentMediaAccess(actor, input.content);
    await assertCategoryScope(input.categoryIds, "EVENT");

    const data: Prisma.EventUpdateInput = {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.slug !== undefined ? { slug: input.slug } : {}),
      ...(input.summary !== undefined ? { summary: input.summary } : {}),
      ...(input.content !== undefined
        ? {
            content:
              input.content === null
                ? Prisma.JsonNull
                : (richTextForStorage(input.content) as Prisma.InputJsonValue),
          }
        : {}),
      ...(input.price !== undefined ? { price: new Prisma.Decimal(input.price) } : {}),
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.modality !== undefined ? { modality: input.modality } : {}),
      ...(input.registrationUrl !== undefined ? { registrationUrl: input.registrationUrl } : {}),
      ...(input.virtualUrl !== undefined ? { virtualUrl: input.virtualUrl } : {}),
      ...(input.virtualUrlPrivate !== undefined
        ? { virtualUrlPrivate: input.virtualUrlPrivate }
        : {}),
      ...(input.audience !== undefined ? { audience: input.audience } : {}),
      ...(input.placeId !== undefined && input.placeId !== event.placeId
        ? {
            place: input.placeId
              ? { connect: { id: input.placeId, status: ContentStatus.PUBLISHED } }
              : { disconnect: true },
          }
        : {}),
      ...fields,
      ...(input.coverMediaId !== undefined
        ? {
            coverMedia: input.coverMediaId
              ? { connect: { id: input.coverMediaId } }
              : { disconnect: true },
          }
        : {}),
      ...(input.categoryIds !== undefined
        ? {
            categories: {
              deleteMany: {},
              create: input.categoryIds.map((categoryId) => ({
                category: { connect: { id: categoryId } },
              })),
            },
          }
        : {}),
      ...(input.occurrences !== undefined
        ? occurrenceUpdates(event.occurrences, input.occurrences, input.status ?? event.status)
        : input.status !== undefined
          ? { occurrences: { updateMany: { where: {}, data: { status: input.status } } } }
          : {}),
    };
    return eventRepository.update(id, data, event.updatedAt, transition);
  },
  async delete(actor: Actor, id: string, version?: string | null) {
    const event = await eventRepository.findById(id);
    if (!event) throw new Error("NOT_FOUND");
    assertContentVersion(actor, event, version);
    await eventRepository.delete(id, event.updatedAt);
  },
};

function occurrenceUpdates(
  existing: Array<{ id: string }>,
  incoming: Array<{
    id?: string;
    startsAt: Date;
    endsAt: Date;
    timezone: string;
  }>,
  status: ContentStatus,
): Prisma.EventUpdateInput {
  const existingIds = new Set(existing.map(({ id }) => id));
  const retainedIds = incoming.flatMap(({ id }) => (id ? [id] : []));
  if (retainedIds.some((id) => !existingIds.has(id))) throw new Error("INVALID_OCCURRENCE");
  return {
    occurrences: {
      deleteMany: retainedIds.length ? { id: { notIn: retainedIds } } : {},
      update: incoming
        .filter((occurrence): occurrence is typeof occurrence & { id: string } =>
          Boolean(occurrence.id),
        )
        .map(({ id, ...occurrence }) => ({ where: { id }, data: { ...occurrence, status } })),
      create: incoming
        .filter((occurrence) => !occurrence.id)
        .map(({ id: _, ...occurrence }) => ({ ...occurrence, status })),
    },
  };
}
