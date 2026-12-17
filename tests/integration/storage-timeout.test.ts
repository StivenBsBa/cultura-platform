import { afterEach, describe, expect, it, vi } from "vitest";
import { createServer, type Socket } from "node:net";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function storageAt(endpoint: string) {
  vi.stubEnv("S3_ENDPOINT", endpoint);
  vi.stubEnv("S3_RUNTIME_ACCESS_KEY_ID", "test-access");
  vi.stubEnv("S3_RUNTIME_SECRET_ACCESS_KEY", "test-secret");
  vi.stubEnv("S3_OPERATION_TIMEOUT_MS", "700");
  vi.stubEnv("S3_CONNECTION_TIMEOUT_MS", "150");
  vi.stubEnv("S3_RESPONSE_TIMEOUT_MS", "250");
  vi.stubEnv("S3_MAX_ATTEMPTS", "1");
  vi.resetModules();
  return import("@/lib/storage/s3");
}

describe("deleteObjectWithBackup S3 budget", () => {
  it("termina cuando el endpoint rechaza la conexion", async () => {
    const server = createServer();
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    const port = (server.address() as { port: number }).port;
    await new Promise<void>((resolve) => server.close(() => resolve()));
    const { deleteObjectWithBackup, StorageUnavailableError } = await storageAt(
      `http://127.0.0.1:${port}`,
    );
    const started = Date.now();
    await expect(
      deleteObjectWithBackup("users/test/unattached/test.png", "testmedia"),
    ).rejects.toBeInstanceOf(StorageUnavailableError);
    expect(Date.now() - started).toBeLessThan(1200);
  });

  it("cancela una respuesta que nunca llega", async () => {
    const sockets = new Set<Socket>();
    const server = createServer((socket) => {
      sockets.add(socket);
      socket.on("close", () => sockets.delete(socket));
    });
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    try {
      const port = (server.address() as { port: number }).port;
      const { deleteObjectWithBackup, StorageUnavailableError } = await storageAt(
        `http://127.0.0.1:${port}`,
      );
      const started = Date.now();
      await expect(
        deleteObjectWithBackup("users/test/unattached/test.png", "testmedia"),
      ).rejects.toBeInstanceOf(StorageUnavailableError);
      expect(Date.now() - started).toBeLessThan(1200);
    } finally {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
