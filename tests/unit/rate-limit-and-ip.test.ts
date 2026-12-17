import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { clientIp } from "@/lib/api/response";
import { rateLimit, resetMemoryRateLimitForTests } from "@/lib/cache/redis";

describe("clientIp trusted proxy handling", () => {
  const originalTrusted = process.env.TRUSTED_PROXY_COUNT;

  afterEach(() => {
    if (originalTrusted === undefined) delete process.env.TRUSTED_PROXY_COUNT;
    else process.env.TRUSTED_PROXY_COUNT = originalTrusted;
  });

  it("ignora X-Forwarded-For cuando TRUSTED_PROXY_COUNT no está configurado o es 0", () => {
    delete process.env.TRUSTED_PROXY_COUNT;
    const req = new NextRequest("http://localhost:3000/api/v1/events", {
      headers: { "x-forwarded-for": "1.2.3.4, 5.6.7.8", "x-real-ip": "9.9.9.9" },
    });
    expect(clientIp(req)).toBe("local");

    process.env.TRUSTED_PROXY_COUNT = "0";
    expect(clientIp(req)).toBe("local");
  });

  it("descarta cadenas insuficientes, saltos inválidos y configuración ambigua", () => {
    for (const [count, chain] of [
      ["2", "203.0.113.10"],
      ["1", "invalid"],
      ["1x", "203.0.113.10"],
      ["1", "203.0.113.10,"],
    ]) {
      process.env.TRUSTED_PROXY_COUNT = count;
      const headers = new Headers({ "x-forwarded-for": chain, "x-real-ip": "203.0.113.1" });
      expect(clientIp({ headers })).toBe("local");
    }
  });
  it("normaliza la representación IPv6", () => {
    process.env.TRUSTED_PROXY_COUNT = "1";
    expect(clientIp({ headers: new Headers({ "x-forwarded-for": "2001:db8:0:0::1" }) })).toBe(
      "2001:db8::1",
    );
  });
  it("selecciona el hop confiable desde la derecha cuando TRUSTED_PROXY_COUNT > 0", () => {
    process.env.TRUSTED_PROXY_COUNT = "1";
    const req = new NextRequest("http://localhost:3000/api/v1/events", {
      headers: { "x-forwarded-for": "spoofed.1.2.3, 198.51.100.42" },
    });
    expect(clientIp(req)).toBe("198.51.100.42");

    process.env.TRUSTED_PROXY_COUNT = "2";
    const req2 = new NextRequest("http://localhost:3000/api/v1/events", {
      headers: { "x-forwarded-for": "spoofed, 203.0.113.10, 10.0.0.1" },
    });
    expect(clientIp(req2)).toBe("203.0.113.10");
  });
});

describe("rateLimit in-memory fallback when Redis is unavailable", () => {
  const originalRedisUrl = process.env.REDIS_URL;

  beforeEach(() => {
    delete process.env.REDIS_URL;
    resetMemoryRateLimitForTests();
  });

  afterEach(() => {
    if (originalRedisUrl === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = originalRedisUrl;
    resetMemoryRateLimitForTests();
  });

  it("rechaza claves nuevas al saturarse y recupera espacio al caducar", async () => {
    vi.useFakeTimers();
    try {
      for (let i = 0; i < 5000; i++) await rateLimit("mock:" + i, 1, 10);
      expect((await rateLimit("new", 1, 10)).allowed).toBe(false);
      expect((await rateLimit("mock:0", 1, 10)).allowed).toBe(false);
      vi.advanceTimersByTime(10001);
      expect((await rateLimit("new", 1, 10)).allowed).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
  it("limita solicitudes concurrentes dentro del proceso", async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => rateLimit("mock", 3, 60)));
    expect(results.filter((x) => x.allowed)).toHaveLength(3);
  });
  it("aplica el límite en memoria en vez de fallar abierto cuando Redis no está configurado", async () => {
    const r1 = await rateLimit("test-auth:user", 2, 60);
    const r2 = await rateLimit("test-auth:user", 2, 60);
    const r3 = await rateLimit("test-auth:user", 2, 60);

    expect(r1).toEqual({ allowed: true, retryAfter: 0 });
    expect(r2).toEqual({ allowed: true, retryAfter: 0 });
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfter).toBeGreaterThan(0);
  });
});
