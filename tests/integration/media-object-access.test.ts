import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { mediaRepository, getObject } = vi.hoisted(() => ({
  mediaRepository: {
    isPubliclyReferenced: vi.fn(),
    findById: vi.fn(),
    findByObjectKey: vi.fn().mockResolvedValue(null),
    findByLegacyKey: vi.fn().mockResolvedValue(null),
  },
  getObject: vi.fn(),
}));

vi.mock("@/lib/repositories/media.repository", () => ({ mediaRepository }));
vi.mock("@/lib/storage/s3", () => ({ getObject }));
vi.mock("@/lib/auth/session", () => ({ currentActor: vi.fn() }));
import { currentActor } from "@/lib/auth/session";

import { GET } from "@/app/api/v1/uploads/object/route";

describe("GET /api/v1/uploads/object", () => {
  it("no expone una key válida que no esté registrada como MediaAsset", async () => {
    const key =
      "events/clx123456789012345678901/unattached/7e0c4924-5e98-4bd7-9a0a-973843ce5db1.webp";
    const response = await GET(
      new NextRequest(`http://test/api/v1/uploads/object?key=${encodeURIComponent(key)}`),
    );

    expect(response.status).toBe(404);
    expect(getObject).not.toHaveBeenCalled();
  });
});

describe("Cache privada y autorización", () => {
  const asset = {
    id: "clx123456789012345678901",
    objectKey: "events/owner/unattached/123.png",
    size: 123,
    ownerId: "owner",
    deletionState: "ACTIVE",
  };
  const url = "http://test/api/v1/uploads/object?id=" + asset.id;
  const read = (tag = "", preview = false) =>
    GET(
      new NextRequest(url + (preview ? "&preview=1" : ""), { headers: { "If-None-Match": tag } }),
    );
  const owner = { id: "owner", role: "CREATOR" as const };
  const body = {
    transformToWebStream: () =>
      new ReadableStream({
        start(c) {
          c.close();
        },
      }),
  };
  it("no almacena originales de propietario ni de ADMIN y no acepta sus validadores", async () => {
    mediaRepository.findById.mockResolvedValue(asset);
    getObject.mockResolvedValue({ ContentType: "image/png", Body: body });
    for (const actor of [owner, { id: "admin", role: "ADMIN" as const }]) {
      vi.mocked(currentActor).mockResolvedValue(actor);
      const response = await read('W/"' + asset.id + '-123-orig"');
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(response.headers.has("etag")).toBe(false);
    }
  });
  it("revalida referencias antes de 304 tras logout, cambio de propietario, retirada o eliminación", async () => {
    mediaRepository.findById.mockResolvedValue(asset);
    getObject.mockResolvedValue({ ContentType: "image/png", Body: body });
    vi.mocked(currentActor).mockResolvedValue(null);
    mediaRepository.isPubliclyReferenced.mockResolvedValue(true);
    const response = await read();
    expect(response.headers.get("cache-control")).toBe("private, no-cache");
    const tag = response.headers.get("etag")!;
    expect(tag).toBeTruthy();
    expect((await read(tag)).status).toBe(304);
    expect((await read(tag, true)).status).toBe(404);
    expect((await read(tag.replace("orig", "p480"))).status).toBe(200);
    getObject.mockClear();
    mediaRepository.isPubliclyReferenced.mockResolvedValue(false);
    for (const actor of [null, { id: "peer", role: "CREATOR" as const }, owner]) {
      vi.mocked(currentActor).mockResolvedValue(actor);
      mediaRepository.findById.mockResolvedValue({ ...asset, ownerId: "other" });
      const denied = await read(tag);
      expect(denied.status).toBe(404);
      expect(denied.headers.has("etag")).toBe(false);
    }
    mediaRepository.findById.mockResolvedValue({ ...asset, deletionState: "DELETING" });
    expect((await read(tag)).status).toBe(404);
    expect(getObject).not.toHaveBeenCalled();
  });
});
