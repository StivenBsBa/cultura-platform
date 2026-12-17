import { NextRequest } from "next/server";
import { z } from "zod";
import { apiData, apiValidationError, apiError, apiList } from "@/lib/api/response";
import { accountError } from "@/lib/api/admin-users";
import { currentActor } from "@/lib/auth/session";
import { canManageUsers } from "@/lib/permissions";
import { listAccounts, changeAccount } from "@/lib/repositories/admin-users.repository";
import { adminUserUpdateSchema, adminUsersQuerySchema } from "@/lib/validations/user.schema";

export async function GET(request: NextRequest) {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canManageUsers(actor)) return apiError("Forbidden", 403);
  const parsed = adminUsersQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return apiError("Filtros inválidos.", 422);
  try {
    const result = await listAccounts(actor.id, parsed.data);
    const response = apiList(result.users, result.page, parsed.data.pageSize, result.total);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    return accountError(error);
  }
}
export async function PATCH(request: NextRequest) {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canManageUsers(actor)) return apiError("Forbidden", 403);
  const parsed = adminUserUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return apiValidationError("Revisa los campos de la cuenta.", parsed.error.issues);
  const { userId, ...data } = parsed.data;
  try {
    return apiData(
      await changeAccount(
        actor.id,
        userId,
        { action: "edit", data },
        request.headers.get("if-match"),
      ),
    );
  } catch (error) {
    return accountError(error);
  }
}
export async function DELETE(request: NextRequest) {
  const actor = await currentActor();
  if (!actor) return apiError("Unauthorized", 401);
  if (!canManageUsers(actor)) return apiError("Forbidden", 403);
  const parsed = z
    .object({ userId: z.string().cuid() })
    .strict()
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError("Usuario inválido.", 422);
  try {
    await changeAccount(
      actor.id,
      parsed.data.userId,
      { action: "delete" },
      request.headers.get("if-match"),
    );
    return new Response(null, { status: 204 });
  } catch (error) {
    return accountError(error);
  }
}
