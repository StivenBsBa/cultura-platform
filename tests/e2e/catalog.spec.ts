import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";

test("la portada enlaza el catálogo y permite quitar filtros sin resultados", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Ver agenda" }).click();
  await expect(page).toHaveURL(/\/eventos$/);
  await expect(page.getByRole("combobox", { name: "Periodo" })).toContainText("Próximos");
  await page.getByRole("searchbox", { name: "Buscar eventos" }).fill(randomUUID());
  await page.getByRole("button", { name: "Filtrar" }).click();
  await expect(page.getByText("No hay eventos que coincidan con los filtros.")).toBeVisible();
  await page.getByRole("link", { name: "Limpiar filtros" }).click();
  await expect(page).toHaveURL(/\/eventos$/);
});

test("registro e inicio de sesión desde una ficha guardan el favorito sin perder el contexto", async ({
  page,
}) => {
  test.skip(process.env.E2E_WRITE_TEST_DATA !== "1", "Crea una cuenta de prueba.");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const first = page.getByRole("article").first();
  await expect(first.getByRole("heading")).toBeVisible();
  await first.getByRole("link").click();
  await expect(page).toHaveURL(/\/(eventos|lugares)\//);
  const url = page.url();
  const save = page.getByRole("button", { name: "Guardar en favoritos" });
  await save.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Iniciar sesión");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(save).toBeFocused();
  await save.click();
  await dialog.getByRole("button", { name: "Registrarse" }).click();
  const email = process.env.E2E_CATALOG_EMAIL ?? `qa-${randomUUID()}@example.test`;
  const password = "Test-" + randomUUID();
  await dialog.getByLabel("Nombre", { exact: true }).fill("Visitante de prueba");
  await dialog.getByLabel("Correo electrónico").fill(email);
  await dialog.getByLabel("Contraseña", { exact: true }).fill(password);
  await dialog.getByLabel("Confirmar contraseña").fill(password);
  await dialog.getByRole("button", { name: "Registrarme" }).click();
  await expect(dialog.getByRole("status")).toContainText("Solicitud recibida");
  await expect(dialog.getByLabel("Correo electrónico")).toHaveValue(email);
  await dialog.getByLabel("Contraseña", { exact: true }).fill(password);
  await dialog.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(url);
  const remove = page.getByRole("button", { name: "Quitar de favoritos" });
  await expect(remove).toBeVisible();
  await page.reload();
  await remove.click();
  await expect(save).toBeVisible();
});
