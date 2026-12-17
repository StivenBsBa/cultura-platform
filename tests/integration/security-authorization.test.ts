import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { currentActor, rateLimit } = vi.hoisted(() => ({
  currentActor: vi.fn(),
  rateLimit: vi.fn().mockResolvedValue({ allowed: true, retryAfter: 0 }),
}));

vi.mock("@/lib/auth/session", () => ({ currentActor }));
vi.mock("@/lib/cache/redis", () => ({ rateLimit }));
vi.mock("@/lib/services/event.service", () => ({ eventService: { create: vi.fn() } }));
vi.mock("@/lib/services/place.service", () => ({ placeService: { create: vi.fn() } }));
vi.mock("@/lib/repositories/media.repository", () => ({ mediaRepository: {} }));
vi.mock("@/lib/storage/upload.service", () => ({
  ALLOWED_IMAGE_TYPES: ["image/jpeg", "image/png", "image/webp"],
  MAX_IMAGE_SIZE: 5 * 1024 * 1024,
  inspectUploadedImage: vi.fn(),
  verifyUploadedObject: vi.fn(),
}));

import { POST as createEvent } from "@/app/api/v1/events/route";
import { POST as createPlace } from "@/app/api/v1/places/route";
import { POST as completeUpload } from "@/app/api/v1/uploads/complete/route";

describe("API authorization and strict validation regressions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rateLimit.mockResolvedValue({ allowed: true, retryAfter: 0 });
  });

  it("USER recibe 403 (no 422 ni consumo de cuota) en POST /events y POST /places incluso con body inválido", async () => {
    currentActor.mockResolvedValue({ id: "clxuser000000000000000001", role: "USER" });

    const evRes = await createEvent(
      new NextRequest("http://test/api/v1/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ invalid: true }),
      }),
    );
    expect(evRes.status).toBe(403);

    const plRes = await createPlace(
      new NextRequest("http://test/api/v1/places", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ invalid: true }),
      }),
    );
    expect(plRes.status).toBe(403);
    expect(rateLimit).not.toHaveBeenCalled();
  });

  it("uploads/complete devuelve 403 ante objectKey de otro propietario y 422 ante campos extra", async () => {
    currentActor.mockResolvedValue({ id: "clxcreator000000000000001", role: "CREATOR" });

    const foreign = await completeUpload(
      new NextRequest("http://test/api/v1/uploads/complete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          objectKey:
            "events/clxother00000000000000002/unattached/7e0c4924-5e98-4bd7-9a0a-973843ce5db1.webp",
        }),
      }),
    );
    expect(foreign.status).toBe(403);

    const extraField = await completeUpload(
      new NextRequest("http://test/api/v1/uploads/complete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          objectKey:
            "events/clxcreator000000000000001/unattached/7e0c4924-5e98-4bd7-9a0a-973843ce5db1.webp",
          ownerId: "clxhacker0000000000000000",
        }),
      }),
    );
    expect(extraField.status).toBe(422);
  });
});
