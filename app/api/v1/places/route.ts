import { NextRequest } from "next/server";
import { currentActor } from "@/lib/auth/session";
import { canCreateContent } from "@/lib/permissions";
import { serviceError } from "@/lib/api/handler";
import {
  apiData,
  apiError,
  apiList,
  apiTooManyRequests,
  apiValidationError,
} from "@/lib/api/response";
import { rateLimit } from "@/lib/cache/redis";
import { placeService } from "@/lib/services/place.service";
import { placeCreateSchema, placeQuerySchema } from "@/lib/validations/place.schema";
export async function GET(request: NextRequest) {
  const params = new URLSearchParams(request.nextUrl.searchParams);
  const options = params.get("view") === "options";
  if (options) params.delete("view");
  const parsed = placeQuerySchema.safeParse(Object.fromEntries(params));
  if (!parsed.success) return apiError("Invalid query", 422);
  try {
    const query = parsed.data;
    if (query.radius && !request.nextUrl.searchParams.has("sort")) query.sort = "distance";
    const result = await placeService.list(query);
    if (options)
      return apiList(
        result.data.map(({ id, name, city }) => ({ id, name, city: { name: city.name } })),
        query.page,
        query.pageSize,
        result.total,
      );
    if (query.radius)
      return apiList(
        result.data.map(({ id, distanceMeters }) => ({ id, distanceMeters })),
        query.page,
        query.pageSize,
        result.total,
      );
    return apiList(result.data, parsed.data.page, parsed.data.pageSize, result.total);
  } catch (error) {
    return serviceError(error);
  }
}
export async function POST(request: NextRequest) {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canCreateContent(actor)) return apiError("Forbidden", 403);
  const rate = await rateLimit(`place-create:${actor.id}`, 20, 3600);
  if (!rate.allowed) return apiTooManyRequests("Too many requests", rate.retryAfter);
  const parsed = placeCreateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return apiValidationError("Revisa los campos del lugar.", parsed.error.issues);
  try {
    return apiData(await placeService.create(actor, parsed.data), 201);
  } catch (error) {
    return serviceError(error);
  }
}
