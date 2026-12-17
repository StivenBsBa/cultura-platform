import { NextRequest } from "next/server";
import { z } from "zod";
import { currentActor } from "@/lib/auth/session";
import { canCreateContent } from "@/lib/permissions";
import { serviceError } from "@/lib/api/handler";
import { apiData, apiError, apiValidationError } from "@/lib/api/response";
import { placeService } from "@/lib/services/place.service";
import { placeRepository } from "@/lib/repositories/place.repository";
import { placeUpdateSchema } from "@/lib/validations/place.schema";
const paramsSchema = z.object({ id: z.string().cuid() });
export async function GET(_: NextRequest, context: { params: Promise<{ id: string }> }) {
  const id = paramsSchema.safeParse(await context.params);
  if (!id.success) return apiError("Invalid id", 422);
  const place = await placeService.findPublicById(id.data.id);
  if (!place) return apiError("Not found", 404);
  const point = await placeRepository.coordinates(place.id);
  return apiData({
    ...place,
    ...(point ? { latitude: point.latitude, longitude: point.longitude } : {}),
  });
}
export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canCreateContent(actor)) return apiError("Forbidden", 403);
  const id = paramsSchema.safeParse(await context.params);
  const data = placeUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!id.success) return apiValidationError("Identificador inválido.", id.error.issues);
  if (!data.success) return apiValidationError("Revisa los campos del lugar.", data.error.issues);
  try {
    return apiData(
      await placeService.update(actor, id.data.id, data.data, request.headers.get("if-match")),
    );
  } catch (error) {
    return serviceError(error);
  }
}
export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canCreateContent(actor)) return apiError("Forbidden", 403);
  const id = paramsSchema.safeParse(await context.params);
  if (!id.success) return apiError("Invalid id", 422);
  try {
    await placeService.delete(actor, id.data.id, request.headers.get("if-match"));
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2003")
      return apiError("Este lugar tiene eventos asociados. Reasígnalos antes de eliminarlo.", 409);
    return serviceError(error);
  }
}
