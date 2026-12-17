import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { createPresignedPut, getObjectBytes, objectExists } from "./s3";

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
export async function createUpload(input: {
  ownerId: string;
  kind: "EVENT" | "PLACE" | "USER" | "CATEGORY";
  entityId?: string;
  mimeType: string;
  size: number;
  filename: string;
}) {
  const extension = extensions[input.mimeType];
  if (
    !extension ||
    !ALLOWED_IMAGE_TYPES.includes(input.mimeType as never) ||
    !/\.(jpe?g|png|webp)$/i.test(input.filename)
  )
    throw new Error("INVALID_FORMAT");
  if (input.size < 1 || input.size > MAX_IMAGE_SIZE) throw new Error("INVALID_SIZE");
  const folder = input.kind === "CATEGORY" ? "categories" : `${input.kind.toLowerCase()}s`;
  // El propietario siempre forma parte de la key; entityId es solo contexto.
  const objectKey = `${folder}/${input.ownerId}/${input.entityId ?? "unattached"}/${randomUUID()}.${extension}`;
  return { objectKey, uploadUrl: await createPresignedPut(objectKey, input.mimeType, input.size) };
}
export const verifyUploadedObject = objectExists;

export async function readImageMetadata(mimeType: string, bytes: Uint8Array) {
  const image = sharp(bytes, { limitInputPixels: 40000000, failOn: "warning" });
  const { width, height, format } = await image.metadata();
  if (!width || !height || "image/" + format !== mimeType || !extensions[mimeType])
    throw Error("INVALID_IMAGE_SIGNATURE");
  // Header metadata alone does not guarantee a decodable image.
  await image.resize(1, 1).raw().toBuffer();
  return { width, height };
}

export async function inspectUploadedImage(key: string, mimeType: string) {
  const bytes = await getObjectBytes(key).catch(() => {
    throw new Error("STORAGE_UNAVAILABLE");
  });
  if (!bytes) throw Error("OBJECT_NOT_FOUND");
  return readImageMetadata(mimeType, bytes);
}
