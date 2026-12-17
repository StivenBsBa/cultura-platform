import { ContentStatus } from "@/generated/prisma/client";
import { favoriteRepository } from "@/lib/repositories/favorite.repository";

export const favoriteService = {
  has: favoriteRepository.has,
  listIds: (userId: string) => favoriteRepository.listIds(userId),
  async list(userId: string) {
    const [events, places] = await favoriteRepository.list(userId);
    const sanitizedEvents = events.map((row) => ({
      ...row,
      event:
        row.event.place?.status === ContentStatus.PUBLISHED
          ? row.event
          : { ...row.event, place: undefined },
    }));
    return [sanitizedEvents, places] as const;
  },
  async add(userId: string, type: "event" | "place", targetId: string) {
    const published =
      type === "event"
        ? await favoriteRepository.isPublishedEvent(targetId)
        : await favoriteRepository.isPublishedPlace(targetId);
    if (!published) throw new Error("NOT_FOUND");
    return type === "event"
      ? favoriteRepository.addEvent(userId, targetId)
      : favoriteRepository.addPlace(userId, targetId);
  },
  remove: (userId: string, type: "event" | "place", targetId: string) =>
    type === "event"
      ? favoriteRepository.removeEvent(userId, targetId)
      : favoriteRepository.removePlace(userId, targetId),
};
