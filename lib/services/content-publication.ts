import type { ContentStatus } from "@/generated/prisma/client";
import { canManageContent, canTransitionContent, type Actor } from "@/lib/permissions";

type Item = { authorId: string; status: ContentStatus; withdrawnByAdmin: boolean; updatedAt: Date };
export function assertContentVersion(actor: Actor, item: Item, version?: string | null) {
  if (!canManageContent(actor, item.authorId)) throw new Error("FORBIDDEN");
  if (version != null && version !== '"' + item.updatedAt.toISOString() + '"')
    throw new Error("STALE_CONTENT");
}
export function publicationChange(
  actor: Actor,
  item: Item,
  status?: ContentStatus,
  version?: string | null,
) {
  assertContentVersion(actor, item, version);
  if (!status || item.status === status) return {};
  if (!canTransitionContent(actor, item, status)) throw new Error("FORBIDDEN");
  const withdrawnByAdmin =
    status === "ARCHIVED" && actor.role === "ADMIN" && actor.id !== item.authorId;
  return {
    fields: { status, withdrawnByAdmin },
    transition: {
      actorId: actor.id,
      previousStatus: item.status,
      nextStatus: status,
      withdrawnByAdmin,
    },
  };
}
