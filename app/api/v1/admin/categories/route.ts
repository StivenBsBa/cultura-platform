import { NextRequest } from "next/server";
import { serviceError } from "@/lib/api/handler";
import { currentActor } from "@/lib/auth/session";
import { canManageUsers } from "@/lib/permissions";
import { apiData, apiError } from "@/lib/api/response";
import { categorySchema } from "@/lib/validations/category.schema";
import { categoryService } from "@/lib/services/category.service";
export async function GET() {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canManageUsers(actor)) return apiError("Forbidden", 403);
  const data = await categoryService.listAdmin();
  return apiData(data);
}
export async function POST(request: NextRequest) {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canManageUsers(actor)) return apiError("Forbidden", 403);
  const parsed = categorySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("Invalid category", 422);
  try {
    return apiData(await categoryService.create(parsed.data), 201);
  } catch (error) {
    return serviceError(error);
  }
}
