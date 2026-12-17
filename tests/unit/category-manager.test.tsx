// @vitest-environment jsdom
import { fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CategoryManager } from "@/components/admin/category-manager";
import { categorySchema } from "@/lib/validations/category.schema";

const category = {
  id: "qa",
  name: "Música",
  description: "",
  scope: "BOTH" as const,
  slug: "musica",
  createdAt: "2026-01-01",
  _count: { events: 1, places: 2 },
};
afterEach(() => vi.unstubAllGlobals());
it("normaliza espacios y acentos sin admitir nombres vacíos o enlaces inválidos", () => {
  expect(categorySchema.parse({ name: "  Música   local  " }).name).toBe("Música local");
  for (const name of [" ", "!@", "x", "x".repeat(81)])
    expect(categorySchema.safeParse({ name }).success).toBe(false);
  expect(categorySchema.safeParse({ name: "Arte", slug: "a a" }).success).toBe(false);
});
it("busca sin tildes y protege las categorías usadas", () => {
  render(<CategoryManager initial={[category]} />);
  expect(screen.queryByRole("button", { name: /Eliminar/ })).toBeNull();
  const search = screen.getByRole("searchbox");
  fireEvent.change(search, { target: { value: "teatro" } });
  expect(screen.getByText(/No hay coincidencias/)).toBeTruthy();
  fireEvent.change(search, { target: { value: "musica" } });
  expect(within(screen.getByRole("table")).getByText("Música")).toBeTruthy();
});
it("conserva el borrador tras un error de red y permite reintentar", async () => {
  const request = vi
    .fn()
    .mockRejectedValueOnce(new TypeError())
    .mockResolvedValueOnce(Response.json({ data: category }));
  vi.stubGlobal("fetch", request);
  render(<CategoryManager initial={[]} />);
  fireEvent.click(screen.getByRole("button", { name: "Nueva categoría" }));
  const dialog = within(screen.getByRole("dialog"));
  const name = dialog.getByRole("textbox", { name: /Nombre/ });
  fireEvent.change(name, { target: { value: "Música" } });
  fireEvent.click(dialog.getByRole("button", { name: "Guardar" }));
  await dialog.findByText(/No se pudo conectar/);
  expect((name as HTMLInputElement).value).toBe("Música");
  fireEvent.click(dialog.getByRole("button", { name: "Guardar" }));
  await screen.findByText("Categoría creada.");
  const cells = within(screen.getAllByRole("row")[1]).getAllByRole("cell");
  expect(cells[2].textContent).toBe("1");
  expect(cells[3].textContent).toBe("2");
});
it("exige confirmar la eliminación y permite cancelar", async () => {
  const request = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", request);
  render(<CategoryManager initial={[{ ...category, _count: { events: 0, places: 0 } }]} />);
  fireEvent.click(screen.getByRole("button", { name: "Eliminar Música" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Eliminar Música" }));
  fireEvent.click(screen.getByRole("button", { name: "Sí, eliminar" }));
  await waitFor(() => expect(screen.queryByRole("table")).toBeNull());
  expect(request).toHaveBeenCalledWith("/api/v1/admin/categories/qa", { method: "DELETE" });
});
