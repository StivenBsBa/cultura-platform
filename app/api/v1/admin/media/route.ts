import { currentActor } from "@/lib/auth/session";
import { canCreateContent } from "@/lib/permissions";
import { apiList, apiError } from "@/lib/api/response";
import { libraryQuery, listLibrary, pageSize } from "@/lib/repositories/media-library";
export async function GET(request: Request) {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canCreateContent(actor)) return apiError("Forbidden", 403);
  const query = libraryQuery.parse(Object.fromEntries(new URL(request.url).searchParams));
  const { items, page, total } = await listLibrary(actor, query);
  return apiList(items, page, pageSize, total);
}
