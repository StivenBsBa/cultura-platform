import type { ContentStatus, Role } from "@/generated/prisma/client";

export type Actor = { id: string; role: Role };
type Content = { authorId: string; status: ContentStatus; withdrawnByAdmin: boolean };
export type ContentAction = "EDIT" | "DELETE" | "PUBLISH" | "ARCHIVE" | "WITHDRAW";
export const canCreateContent = (actor: Actor) =>
  actor.role === "CREATOR" || actor.role === "ADMIN";
export const canManageUsers = (actor: Actor) => actor.role === "ADMIN";
export const canManageContent = (actor: Actor, authorId: string) =>
  actor.role === "ADMIN" || (actor.role === "CREATOR" && actor.id === authorId);

export function canTransitionContent(actor: Actor, item: Content, next: ContentStatus) {
  if (!canManageContent(actor, item.authorId)) return false;
  if (item.withdrawnByAdmin && actor.role !== "ADMIN") return next === "ARCHIVED";
  if (next === "ARCHIVED") return item.status !== "DRAFT";
  // An administrator removing somebody else's publication must use withdrawal.
  if (next === "DRAFT" && actor.id !== item.authorId && item.status === "PUBLISHED") return false;
  return next === "PUBLISHED" || next === "DRAFT";
}

export function contentActionsFor(actor: Actor, item: Content): ContentAction[] {
  if (!canManageContent(actor, item.authorId)) return [];
  const actions: ContentAction[] = ["EDIT", "DELETE"];
  if (item.status !== "PUBLISHED" && canTransitionContent(actor, item, "PUBLISHED"))
    actions.push("PUBLISH");
  if (item.status === "PUBLISHED")
    actions.push(actor.id === item.authorId ? "ARCHIVE" : "WITHDRAW");
  return actions;
}
