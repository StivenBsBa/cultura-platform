import { describe, expect, it } from "vitest";
import { safeLink } from "@/lib/content/rich-text-media";
import { eventQuerySchema } from "@/lib/validations/event.schema";
import { profileUpdateSchema } from "@/lib/validations/user.schema";
import { paginationSchema } from "@/lib/validations/common";

describe("security hardening validations", () => {
  it("safeLink rechaza esquemas peligrosos y protocol-relative, y conserva rutas internas y http(s)/mailto", () => {
    expect(safeLink("javascript:alert(1)")).toBeNull();
    expect(safeLink("  JAVASCRIPT:alert(1)")).toBeNull();
    expect(safeLink("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(safeLink("vbscript:msgbox(1)")).toBeNull();
    expect(safeLink("//evil.example/phish")).toBeNull();
    expect(safeLink("/\\evil.example/phish")).toBeNull();
    expect(safeLink("/eventos")).toBe("/eventos");
    expect(safeLink("https://cultura.example/evento")).toBe("https://cultura.example/evento");
    expect(safeLink("  http://cultura.example/lugar  ")).toBe("http://cultura.example/lugar");
    expect(safeLink("mailto:contacto@cultura.example")).toBe("mailto:contacto@cultura.example");
  });

  it("eventQuerySchema acota minPrice y maxPrice para evitar desbordamientos", () => {
    expect(eventQuerySchema.safeParse({ minPrice: "0", maxPrice: "50000" }).success).toBe(true);
    expect(eventQuerySchema.safeParse({ maxPrice: "1e300" }).success).toBe(false);
    expect(eventQuerySchema.safeParse({ minPrice: "100000000" }).success).toBe(false);
  });

  it("profileUpdateSchema rechaza esquemas no HTTP(S) y URLs excesivas en image", () => {
    expect(profileUpdateSchema.safeParse({ image: "javascript:alert(1)" }).success).toBe(false);
    expect(profileUpdateSchema.safeParse({ image: "ftp://example.com/a.png" }).success).toBe(false);
    expect(
      profileUpdateSchema.safeParse({ image: "https://example.com/" + "a".repeat(600) }).success,
    ).toBe(false);
    expect(
      profileUpdateSchema.safeParse({
        image: "/api/v1/uploads/object?key=users%2Fu1%2Funattached%2Fimg.webp",
      }).success,
    ).toBe(true);
  });

  it("paginationSchema rechaza propiedades inesperadas (.strict())", () => {
    expect(paginationSchema.safeParse({ page: "1", pageSize: "20" }).success).toBe(true);
    expect(paginationSchema.safeParse({ page: "1", extra: "1" }).success).toBe(false);
  });

  it("profileUpdateSchema valida campos opcionales de perfil y normaliza vacíos a null", () => {
    const valid = profileUpdateSchema.safeParse({
      bio: "Gestora cultural en Medellín",
      organization: "Casa de Cultura",
      phone: "+57 300 123 4567",
      website: "https://cultura.example",
      cityId: "",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.cityId).toBeNull();
    }
    expect(profileUpdateSchema.safeParse({ phone: "abc" }).success).toBe(false);
    expect(profileUpdateSchema.safeParse({ website: "javascript:alert(1)" }).success).toBe(false);
    expect(profileUpdateSchema.safeParse({ bio: "x".repeat(301) }).success).toBe(false);
  });
});
