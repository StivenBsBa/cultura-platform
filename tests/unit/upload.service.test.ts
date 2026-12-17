import { describe, expect, it, vi } from "vitest";

const { createPresignedPut } = vi.hoisted(() => ({
  createPresignedPut: vi.fn().mockResolvedValue("http://rustfs.test/upload"),
}));
vi.mock("@/lib/storage/s3", () => ({
  createPresignedPut,
  objectExists: vi.fn(),
  getObjectBytes: vi.fn(),
}));

import { createUpload, MAX_IMAGE_SIZE, readImageMetadata } from "@/lib/storage/upload.service";

const ownerId = "clx123456789012345678901";

describe("createUpload", () => {
  it("crea una key aislada por propietario y extensión válida", async () => {
    const result = await createUpload({
      ownerId,
      kind: "EVENT",
      mimeType: "image/webp",
      size: 1024,
      filename: "portada.webp",
    });

    expect(result.objectKey).toMatch(new RegExp(`^events/${ownerId}/unattached/.+\\.webp$`));
    expect(result.uploadUrl).toBe("http://rustfs.test/upload");
    expect(createPresignedPut).toHaveBeenCalledWith(result.objectKey, "image/webp", 1024);
  });

  it("rechaza formatos y tamaños no permitidos", async () => {
    await expect(
      createUpload({
        ownerId,
        kind: "EVENT",
        mimeType: "image/gif",
        size: 1024,
        filename: "portada.gif",
      }),
    ).rejects.toThrow("INVALID_FORMAT");
    await expect(
      createUpload({
        ownerId,
        kind: "EVENT",
        mimeType: "image/png",
        size: MAX_IMAGE_SIZE + 1,
        filename: "portada.png",
      }),
    ).rejects.toThrow("INVALID_SIZE");
  });

  it("rechaza cabeceras truncadas aunque declaren dimensiones", async () => {
    const bytes = new Uint8Array(24);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    new DataView(bytes.buffer).setUint32(16, 640);
    new DataView(bytes.buffer).setUint32(20, 480);
    await expect(readImageMetadata("image/png", bytes)).rejects.toThrow();
  });
  it.each(["jpeg", "png", "webp"] as const)(
    "comprueba contenido y dimensiones %s",
    async (format) => {
      const sharp = (await import("sharp")).default;
      const bytes = await sharp({
        create: { width: 48, height: 32, channels: 3, background: "green" },
      })
        .toFormat(format)
        .toBuffer();
      await expect(readImageMetadata("image/" + format, bytes)).resolves.toEqual({
        width: 48,
        height: 32,
      });
      await expect(
        readImageMetadata(format === "png" ? "image/jpeg" : "image/png", bytes),
      ).rejects.toThrow();
    },
  );
});
