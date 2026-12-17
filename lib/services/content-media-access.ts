import { canManageUsers, type Actor } from "@/lib/permissions";
import { extractMediaIds } from "@/lib/content/rich-text-media";
import { mediaRepository } from "@/lib/repositories/media.repository";
import { categoryRepository } from "@/lib/repositories/category.repository";

export async function assertContentMediaAccess(actor: Actor, content: unknown) {
  if (content === undefined || content === null) return;
  const ids = extractMediaIds(content);
  if (!ids.length) return;
  const media = await mediaRepository.findManyByIds(ids);
  if (
    media.length !== ids.length ||
    media.some(
      (asset) =>
        asset.deletionState !== "ACTIVE" || (asset.ownerId !== actor.id && !canManageUsers(actor)),
    )
  )
    throw new Error("INVALID_MEDIA_REFERENCE");
}

export async function assertCoverAccess(actor: Actor, mediaId?: string | null) {
  if (!mediaId) return;
  const media = await mediaRepository.findById(mediaId);
  if (
    !media ||
    media.deletionState !== "ACTIVE" ||
    (media.ownerId !== actor.id && !canManageUsers(actor))
  )
    throw new Error("FORBIDDEN");
}

export async function assertGalleryAccess(actor: Actor, mediaIds?: string[]) {
  if (!mediaIds?.length) return;
  const unique = [...new Set(mediaIds)];
  const media = await mediaRepository.findManyByIds(unique);
  if (
    media.length !== unique.length ||
    media.some(
      (asset) =>
        asset.deletionState !== "ACTIVE" || (asset.ownerId !== actor.id && !canManageUsers(actor)),
    )
  )
    throw new Error("INVALID_MEDIA_REFERENCE");
}

export async function assertCategoryScope(
  categoryIds: string[] | undefined,
  scope: "EVENT" | "PLACE",
) {
  if (!categoryIds?.length) return;
  const valid = await categoryRepository.findUsableIds(categoryIds, scope);
  if (valid.length !== new Set(categoryIds).size) throw new Error("INVALID_CATEGORY_SCOPE");
}
