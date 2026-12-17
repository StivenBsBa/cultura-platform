import { accountError } from "@/lib/api/admin-users";
import { currentActor } from "@/lib/auth/session";
import { apiData, apiError, apiTooManyRequests, apiValidationError } from "@/lib/api/response";
import { rateLimit } from "@/lib/cache/redis";
import { userService } from "@/lib/services/user.service";
import { forcedPasswordChangeSchema } from "@/lib/validations/user.schema";

export async function POST(request: Request) {
  const actor = await currentActor({ allowPasswordChange: true });
  if (!actor) return apiError("Unauthorized", 401);
  const rate = await rateLimit(`password-change:${actor.id}`, 10, 900);
  if (!rate.allowed) return apiTooManyRequests("Too many requests", rate.retryAfter);
  const parsed = forcedPasswordChangeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return apiValidationError(
      "La nueva contraseña debe tener al menos 8 caracteres.",
      parsed.error.issues,
    );
  try {
    await userService.changeForcedPassword(actor.id, parsed.data.password);
    return apiData({ changed: true });
  } catch (error) {
    if (error instanceof Error && error.message === "FORBIDDEN")
      return apiError("No hay un cambio de contraseña pendiente.", 403);
    return accountError(error);
  }
}
