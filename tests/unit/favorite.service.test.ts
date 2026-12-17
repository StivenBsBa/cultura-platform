import { describe, expect, it, vi } from "vitest";
import { ContentStatus } from "@/generated/prisma/client";

vi.mock("@/lib/repositories/favorite.repository", () => ({
  favoriteRepository: {
    addEvent: vi.fn().mockResolvedValue({ eventId: "event" }),
    addPlace: vi.fn(),
    isPublishedEvent: vi.fn().mockResolvedValue(true),
    isPublishedPlace: vi.fn().mockResolvedValue(true),
    list: vi.fn(),
    listIds: vi.fn().mockResolvedValue({ eventIds: new Set(["e1"]), placeIds: new Set(["p1"]) }),
    removeEvent: vi.fn(),
    removePlace: vi.fn(),
  },
}));
import { favoriteService } from "@/lib/services/favorite.service";
import { favoriteRepository } from "@/lib/repositories/favorite.repository";

describe("favoriteService", () => {
  it("crea favoritos de eventos separados", async () =>
    expect(await favoriteService.add("user", "event", "event")).toEqual({ eventId: "event" }));

  it("impide favoritar un evento no publicado", async () => {
    vi.mocked(favoriteRepository.isPublishedEvent).mockResolvedValueOnce(false);

    await expect(favoriteService.add("user", "event", "private-event")).rejects.toThrow(
      "NOT_FOUND",
    );
    expect(favoriteRepository.addEvent).not.toHaveBeenCalledWith("user", "private-event");
  });

  it("impide favoritar un lugar no publicado", async () => {
    vi.mocked(favoriteRepository.isPublishedPlace).mockResolvedValueOnce(false);

    await expect(favoriteService.add("user", "place", "private-place")).rejects.toThrow(
      "NOT_FOUND",
    );
    expect(favoriteRepository.addPlace).not.toHaveBeenCalledWith("user", "private-place");
  });

  it("oculta lugares privados o retirados al listar eventos favoritos", async () => {
    vi.mocked(favoriteRepository.list).mockResolvedValueOnce([
      [
        {
          event: {
            id: "ev-1",
            name: "Concierto",
            slug: "concierto",
            place: { id: "pl-1", name: "Lugar archivado", status: ContentStatus.ARCHIVED },
          },
        },
        {
          event: {
            id: "ev-2",
            name: "Recital",
            slug: "recital",
            place: { id: "pl-2", name: "Teatro abierto", status: ContentStatus.PUBLISHED },
          },
        },
      ] as never,
      [] as never,
    ]);

    const [events] = await favoriteService.list("user");
    expect(events[0].event.place).toBeUndefined();
    expect(events[1].event.place).toMatchObject({ name: "Teatro abierto" });
  });
});
