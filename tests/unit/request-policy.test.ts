import { eventUpdateSchema } from "@/lib/validations/event.schema";
import { placeUpdateSchema } from "@/lib/validations/place.schema";
import { favoriteSchema } from "@/lib/validations/favorite.schema";
import { serviceError } from "@/lib/api/handler";
import { vi } from "vitest";
it.each([eventUpdateSchema, placeUpdateSchema])("rechaza campos reservados en PATCH", (schema) => {
  expect(schema.safeParse({ name: "Nombre válido", withdrawnByAdmin: false }).success).toBe(false);
  expect(schema.safeParse({ authorId: "c123456789012345678901234" }).success).toBe(false);
});
it("rechaza propietario indicado por cliente en favoritos", () => {
  expect(
    favoriteSchema.safeParse({
      type: "place",
      targetId: "c123456789012345678901234",
      userId: "otro",
    }).success,
  ).toBe(false);
});
it("no registra mensajes arbitrarios y clasifica documentos inválidos", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    expect(serviceError(new Error("dato privado")).status).toBe(500);
    expect(JSON.stringify(log.mock.calls)).not.toContain("dato privado");
    expect(serviceError(new Error("INVALID_RICH_TEXT")).status).toBe(422);
  } finally {
    log.mockRestore();
  }
});
