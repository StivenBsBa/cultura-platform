import { NextRequest } from "next/server";
import { rateLimit } from "@/lib/cache/redis";
import { serviceError } from "@/lib/api/handler";
import { apiData, apiError, apiTooManyRequests, clientIp } from "@/lib/api/response";
import { locationService } from "@/lib/services/location.service";
import { locationSearchSchema } from "@/lib/validations/location.schema";

export async function GET(request: NextRequest) {
  const parsed = locationSearchSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return apiError("Consulta inválida", 422);
  const ip = clientIp(request);
  const rate = await rateLimit(`locations:${ip}`, 30, 60);
  if (!rate.allowed) return apiTooManyRequests("Too many requests", rate.retryAfter);
  try {
    return apiData(await locationService.search(parsed.data.q));
  } catch (error) {
    return serviceError(error);
  }
}
