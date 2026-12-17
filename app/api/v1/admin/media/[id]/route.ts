import { referenceDetails } from "@/lib/repositories/media-library";
import { NextRequest } from "next/server";
import { z } from "zod";
import { currentActor } from "@/lib/auth/session";
import { canCreateContent } from "@/lib/permissions";
import { apiData, apiError, apiValidationError } from "@/lib/api/response";
import { mediaRepository } from "@/lib/repositories/media.repository";
import {
  deleteObjectWithBackup,
  restoreObject,
  removeDeletionBackup,
  StorageUnavailableError,
} from "@/lib/storage/s3";
const schema = z.object({ id: z.string().cuid() });

const updateSchema = z.object({ alt: z.string().trim().max(180).nullable() }).strict();

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canCreateContent(actor)) return apiError("Forbidden", 403);
  const id = schema.safeParse(await context.params);
  const data = updateSchema.safeParse(await request.json().catch(() => null));
  if (!id.success) return apiValidationError("Identificador inválido.", id.error.issues);
  if (!data.success) return apiValidationError("Revisa la descripción.", data.error.issues);
  try {
    return apiData(
      await mediaRepository.updateAlt(
        id.data.id,
        data.data.alt || null,
        actor.role === "ADMIN" ? undefined : actor.id,
      ),
    );
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return apiError("Not found", 404);
    return apiError("No se pudo editar la descripción.", 500);
  }
}

export async function DELETE(_: NextRequest, context: { params: Promise<{ id: string }> }) {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canCreateContent(actor)) return apiError("Forbidden", 403);
  const parsed = schema.safeParse(await context.params);
  if (!parsed.success) return apiError("Invalid id", 422);
  let claim: Awaited<ReturnType<typeof mediaRepository.claimDeletion>>;
  try {
    claim = await mediaRepository.claimDeletion(
      parsed.data.id,
      actor.role === "ADMIN" ? undefined : actor.id,
    );
  } catch {
    console.error("Media claim failed", { mediaId: parsed.data.id });
    return apiError("Unable to delete media", 500);
  }
  if (claim.kind === "missing") return apiError("Not found", 404);
  if (claim.kind === "busy") return apiError("Media deletion already in progress", 409);
  if (claim.kind === "referenced") {
    const usage = claim.usage;
    const references = [
      usage.avatars && `${usage.avatars} avatar(es)`,
      usage.eventCovers && `${usage.eventCovers} portada(s) de evento`,
      usage.placeCovers && `${usage.placeCovers} portada(s) de lugar`,
      usage.eventContent && `${usage.eventContent} contenido(s) de evento`,
      usage.placeContent && `${usage.placeContent} contenido(s) de lugar`,
    ].filter(Boolean);
    return apiError(`La imagen está en uso: ${references.join(", ")}.`, 409);
  }
  const media = claim.media;
  const key =
    media.objectKey ??
    (media.url.includes("?key=") ? decodeURIComponent(media.url.split("?key=")[1]) : media.url);
  const stored = /^[a-z]+\/[a-z0-9]+\/[a-z0-9_-]+\/[a-f0-9-]+\.(jpg|png|webp)$/i.test(key);
  let backupKey: string | null = null;
  try {
    if (stored) backupKey = await deleteObjectWithBackup(key, media.id);
  } catch (error) {
    if (error instanceof StorageUnavailableError && error.phase === "read") {
      try {
        await mediaRepository.releaseDeletion(media.id);
      } catch {
        console.error("CRITICAL: media deletion claim release failed", {
          mediaId: media.id,
        });
      }
    }
    if (error instanceof StorageUnavailableError)
      return apiError("Almacenamiento temporalmente no disponible.", 503);
    console.error("Media deletion failed", { mediaId: media.id });
    return apiError("Unable to delete media", 500);
  }
  try {
    await mediaRepository.removeClaimed(media.id);
    if (backupKey) {
      try {
        await removeDeletionBackup(backupKey);
      } catch {
        console.error("CRITICAL: media deletion backup cleanup failed", {
          mediaId: media.id,
        });
      }
    }
    return new Response(null, { status: 204 });
  } catch {
    if (stored && backupKey) {
      try {
        await restoreObject(key, backupKey);
        await mediaRepository.releaseDeletion(media.id);
      } catch {
        console.error("CRITICAL: media object restore failed", { mediaId: media.id });
      }
    }
    console.error("Media deletion failed", { mediaId: media.id });
    return apiError("Unable to delete media", 500);
  }
}

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canCreateContent(actor)) return apiError("Forbidden", 403);
  const id = schema.safeParse(await context.params);
  if (!id.success) return apiError("Identificador inválido.", 422);
  const offset = z.coerce
    .number()
    .int()
    .min(0)
    .max(10000000)
    .catch(0)
    .parse(request.nextUrl.searchParams.get("offset"));
  const result = await referenceDetails(actor, id.data.id, offset);
  return result ? apiData(result) : apiError("Not found", 404);
}
