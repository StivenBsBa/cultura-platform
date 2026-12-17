import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";

test("guarda y recupera un borrador con portada sin publicarlo", async ({ page }) => {
  const { E2E_WRITE_TEST_DATA, E2E_LOGIN_EMAIL, E2E_LOGIN_PASSWORD } = process.env;
  test.skip(
    E2E_WRITE_TEST_DATA !== "1" || !E2E_LOGIN_EMAIL || !E2E_LOGIN_PASSWORD,
    "Requiere una cuenta creadora y un catálogo de prueba.",
  );
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(E2E_LOGIN_EMAIL!);
  await page.getByLabel("Contraseña", { exact: true }).fill(E2E_LOGIN_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/perfil$/);
  await page.goto("/dashboard/gestion/eventos/nuevo");
  const name = "Taller de grabado " + randomUUID().slice(0, 8);
  const title = page.getByLabel("Nombre", { exact: true });
  await title.fill(name);
  await expect(page.getByText("Cambios sin guardar", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Abrir menú del panel" }).click();
  const dialog = page.waitForEvent("dialog");
  const click = page
    .getByRole("navigation", { name: "Navegación del Dashboard móvil" })
    .locator("a[href='/dashboard/perfil']")
    .click();
  const prompt = await dialog;
  await prompt.dismiss();
  await click;
  expect(prompt.type()).toBe("confirm");
  await page.keyboard.press("Escape");
  await expect(title).toHaveValue(name);
  page.on("dialog", (dialog) => dialog.accept());
  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard\/perfil$/);
  await page.goto("/dashboard/gestion/lugares/nuevo");
  await expect(title).toHaveValue("");
  await title.fill("Lugar temporal");
  await page.reload();
  await page.getByRole("button", { name: "Descartar copia" }).click();
  await expect(title).toHaveValue("");
  await page.goto("/dashboard/gestion/eventos/nuevo");
  await page.getByRole("button", { name: "Recuperar cambios" }).click();
  await expect(title).toHaveValue(name);
  await page
    .getByPlaceholder("Resume el contenido", { exact: false })
    .fill("Una introducción a la impresión artesanal.");
  await page.getByRole("combobox", { name: "Lugar", exact: true }).click();
  await page.getByRole("option").nth(1).click();
  await page.getByLabel("Inicio", { exact: true }).fill("2030-03-02T09:00");
  await page.getByLabel("Fin", { exact: true }).fill("2030-03-02T11:00");
  const image = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 120;
    canvas.height = 120;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#153c32";
    ctx.fillRect(0, 0, 120, 120);
    return canvas.toDataURL().split(",")[1];
  });
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Seleccionar imagen" }).click();
  await (
    await chooser
  ).setFiles({ name: "portada.png", mimeType: "image/png", buffer: Buffer.from(image, "base64") });
  const crop = page.getByRole("dialog", { name: "Ajustar portada" });
  await crop.getByRole("button", { name: "Usar recorte" }).click();
  const cover = page.getByRole("img", { name: "Portada actual" });
  await expect(cover).toHaveJSProperty("naturalWidth", 1200);
  await expect(cover).toHaveJSProperty("naturalHeight", 600);
  await page.reload();
  await page.getByRole("button", { name: "Recuperar cambios" }).click();
  await expect(title).toHaveValue(name);
  await expect(cover).toHaveJSProperty("naturalWidth", 1200);
  await page.getByRole("button", { name: "Vista previa" }).click();
  const preview = page.getByRole("dialog", { name: "Vista previa" });
  await expect(preview).toContainText(name);
  await expect(preview).toContainText(/9:00\s*a\.\s*m\./i);
  await expect(preview).toContainText("Entrada libre");
  await preview.getByRole("button", { name: "Volver a editar" }).click();
  const save = page.waitForResponse(
    (r) => r.url().endsWith("/api/v1/events") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Guardar borrador" }).click();
  const response = await save;
  expect(response.status()).toBe(201);
  const { data } = await response.json();
  expect(data.status).toBe("DRAFT");
  expect((await page.request.get("/api/v1/events/" + data.id)).status()).toBe(404);
  await page.getByRole("button", { name: "Volver a gestión" }).click();
  await expect(page).toHaveURL(/\/gestion\/eventos$/);
  await page.goto("/dashboard/gestion/eventos/nuevo");
  await expect(title).toHaveValue("");
  await page.goto("/dashboard/gestion/eventos/" + data.id + "/editar");
  await expect(title).toHaveValue(name);
  await expect(cover).toHaveJSProperty("naturalWidth", 1200);
  await expect(page.getByLabel("Inicio", { exact: true })).toHaveValue("2030-03-02T09:00");
  await expect(page.getByText("Sin cambios pendientes")).toBeVisible();
});
