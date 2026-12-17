import type { NextRequest } from "next/server";
import { currentActor } from "@/lib/auth/session";
import { apiData, apiError } from "@/lib/api/response";
import { serviceError } from "@/lib/api/handler";
import { canCreateContent, canManageUsers } from "@/lib/permissions";
import { mediaRepository } from "@/lib/repositories/media.repository";
import { paginationSchema } from "@/lib/validations/common";

export async function GET(request: NextRequest) {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canCreateContent(actor)) return apiError("Forbidden", 403);
  const parsed = paginationSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return apiError("Invalid query", 422);
  const { page, pageSize } = parsed.data;
  try {
    const rows = await mediaRepository.coverOptions(
      canManageUsers(actor) ? undefined : actor.id,
      (page - 1) * pageSize,
      pageSize + 1,
    );
    return apiData({ items: rows.slice(0, pageSize), hasNext: rows.length > pageSize });
  } catch (error) {
    return serviceError(error);
  }
}
