import { describe, expect, it, vi } from "vitest";
import {
  provisionInitialAdmin,
  requireMigratorUrl,
  validateAdminInput,
} from "@/scripts/create-admin.mjs";

describe("create-admin: aprovisionamiento manual del primer ADMIN", () => {
  it("exige el rol cultura_migrator en MIGRATION_DATABASE_URL", () => {
    expect(() => requireMigratorUrl("")).toThrow(/obligatoria/i);
    expect(() =>
      requireMigratorUrl("postgresql://cultura_runtime:secret@localhost:5432/cultura_platform"),
    ).toThrow(/cultura_migrator/i);
    expect(() =>
      requireMigratorUrl("postgresql://cultura:secret@localhost:5432/cultura_platform"),
    ).toThrow(/cultura_migrator/i);
    expect(
      requireMigratorUrl("postgresql://cultura_migrator:secret@localhost:5432/cultura_platform"),
    ).toContain("cultura_migrator");
  });

  it("rechaza contraseñas débiles, correos inválidos o nombres vacíos", () => {
    expect(() =>
      validateAdminInput({ name: "A", email: "admin@cultura.org", password: "StrongPassword1!" }),
    ).toThrow(/nombre/i);
    expect(() =>
      validateAdminInput({
        name: "Admin Cultura",
        email: "no-es-correo",
        password: "StrongPassword1!",
      }),
    ).toThrow(/correo/i);
    expect(() =>
      validateAdminInput({
        name: "Admin Cultura",
        email: "admin@cultura.org",
        password: "corta",
      }),
    ).toThrow(/12 y 128/i);
    expect(() =>
      validateAdminInput({
        name: "Admin Cultura",
        email: "admin@cultura.org",
        password: "solominusculas123",
      }),
    ).toThrow(/mayúsculas/i);
  });

  it("crea el primer ADMIN y registra auditoría cuando no existe ningún ADMIN", async () => {
    const queries: string[] = [];
    const client = {
      query: vi.fn(async (sql: string) => {
        queries.push(sql);
        if (sql.includes("WHERE role = 'ADMIN'")) return { rowCount: 0, rows: [] };
        if (sql.includes("WHERE lower(email)")) return { rowCount: 0, rows: [] };
        return { rowCount: 1, rows: [] };
      }),
    };
    const fakeHash = vi.fn(async () => "$argon2id$mock-hash");

    const created = await provisionInitialAdmin(
      client,
      {
        name: "  Admin Principal  ",
        email: "ADMIN@Cultura.org ",
        password: "SecurePassword2026!",
      },
      fakeHash,
    );

    expect(created.role).toBe("ADMIN");
    expect(created.email).toBe("admin@cultura.org");
    expect(created.name).toBe("Admin Principal");
    expect(fakeHash).toHaveBeenCalledWith("SecurePassword2026!");
    expect(queries.some((q) => q.includes('INSERT INTO "User"'))).toBe(true);
    expect(queries.some((q) => q.includes('INSERT INTO "AuditLog"'))).toBe(true);
    expect(queries.at(-1)).toBe("COMMIT");
  });

  it("bloquea la ejecución si ya existe un ADMIN registrado", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql.includes("WHERE role = 'ADMIN'")) return { rowCount: 1, rows: [{ id: "adm-1" }] };
        return { rowCount: 0, rows: [] };
      }),
    };

    await expect(
      provisionInitialAdmin(
        client,
        {
          name: "Segundo Admin",
          email: "otro@cultura.org",
          password: "SecurePassword2026!",
        },
        vi.fn(),
      ),
    ).rejects.toThrow(/ya existe un administrador/i);
    expect(client.query).toHaveBeenCalledWith("ROLLBACK");
  });

  it("no permite elevar un usuario existente mediante el mismo correo", async () => {
    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql.includes("WHERE role = 'ADMIN'")) return { rowCount: 0, rows: [] };
        if (sql.includes("WHERE lower(email)")) return { rowCount: 1, rows: [{ id: "usr-1" }] };
        return { rowCount: 0, rows: [] };
      }),
    };

    await expect(
      provisionInitialAdmin(
        client,
        {
          name: "Usuario Normal",
          email: "user@cultura.org",
          password: "SecurePassword2026!",
        },
        vi.fn(),
      ),
    ).rejects.toThrow(/no eleva usuarios existentes/i);
    expect(client.query).toHaveBeenCalledWith("ROLLBACK");
  });
});
