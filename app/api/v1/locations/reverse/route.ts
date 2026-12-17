import { NextRequest } from "next/server";
import { apiData, apiError, apiTooManyRequests, clientIp } from "@/lib/api/response";
import { rateLimit } from "@/lib/cache/redis";
import { locationService } from "@/lib/services/location.service";
import { reverseLocationSchema } from "@/lib/validations/location.schema";

export async function GET(request: NextRequest) {
  const parsed = reverseLocationSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return apiError("Coordenadas inválidas", 422);
  const ip = clientIp(request);
  const rate = await rateLimit(`locations:reverse:${ip}`, 20, 60);
  if (!rate.allowed) return apiTooManyRequests("Too many requests", rate.retryAfter);
  try {
    return apiData(await locationService.reverse(parsed.data.lat, parsed.data.lng));
  } catch {
    return apiError("No fue posible obtener la dirección", 503);
  }
}
