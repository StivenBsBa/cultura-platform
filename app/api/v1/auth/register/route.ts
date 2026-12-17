import { NextRequest } from "next/server";
import { apiData, apiTooManyRequests, apiValidationError, clientIp } from "@/lib/api/response";
import { rateLimit } from "@/lib/cache/redis";
import { userService } from "@/lib/services/user.service";
import { registerSchema } from "@/lib/validations/user.schema";
import { serviceError } from "@/lib/api/handler";

export async function POST(request: NextRequest) {
  const ip = clientIp(request);
  const rate = await rateLimit(`register:${ip}`, 5, 3600);
  if (!rate.allowed) return apiTooManyRequests("Too many attempts", rate.retryAfter);
  const parsed = registerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return apiValidationError("Revisa los campos de registro.", parsed.error.issues);
  try {
    await userService.register(parsed.data);
  } catch (error) {
    if (!(error instanceof Error && error.message === "EMAIL_EXISTS")) return serviceError(error);
  }
  return apiData({ submitted: true }, 201);
}
