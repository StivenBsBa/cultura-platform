import { redirect } from "next/navigation";
import { currentActor } from "./session";
import { canManageUsers, canCreateContent } from "@/lib/permissions";
export async function requireUser(callbackUrl = "/dashboard") {
  const actor = await currentActor();
  if (!actor) redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  return actor;
}
export async function requireAdmin() {
  const actor = await requireUser();
  if (!canManageUsers(actor)) redirect("/");
  return actor;
}
export async function requireContentManager() {
  const actor = await requireUser();
  if (!canCreateContent(actor)) redirect("/dashboard");
  return actor;
}
