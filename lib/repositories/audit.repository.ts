import type { Prisma } from "@/generated/prisma/client";
export type Transition = {
  actorId: string;
  previousStatus: string;
  nextStatus: string;
  withdrawnByAdmin: boolean;
};
export async function recordTransition(
  tx: Prisma.TransactionClient,
  entity: "PLACE" | "EVENT",
  entityId: string,
  transition?: Transition,
) {
  if (!transition) return;
  const { actorId, ...metadata } = transition;
  await tx.auditLog.createMany({
    data: [{ actorId, action: "CONTENT_STATUS_CHANGED", entity, entityId, metadata }],
  });
}

// A conditional write may lose a race after the service read the resource.
export function staleWrite(error: unknown): never {
  if (error && typeof error === "object" && "code" in error && error.code === "P2025")
    throw new Error("STALE_CONTENT");
  throw error;
}
