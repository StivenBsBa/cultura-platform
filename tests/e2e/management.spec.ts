import { expect, test } from "@playwright/test";

test("navega por Mi perfil, busca usuarios y aísla la edición de imágenes", async ({ page }) => {
  const { E2E_ADMIN_EMAIL, E2E_ADMIN_PASSWORD } = process.env;
  test.skip(
    !E2E_ADMIN_EMAIL || !E2E_ADMIN_PASSWORD,
    "Requiere una cuenta administradora y dos imágenes de prueba.",
  );
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(E2E_ADMIN_EMAIL!);
  await page.getByLabel("Contraseña", { exact: true }).fill(E2E_ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard(?:\/perfil)?$/);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "Mi perfil" })).toBeVisible();
  await expect(main.getByRole("button", { name: "Editar perfil" })).toBeVisible();
  await main.getByRole("link", { name: /Usuarios/ }).click();
  await expect(main.getByRole("heading", { name: "Usuarios" })).toBeVisible();
  const next = main.getByRole("link", { name: "Siguiente" });
  if (await next.count()) {
    await next.click();
    await expect(main.getByText(/Página 2 de/)).toBeVisible();
  }
  await page.getByRole("searchbox", { name: "Buscar usuarios" }).fill("inexistente-qa-173124");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(main.getByText("No hay usuarios que coincidan con la búsqueda.")).toBeVisible();
  await main.getByRole("link", { name: "Limpiar búsqueda" }).click();
  await expect(main.getByText("Resultados (0)")).toHaveCount(0);
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Abrir menú del panel" }).click();
  await page
    .getByRole("navigation", { name: "Navegación del Dashboard móvil" })
    .getByRole("link", { name: "Imágenes" })
    .click();
  const search = main.getByRole("searchbox", { name: "Buscar imágenes" });
  await search.fill("inexistente-qa-173124");
  await main.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(main.getByText(/No hay imágenes para esta selección/)).toBeVisible();
  await main.getByRole("link", { name: "Limpiar", exact: true }).click();
  const cards = main.getByRole("button").filter({ has: page.getByRole("img") });
  await cards.first().press("Enter");
  const modal = page.getByRole("dialog");
  await modal.getByRole("button", { name: "Editar descripción" }).click();
  await modal.getByRole("textbox").fill("Texto temporal sin guardar");
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  await cards.nth(1).press("Space");
  await expect(modal.getByRole("button", { name: "Editar descripción" })).toBeVisible();
  await expect(modal.getByRole("textbox")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await main.getByRole("button", { name: "Filtros avanzados" }).click();
  await main.getByRole("checkbox", { name: "Sin descripción" }).check();
  await main.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(page).toHaveURL(/missing=1/);
  await expect(main.getByRole("status").filter({ hasText: /Resultados/ })).toBeVisible();
});
