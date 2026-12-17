import { expect, test } from "@playwright/test";

test.describe("Buscadores dinámicos, autocompletado y filtros inmediatos", () => {
  test("autocompletado en eventos, selección de filtros inmediatos, multitérmino y persistencia en URL", async ({
    page,
  }) => {
    await page.goto("/eventos");

    const search = page.getByRole("searchbox", { name: "Buscar eventos" });
    await search.fill("mu");
    const listbox = page.getByRole("listbox", { name: "Sugerencias de búsqueda" });
    await expect(listbox).toBeVisible();

    // Seleccionar una sugerencia con teclado o clic y comprobar actualización inmediata sin pulsar Filtrar
    const firstOption = listbox.getByRole("option").first();
    await expect(firstOption).toBeVisible();
    await firstOption.click();

    await expect.poll(() => new URL(page.url()).search).not.toBe("");

    // Activar filtro "Gratis" debe actualizar URL automáticamente sin hacer clic en Filtrar
    await page.getByLabel("Gratis").check();
    await expect.poll(() => new URL(page.url()).searchParams.get("free")).toBe("true");
    await expect(page.getByText("Entrada libre", { exact: true })).toBeVisible();

    // Recargar página conserva filtros activos
    await page.reload();
    await expect(page.getByLabel("Gratis")).toBeChecked();
    await expect(page.getByText("Entrada libre", { exact: true })).toBeVisible();

    // Quitar filtro individual
    await page.getByLabel("Quitar filtro Entrada libre").click();
    await expect.poll(() => new URL(page.url()).searchParams.get("free")).toBeNull();

    // Búsqueda sin resultados
    await search.fill("zzzz-sin-coincidencias-53");
    await expect
      .poll(() => new URL(page.url()).searchParams.get("search"))
      .toBe("zzzz-sin-coincidencias-53");
    await expect(page.getByText(/Sin eventos|No se encontraron|0 eventos/i).first()).toBeVisible();

    // Limpiar todos los filtros
    await page.getByRole("link", { name: "Limpiar filtros" }).click();
    await expect(page).toHaveURL(/\/eventos$/);
  });

  test("búsqueda multitérmino en lugares, filtros inmediatos y vista móvil 390px sin desbordamiento", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/lugares");

    const search = page.getByRole("searchbox", { name: "Buscar lugares" });
    await search.fill("museo");
    await expect(page.getByRole("listbox", { name: "Sugerencias de búsqueda" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox", { name: "Sugerencias de búsqueda" })).toHaveCount(0);

    await expect.poll(() => new URL(page.url()).searchParams.get("search")).toBe("museo");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
  });

  test("permisos y autorización en /api/v1/search/suggestions", async ({ request }) => {
    const publicRes = await request.get("/api/v1/search/suggestions?scope=events&q=mu");
    expect(publicRes.status()).toBe(200);
    const body = await publicRes.json();
    expect(Array.isArray(body.data)).toBe(true);

    for (const privateScope of ["admin_users", "admin_events", "admin_places", "admin_media"]) {
      const res = await request.get(`/api/v1/search/suggestions?scope=${privateScope}&q=a`);
      expect(res.status()).toBe(401);
    }
  });
});
