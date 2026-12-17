import { afterEach, it, expect, vi } from "vitest";
const { client, transaction } = vi.hoisted(() => {
  const transaction = {
    incr: vi.fn().mockReturnThis(),
    expire: vi.fn().mockReturnThis(),
    ttl: vi.fn().mockReturnThis(),
    exec: vi.fn(),
  };
  const client = { on: vi.fn(), isOpen: true, isReady: true, multi: vi.fn(() => transaction) };
  return { client, transaction };
});
vi.mock("redis", () => ({ createClient: () => client }));
import { rateLimit, resetMemoryRateLimitForTests } from "@/lib/cache/redis";
afterEach(() => {
  vi.unstubAllEnvs();
  resetMemoryRateLimitForTests();
});
it("ejecuta un contador atómico y conserva los intentos locales al recuperar Redis", async () => {
  vi.stubEnv("REDIS_URL", "redis://test.invalid");
  transaction.exec
    .mockRejectedValueOnce(new Error("unavailable"))
    .mockResolvedValueOnce([1, 1, 60])
    .mockResolvedValueOnce([2, 0, 57]);
  expect((await rateLimit("account", 2, 60)).allowed).toBe(true);
  expect((await rateLimit("account", 2, 60)).allowed).toBe(true);
  expect(await rateLimit("account", 2, 60)).toEqual({ allowed: false, retryAfter: 57 });
  expect(client.multi).toHaveBeenCalledTimes(3);
  expect(transaction.expire).toHaveBeenCalledWith("rate-limit:account", 60, "NX");
});
