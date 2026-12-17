import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const {
  mediaRepository,
  deleteObjectWithBackup,
  restoreObject,
  removeDeletionBackup,
  StorageUnavailableError,
  currentActor,
  canCreateContent,
} = vi.hoisted(() => {
  class MockStorageUnavailableError extends Error {
    constructor(readonly phase: "read" | "delete" | "restore") {
      super("Storage unavailable");
    }
  }
  return {
    mediaRepository: {
      claimDeletion: vi.fn(),
      removeClaimed: vi.fn(),
      releaseDeletion: vi.fn(),
    },
    deleteObjectWithBackup: vi.fn(),
    restoreObject: vi.fn(),
    removeDeletionBackup: vi.fn(),
    StorageUnavailableError: MockStorageUnavailableError,
    currentActor: vi.fn().mockResolvedValue({ id: "cowner0000000000000000000", role: "ADMIN" }),
    canCreateContent: vi.fn().mockReturnValue(true),
  };
});

vi.mock("@/lib/repositories/media-library", () => ({ referenceDetails: vi.fn() }));
vi.mock("@/lib/repositories/media.repository", () => ({ mediaRepository }));
vi.mock("@/lib/storage/s3", () => ({
  deleteObjectWithBackup,
  restoreObject,
  removeDeletionBackup,
  StorageUnavailableError,
}));
vi.mock("@/lib/auth/session", () => ({ currentActor }));
vi.mock("@/lib/permissions", () => ({ canCreateContent }));

import { DELETE } from "@/app/api/v1/admin/media/[id]/route";

const id = "c123456789012345678901234";
const ownerId = "c123456789012345678901235";
const key = `users/${ownerId}/unattached/550e8400-e29b-41d4-a716-446655440000.png`;
const context = { params: Promise.resolve({ id }) };
const request = new NextRequest("http://test/api/v1/admin/media/" + id);

function claim() {
  mediaRepository.claimDeletion.mockResolvedValue({
    kind: "claimed",
    media: { id, ownerId, url: "/api/v1/uploads/object?id=" + id, objectKey: key },
  });
}

afterEach(() => vi.clearAllMocks());

describe("DELETE /api/v1/admin/media/:id recovery", () => {
  it("releases the claim when RustFS is unavailable before deletion", async () => {
    claim();
    deleteObjectWithBackup.mockRejectedValue(new StorageUnavailableError("read"));

    const response = await DELETE(request, context);

    expect(response.status).toBe(503);
    expect(mediaRepository.releaseDeletion).toHaveBeenCalledWith(id);
    expect(mediaRepository.removeClaimed).not.toHaveBeenCalled();
  });

  it("keeps an ambiguous delete claim until a retry can reconcile it", async () => {
    claim();
    deleteObjectWithBackup.mockRejectedValue(new StorageUnavailableError("delete"));

    const response = await DELETE(request, context);

    expect(response.status).toBe(503);
    expect(mediaRepository.releaseDeletion).not.toHaveBeenCalled();
    expect(mediaRepository.removeClaimed).not.toHaveBeenCalled();
  });

  it("restores the object after a PostgreSQL failure and permits a retry", async () => {
    claim();
    deleteObjectWithBackup.mockResolvedValue("deletion-backups/" + id);
    mediaRepository.removeClaimed
      .mockRejectedValueOnce(new Error("database unavailable"))
      .mockResolvedValueOnce(undefined);

    const failed = await DELETE(request, context);
    expect(failed.status).toBe(500);
    expect(restoreObject).toHaveBeenCalledWith(key, "deletion-backups/" + id);
    expect(mediaRepository.releaseDeletion).toHaveBeenCalledWith(id);

    vi.clearAllMocks();
    claim();
    deleteObjectWithBackup.mockResolvedValue("deletion-backups/" + id);
    mediaRepository.removeClaimed.mockResolvedValue(undefined);
    removeDeletionBackup.mockResolvedValue(undefined);

    const recovered = await DELETE(request, context);
    expect(recovered.status).toBe(204);
    expect(removeDeletionBackup).toHaveBeenCalledWith("deletion-backups/" + id);
  });
});
