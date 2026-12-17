// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ProfileOverview } from "@/components/profile/profile-overview";
import { canCreateContent, canManageUsers } from "@/lib/permissions";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/perfil",
  useRouter: () => ({ refresh: vi.fn() }),
}));

it("ADMIN conserva la navegación con contadores en cero y separa sus datos de la gestión global", () => {
  const actor = { id: "qa-profile", role: "ADMIN" as const };
  const date = "2026-01-01T12:00:00Z";
  render(
    <DashboardShell role={actor.role}>
      <ProfileOverview
        user={{
          ...actor,
          name: "QA Admin",
          email: "qa@example.test",
          image: null,
          createdAt: date,
          updatedAt: date,
        }}
        permissions={{
          create: canCreateContent(actor),
          manage: canManageUsers(actor),
        }}
        summary={{
          events: 1,
          places: 2,
          published: 3,
          favorites: 4,
          users: 0,
          categories: 0,
          media: 0,
        }}
      />
    </DashboardShell>,
  );
  const personal = within(screen.getByRole("region", { name: "Mi actividad" }));
  expect(personal.getAllByRole("link")).toHaveLength(1);
  expect(personal.getByRole("link").getAttribute("href")).toBe("/dashboard/favoritos");
  const admin = within(screen.getByRole("region", { name: "Administración" }));
  const nav = within(screen.getByRole("navigation"));
  const paths = (links: HTMLElement[]) => links.map((link) => link.getAttribute("href"));
  const management = ["usuarios", "categorias", "media"].map(
    (path) => "/dashboard/gestion/" + path,
  );
  expect(paths(admin.getAllByRole("link"))).toEqual(management);
  expect(paths(nav.getAllByRole("link"))).toEqual([
    "/dashboard/perfil",
    "/dashboard/favoritos",
    "/dashboard/gestion/eventos",
    "/dashboard/gestion/lugares",
    ...management,
  ]);
});
