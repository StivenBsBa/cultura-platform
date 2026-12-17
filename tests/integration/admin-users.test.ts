import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { currentActor } from "@/lib/auth/session";
import { changeAccount, listAccounts } from "@/lib/repositories/admin-users.repository";
import { GET, PATCH, DELETE } from "@/app/api/v1/admin/users/route";
import { POST } from "@/app/api/v1/admin/users/password/route";
import { userService } from "@/lib/services/user.service";

vi.mock("@/lib/auth/session", () => ({ currentActor: vi.fn() }));
vi.mock("@/lib/repositories/admin-users.repository", () => ({
  changeAccount: vi.fn(),
  listAccounts: vi.fn(),
}));
vi.mock("@/lib/services/user.service", () => ({ userService: { resetPassword: vi.fn() } }));
const base = "http://localhost:3000/api/v1/admin/users";
const userId = "c123456789012345678901234";
const request = (body: object) =>
  new NextRequest(base, { method: "PATCH", body: JSON.stringify(body) });
describe("API de cuentas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(currentActor).mockResolvedValue({ role: "ADMIN", id: "admin" });
  });
  it.each(["USER", "CREATOR"] as const)("bloquea todas las operaciones de %s", async (role) => {
    vi.mocked(currentActor).mockResolvedValue({ role, id: userId });
    for (const handler of [GET, PATCH, DELETE, POST])
      expect((await handler(request({ userId }))).status).toBe(403);
    expect(listAccounts).not.toHaveBeenCalled();
    expect(changeAccount).not.toHaveBeenCalled();
    expect(userService.resetPassword).not.toHaveBeenCalled();
  });
  it("no lista cuentas anónimamente", async () => {
    vi.mocked(currentActor).mockResolvedValue(null);
    expect((await GET(new NextRequest(base))).status).toBe(401);
  });
  it.each([
    {},
    { name: "  " },
    { email: "incorrecto" },
    { role: "ADMIN" },
    { passwordHash: "invalido" },
    { mustChangePassword: false },
    { confirmDemotion: true },
  ])("rechaza payload %j", async (data) => {
    expect((await PATCH(request({ userId, ...data }))).status).toBe(422);
    expect(changeAccount).not.toHaveBeenCalled();
  });
  it.each([
    ["P2002", 409],
    ["P2003", 409],
    ["P2025", 409],
    ["P1001", 500],
  ] as const)("clasifica %s sin filtrar detalles", async (code, status) => {
    vi.mocked(changeAccount).mockRejectedValueOnce({ code, message: "detalle interno" });
    const response = await PATCH(request({ userId, name: "María" }));
    expect(response.status).toBe(status);
    expect(await response.text()).not.toMatch(/detalle interno|ADMIN|passwordHash/);
  });
  it("conserva el correo literal al buscar y valida paginación", async () => {
    vi.mocked(listAccounts).mockResolvedValue({ users: [], page: 1, pages: 1, total: 0 });
    expect(
      (
        await GET(
          new NextRequest(base + "?search=QA%2Btest_8%40example.test&role=CREATOR&sort=name"),
        )
      ).status,
    ).toBe(200);
    expect(listAccounts).toHaveBeenCalledWith(
      "admin",
      expect.objectContaining({ search: "QA+test_8@example.test", role: "CREATOR", sort: "name" }),
    );
    expect((await GET(new NextRequest(base + "?page=0"))).status).toBe(422);
  });
});
