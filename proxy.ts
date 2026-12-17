import { NextRequest, NextResponse } from "next/server";
import { clientIp, apiTooManyRequests, apiError } from "@/lib/api/response";
import { rateLimit } from "@/lib/cache/redis";

function endpoint(value: string) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol)) throw Error("Invalid HTTP origin");
  return url.origin;
}
function sourcePolicy(nonce: string) {
  const storage = endpoint(process.env.S3_PUBLIC_ENDPOINT || "http://localhost:9000");
  const maps = endpoint(process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org");
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    `img-src 'self' blob: data: ${maps}`,
    `connect-src 'self' ${storage} ${maps} https://tiles.openfreemap.org${dev ? " ws:" : ""}`,
    "worker-src 'self' blob:",
  ].join("; ");
}

export async function proxy(request: NextRequest) {
  const origin = endpoint(
    process.env.NEXTAUTH_URL || process.env.AUTH_URL || "http://localhost:3000",
  );
  const path = request.nextUrl.pathname;
  const api = path.startsWith("/api/");
  const headers = new Headers(request.headers);
  let policy = "";
  if (path.startsWith("/api/v1/")) {
    const write = !["HEAD", "GET", "OPTIONS"].includes(request.method);
    if (write) {
      const source = request.headers.get("origin");
      const local = origin === "http://localhost:3000" && source === "http://127.0.0.1:3000";
      if (
        (source !== null && source !== origin && !local) ||
        request.headers.get("sec-fetch-site") === "cross-site"
      )
        return apiError("Forbidden", 403);
      if (headers.has("transfer-encoding") && !headers.has("content-length"))
        return apiError("Length required", 411);
      if (Number(headers.get("content-length")) > 1048576)
        return apiError("Payload too large", 413);
      if (
        (Number(headers.get("content-length")) > 0 ||
          headers.has("transfer-encoding") ||
          headers.has("content-type")) &&
        headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json"
      )
        return apiError("Expected JSON", 415);
    }
    const admin = path.startsWith("/api/v1/admin/");
    const quota = await rateLimit(
      `api:${admin ? "admin" : "public"}:${clientIp(request)}`,
      admin ? 300 : 900,
      60,
    );
    if (!quota.allowed) return apiTooManyRequests("Too many requests", quota.retryAfter);
  }
  if (!api) {
    policy = sourcePolicy(Buffer.from(crypto.randomUUID()).toString("base64"));
    headers.set("Content-Security-Policy", policy);
  }
  const response = NextResponse.next({ request: { headers } });
  if (policy) response.headers.set("Content-Security-Policy", policy);
  if (origin.startsWith("https:"))
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
  if (api && path !== "/api/v1/uploads/object")
    response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|maplibre/|icon.svg).*)"],
};
