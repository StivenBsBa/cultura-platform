import { NextRequest } from "next/server";
import { vi } from "vitest";
import { proxy } from "@/proxy";
import { rateLimit } from "@/lib/cache/redis";
vi.mock("@/lib/cache/redis", () => ({ rateLimit: vi.fn().mockResolvedValue({ allowed: true }) }));
const url = "http://localhost:3000";
afterEach(() => vi.unstubAllEnvs());
it("usa un nonce por documento y no habilita HSTS en HTTP", async () => {
  vi.stubEnv("NEXTAUTH_URL", url);
  const first = await proxy(new NextRequest(url));
  const policy = first.headers.get("Content-Security-Policy");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).toContain("'nonce-");
  expect(policy).not.toContain("'unsafe-eval'");
  expect(first.headers.has("Strict-Transport-Security")).toBe(false);
  vi.stubEnv("NEXTAUTH_URL", "https://app.invalid");
  const second = await proxy(new NextRequest(url));
  expect(second.headers.get("Content-Security-Policy")).not.toEqual(policy);
  expect(second.headers.get("Strict-Transport-Security")).toContain("max-age");
});
it("aplica el origen configurado, formato y límite del cuerpo antes de ejecutar escrituras", async () => {
  vi.stubEnv("NEXTAUTH_URL", url);
  const send = (headers: Record<string, string>) =>
    proxy(
      new NextRequest(url + "/api/v1/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
      }),
    );
  expect((await send({ origin: "https://otro.invalid" })).status).toBe(403);
  expect((await send({ "sec-fetch-site": "cross-site" })).status).toBe(403);
  expect((await send({ "Content-Type": "text/plain" })).status).toBe(415);
  expect((await send({ "transfer-encoding": "chunked" })).status).toBe(411);
  expect((await send({ "content-length": "1048577" })).status).toBe(413);
  expect((await send({ origin: url })).status).toBe(200);
});
it("separa el límite de gestión y comunica la espera", async () => {
  vi.stubEnv("TRUSTED_PROXY_COUNT", "0");
  vi.mocked(rateLimit).mockResolvedValueOnce({ allowed: false, retryAfter: 7 });
  const result = await proxy(new NextRequest(url + "/api/v1/admin/users"));
  expect(rateLimit).toHaveBeenLastCalledWith("api:admin:local", 300, 60);
  expect(result.status).toBe(429);
  expect(result.headers.get("Retry-After")).toBe("7");
});
