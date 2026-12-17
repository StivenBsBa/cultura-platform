import { NextRequest } from "next/server";
import { z } from "zod";
import { serviceError } from "@/lib/api/handler";
import { apiData, apiError, apiTooManyRequests } from "@/lib/api/response";
import { currentActor } from "@/lib/auth/session";
import { rateLimit } from "@/lib/cache/redis";
import { mediaRepository } from "@/lib/repositories/media.repository";
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_SIZE,
  inspectUploadedImage,
  verifyUploadedObject,
} from "@/lib/storage/upload.service";

const schema = z
  .object({
    objectKey: z
      .string()
      .regex(
        /^(users|events|places|categories)\/[a-z0-9]+\/[a-z0-9_-]+\/[a-f0-9-]+\.(jpg|png|webp)$/i,
      ),
    alt: z.string().trim().max(180).optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  const rate = await rateLimit(`upload-complete:${actor.id}`, 60, 3600);
  if (!rate.allowed) return apiTooManyRequests("Too many requests", rate.retryAfter);
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return apiError("Invalid object", 422);
  if (!input.data.objectKey.match(new RegExp(`^[a-z]+/${actor.id}/`)))
    return apiError("Forbidden", 403);
  if (actor.role === "USER" && !input.data.objectKey.startsWith("users/"))
    return apiError("Forbidden", 403);
  const object = await verifyUploadedObject(input.data.objectKey).catch(() => undefined);
  if (object === undefined) return apiError("Almacenamiento temporalmente no disponible.", 503);
  if (!object) return apiError("Object not found", 404);
  if (
    !object.ContentType ||
    !ALLOWED_IMAGE_TYPES.includes(object.ContentType as (typeof ALLOWED_IMAGE_TYPES)[number])
  )
    return apiError("Formato no permitido. Usa JPG, PNG o WebP.", 422);
  if (!object.ContentLength || object.ContentLength > MAX_IMAGE_SIZE)
    return apiError("La imagen no puede superar 5 MB.", 422);
  const existing = await mediaRepository.findByObjectKey(input.data.objectKey);
  if (existing) {
    if (existing.ownerId !== actor.id) return apiError("Invalid object", 422);
    if (existing.deletionState === "DELETING") return apiError("Eliminación en curso.", 409);
    return apiData(existing);
  }
  let dimensions: { width: number | null; height: number | null };
  try {
    dimensions = await inspectUploadedImage(input.data.objectKey, object.ContentType);
  } catch (error) {
    if (error instanceof Error && error.message === "STORAGE_UNAVAILABLE")
      return apiError("Almacenamiento temporalmente no disponible.", 503);
    return apiError("El archivo no coincide con el formato de imagen declarado.", 422);
  }
  try {
    return apiData(
      await mediaRepository.create({
        url: `/api/v1/uploads/object?key=${encodeURIComponent(input.data.objectKey)}`,
        objectKey: input.data.objectKey,
        alt: input.data.alt,
        mimeType: object.ContentType,
        size: object.ContentLength,
        width: dimensions.width,
        height: dimensions.height,
        provider: "RUSTFS",
        ownerId: actor.id,
      }),
      201,
    );
  } catch (error) {
    if ((error as { code?: string }).code !== "P2002") return serviceError(error);
    const saved = await mediaRepository.findByObjectKey(input.data.objectKey);
    if (saved?.ownerId === actor.id && saved.deletionState === "ACTIVE") return apiData(saved);
    return apiError("No se pudo confirmar la imagen.", 409);
  }
}
