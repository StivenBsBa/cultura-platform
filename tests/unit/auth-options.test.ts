import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findAuthByEmail: vi.fn(),
  findSessionById: vi.fn(),
  verifyPassword: vi.fn(),
}));

vi.mock("@/lib/repositories/user.repository", () => ({
  userRepository: mocks,
}));
vi.mock("@/lib/auth/password", () => ({ verifyPassword: mocks.verifyPassword }));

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
