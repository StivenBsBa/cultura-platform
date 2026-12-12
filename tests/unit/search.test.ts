import { describe, expect, it } from "vitest";
import { normalizeSearchText, searchMatches, searchVariants } from "@/lib/utils/search";

describe("búsquedas normalizadas", () => {
  it("omite tildes, mayúsculas y signos", () => {
    expect(normalizeSearchText(" ¡MÚSICA! ")).toBe("musica");
    expect(searchMatches("Música", "musica")).toBe(true);
  });

  it("genera variantes con tildes para coincidencias en repositorios", () => {
    expect(searchVariants("musica")).toContain("música");
    expect(searchVariants("medellin")).toContain("medellín");
  });
});
