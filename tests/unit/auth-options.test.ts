import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findAuthByEmail: vi.fn(),
  findSessionById: vi.fn(),
  verifyPassword: vi.fn(),
  hashPassword: vi.fn(),
  rateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/lib/repositories/user.repository", () => ({
  userRepository: mocks,
}));
vi.mock("@/lib/auth/password", () => mocks);
vi.mock("@/lib/cache/redis", () => mocks);
import { internalCallbackUrl } from "@/lib/auth/callback-url";

import { authOptions } from "@/lib/auth/options";

type CredentialsProvider = {
  options: { authorize: (credentials?: Record<string, string>) => unknown };
};

const provider = authOptions.providers.find(
  (item) => item.id === "credentials",
) as unknown as CredentialsProvider;

describe("CredentialsProvider", () => {
  beforeEach(() => vi.clearAllMocks());

  it("normaliza el correo y crea la sesión solo con una contraseña válida", async () => {
    mocks.findAuthByEmail.mockResolvedValue({
      id: "user-1",
      name: "Ana",
      email: "ana@example.com",
      role: "CREATOR",
      mustChangePassword: false,
      passwordHash: "hash",
    });
    mocks.verifyPassword.mockResolvedValue(true);

    expect(
      await provider.options.authorize({ email: " ANA@EXAMPLE.COM ", password: "password-123" }),
    ).toMatchObject({
      id: "user-1",
      email: "ana@example.com",
      role: "CREATOR",
    });
    expect(mocks.findAuthByEmail).toHaveBeenCalledWith("ana@example.com");
    expect(mocks.verifyPassword).toHaveBeenCalledWith("hash", "password-123");
  });

  it("rechaza credenciales ausentes o inválidas", async () => {
    expect(await provider.options.authorize({ email: "", password: "" })).toBeNull();
    mocks.findAuthByEmail.mockResolvedValue({ passwordHash: "hash" });
    mocks.verifyPassword.mockResolvedValue(false);
    expect(
      await provider.options.authorize({ email: "ana@example.com", password: "incorrecta" }),
    ).toBeNull();
  });
});

describe("Revocación de sesiones", () => {
  const jwt = authOptions.callbacks!.jwt!;
  const refresh = (token: import("next-auth/jwt").JWT) =>
    jwt({ token } as Parameters<typeof jwt>[0]);
  it("rechaza sesiones anteriores al control de versión", async () => {
    await expect(refresh({ sub: "u" })).rejects.toThrow("Session revoked");
  });
  it("revoca la sesión cuando ya no existe el usuario", async () => {
    mocks.findSessionById.mockResolvedValueOnce(null);
    await expect(refresh({ sub: "deleted", passwordVersion: "previous" })).rejects.toThrow(
      "Session revoked",
    );
    expect(mocks.findSessionById).toHaveBeenCalledWith("deleted");
  });
  it("recarga permisos y revoca el token después de cambiar la contraseña", async () => {
    mocks.findAuthByEmail.mockResolvedValue({ id: "u", passwordHash: "one", role: "ADMIN" });
    mocks.verifyPassword.mockResolvedValue(true);
    const user = await provider.options.authorize({ email: "u@example.test", password: "test" });
    const token = await jwt({ token: { sub: "u" }, user } as Parameters<typeof jwt>[0]);
    mocks.findSessionById.mockResolvedValue({
      passwordHash: "one",
      role: "USER",
      mustChangePassword: false,
    });
    expect(await refresh(token)).toMatchObject({ role: "USER", mustChangePassword: false });
    mocks.findSessionById.mockResolvedValue({
      passwordHash: "two",
      role: "USER",
      mustChangePassword: false,
    });
    await expect(refresh(token)).rejects.toThrow("Session revoked");
  });
});

describe("Defensas de acceso", () => {
  beforeEach(() => vi.clearAllMocks());
  const data = { email: "ana@example.com", password: "test-password" };
  it("no consulta usuarios si se agotó la cuota por cuenta", async () => {
    mocks.rateLimit
      .mockResolvedValueOnce({ allowed: true })
      .mockResolvedValueOnce({ allowed: false });
    expect(await provider.options.authorize(data)).toBeNull();
    expect(mocks.findAuthByEmail).not.toHaveBeenCalled();
    expect(mocks.rateLimit).toHaveBeenCalledWith(
      expect.stringMatching(/^login:account:[a-f0-9]{64}$/),
      20,
      60,
    );
  });
  it("consume el presupuesto de red antes de consultar una cuenta", async () => {
    mocks.rateLimit.mockResolvedValueOnce({ allowed: false });
    expect(await provider.options.authorize(data)).toBeNull();
    expect(mocks.rateLimit).toHaveBeenCalledTimes(1);
    expect(mocks.findAuthByEmail).not.toHaveBeenCalled();
  });
  it("hace trabajo Argon2 también sin una cuenta registrada", async () => {
    mocks.findAuthByEmail.mockResolvedValueOnce(null);
    expect(await provider.options.authorize(data)).toBeNull();
    expect(mocks.hashPassword).toHaveBeenCalledTimes(1);
  });
  it("no inicia Argon2 ante tipos o longitudes inválidas", async () => {
    expect(await provider.options.authorize({ ...data, password: "a".repeat(129) })).toBeNull();
    expect(await provider.options.authorize({ ...data, email: 42 as never })).toBeNull();
    expect(mocks.findAuthByEmail).not.toHaveBeenCalled();
  });
  it("conserva destinos internos y rechaza cambios de origen", async () => {
    const baseUrl = "https://app.example";
    const redirect = authOptions.callbacks!.redirect!;
    expect(await redirect({ url: "/dashboard?q=a", baseUrl })).toBe(baseUrl + "/dashboard?q=a");
    for (const url of ["//other.example", "/a/..//other.example", "https://other.example"]) {
      expect(await redirect({ url, baseUrl })).toBe(baseUrl);
      expect(internalCallbackUrl(url)).toBe("/dashboard");
    }
  });
});
