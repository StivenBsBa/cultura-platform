import { currentActor } from "@/lib/auth/session";
import { apiData, apiError, apiValidationError } from "@/lib/api/response";
import { isMediaUnavailable } from "@/lib/api/handler";
import { userService } from "@/lib/services/user.service";
import { profileUpdateSchema } from "@/lib/validations/user.schema";
export async function GET() {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  const user = await userService.me(actor.id);
  return user ? apiData(user) : apiError("Not found", 404);
}
export async function PATCH(request: Request) {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  const parsed = profileUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return apiValidationError("Revisa los campos del perfil.", parsed.error.issues);
  try {
    return apiData(await userService.updateProfile(actor.id, parsed.data));
  } catch (error) {
    if (isMediaUnavailable(error)) return apiError("La imagen ya no esta disponible.", 409);
    if (error instanceof Error && error.message === "INVALID_AVATAR")
      return apiError("Avatar no autorizado.", 422);
    if (error && typeof error === "object" && "code" in error && error.code === "P2003")
      return apiError("La ciudad seleccionada no es válida.", 422);
    console.error("Profile update failed");
    return apiError("Unable to update profile", 500);
  }
}
