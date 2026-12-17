import { isIP } from "node:net";
import { NextRequest, NextResponse } from "next/server";

export const apiError = (message: string, status: number, headers?: HeadersInit) =>
  NextResponse.json({ error: { message } }, { status, headers });
export const apiTooManyRequests = (message: string, retryAfter: number) =>
  apiError(
    message,
    429,
    retryAfter > 0 ? { "Retry-After": String(Math.ceil(retryAfter)) } : undefined,
  );
function parseTrustedProxyCount(): number {
  const raw = process.env.TRUSTED_PROXY_COUNT?.trim();
  if (!raw || !/^[1-9]\d*$/.test(raw)) return 0;
  const count = Number(raw);
  return Number.isSafeInteger(count) ? count : 0;
}

export function clientIp(request: Pick<NextRequest, "headers">): string {
  const count = parseTrustedProxyCount();
  if (!count) return "local";
  const hops = request.headers.get("x-forwarded-for")?.split(",");
  if (!hops || hops.length < count) return "local";
  const candidate = hops[hops.length - count].trim();
  if (isIP(candidate) === 4) return candidate;
  if (isIP(candidate) === 6 && !candidate.includes("%"))
    return new URL("http://[" + candidate + "]/").hostname.slice(1, -1);
  return "local";
}
export const apiValidationError = (
  message: string,
  issues: readonly { path: PropertyKey[]; message: string }[],
) =>
  NextResponse.json(
    {
      error: {
        message,
        fields: Object.fromEntries(
          issues.map((issue) => [String(issue.path[0] ?? "form"), issue.message]),
        ),
      },
    },
    { status: 422 },
  );
export const apiData = <T>(data: T, status = 200) => NextResponse.json({ data }, { status });
export const apiList = <T>(data: T[], page: number, pageSize: number, total: number) =>
  NextResponse.json({
    data,
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  });
