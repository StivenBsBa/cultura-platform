import {
  canCreateContent,
  canManageContent,
  canManageUsers,
  canTransitionContent,
  contentActionsFor,
} from "@/lib/permissions";
import { publicationChange } from "@/lib/services/content-publication";
const creator = { id: "a", role: "CREATOR" } as const;
const admin = { id: "b", role: "ADMIN" } as const;
const item = {
  authorId: "a",
  status: "PUBLISHED" as const,
  updatedAt: new Date(),
  withdrawnByAdmin: false,
};
describe("publicación directa", () => {
  it.each([
    { id: "a", role: "USER" as const },
    { id: "c", role: "CREATOR" as const },
  ])("deniega acceso a $role sin propiedad o permiso", (actor) => {
    expect(canManageContent(actor, item.authorId)).toBe(false);
    expect(contentActionsFor(actor, item)).toEqual([]);
    expect(() => publicationChange(actor, item, "ARCHIVED")).toThrow("FORBIDDEN");
  });
  it("reserva cuentas a ADMIN", () => {
    expect(canManageUsers(admin)).toBe(true);
    expect(canManageUsers(creator)).toBe(false);
    expect(canCreateContent({ id: "a", role: "USER" })).toBe(false);
  });
  it.each(["DRAFT", "ARCHIVED"] as const)("publica desde %s", (status) => {
    expect(canTransitionContent(creator, { ...item, status }, "PUBLISHED")).toBe(true);
  });
  it("distingue un archivo propio de una retirada administrativa", () => {
    expect(publicationChange(creator, item, "ARCHIVED").fields?.withdrawnByAdmin).toBe(false);
    expect(publicationChange(admin, item, "ARCHIVED").fields?.withdrawnByAdmin).toBe(true);
    expect(contentActionsFor(admin, item)).toContain("WITHDRAW");
    expect(contentActionsFor(creator, item)).toContain("ARCHIVE");
  });
  it.each(["DRAFT", "PUBLISHED"] as const)(
    "una retirada no permite al autor pasar a %s",
    (status) => {
      const archived = { ...item, status: "ARCHIVED" as const, withdrawnByAdmin: true };
      expect(() => publicationChange(creator, archived, status)).toThrow("FORBIDDEN");
      expect(contentActionsFor(creator, archived)).not.toContain("PUBLISH");
      expect(publicationChange(admin, archived, status).fields?.withdrawnByAdmin).toBe(false);
    },
  );
  it("bloquea una versión anterior", () =>
    expect(() => publicationChange(admin, item, "ARCHIVED", '"old"')).toThrow("STALE_CONTENT"));
});
