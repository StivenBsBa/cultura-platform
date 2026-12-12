import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("registra una cuenta, vuelve a Mi cuenta y guarda un avatar", async ({ page }) => {
  test.skip(
    process.env.E2E_WRITE_TEST_DATA !== "1",
    "Este flujo crea una cuenta y un avatar de prueba en el entorno seleccionado.",
  );
  test.setTimeout(60_000);
  const email = `qa-${randomUUID()}@example.test`;
  const password = `Prueba-${randomUUID()}`;

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard/perfil");
  await expect(page).toHaveURL(/\/login\?callbackUrl=/);
  await page.getByRole("main").getByRole("link", { name: "Registrarse" }).click();
  await expect(page.getByRole("heading", { name: "Crea tu cuenta" })).toBeVisible();
  await page.getByLabel("Nombre", { exact: true }).fill("Cuenta de prueba E2E");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByLabel("Confirmar contraseña").fill("no coincide");
  await page.getByRole("button", { name: "Registrarme" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Las contraseñas no coinciden.",
  );
  await expect(page.getByLabel("Confirmar contraseña")).toBeFocused();
  await expect(page.getByLabel("Correo electrónico")).toHaveValue(email);
  await page.getByLabel("Confirmar contraseña").fill(password);
  await page.getByRole("button", { name: "Registrarme" }).click();
  await expect(page.getByRole("status")).toHaveText("Cuenta creada. Inicia sesión para continuar.");

  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill("contraseña incorrecta");
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Correo o contraseña incorrectos.",
  );
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Mi cuenta", level: 1 })).toBeVisible();
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Mi cuenta" })).toBeVisible();
  await expect(footer.getByRole("link", { name: /Ingresar|Registrarse/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Favoritos (0)" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Crear evento" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Administración" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await page.getByRole("button", { name: "Editar perfil" }).click();
  const profile = page.getByRole("dialog", { name: "Editar perfil" });
  await profile.getByRole("textbox").fill("Nombre temporal");
  await profile.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("button", { name: "Editar perfil" }).click();
  await expect(profile.getByRole("textbox")).toHaveValue("Cuenta de prueba E2E");
  await profile.getByRole("textbox").fill("Cuenta actualizada E2E");

  const image = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#135a4c";
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png").split(",")[1];
  });

  const selectImage = profile.getByRole("button", { name: "Seleccionar imagen" });
  await selectImage.focus();
  const chooser = page.waitForEvent("filechooser");
  await selectImage.press("Enter");
  await (
    await chooser
  ).setFiles({
    name: "avatar-test.png",
    mimeType: "image/png",
    buffer: Buffer.from(image, "base64"),
  });
  const crop = page.getByRole("dialog", { name: "Ajustar avatar" });
  await expect(crop).toBeVisible();
  await crop.getByRole("button", { name: "Usar avatar" }).click();
  await expect(profile.getByRole("status")).toHaveText("Imagen subida correctamente.");
  await profile.getByRole("button", { name: "Guardar", exact: true }).click();

  await expect(page.getByRole("button", { name: "Cuenta actualizada E2E" })).toBeVisible();
  await expect(profile).toBeHidden();

  const avatar = page.getByRole("main").getByRole("img", { name: "Avatar" });
  await expect(avatar).toHaveAttribute("src", /\/api\/v1\/uploads\/object/);
  await page.reload();
  await expect(avatar).toHaveJSProperty("naturalWidth", 512);
  await expect(avatar).toHaveJSProperty("naturalHeight", 512);
  const alpha = await avatar.evaluate((img: HTMLImageElement) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d")!;
    context.drawImage(img, 0, 0, 1, 1);
    return context.getImageData(0, 0, 1, 1).data[3];
  });
  expect(alpha).toBe(255);

  for (const [api, path] of [
    ["events", "eventos"],
    ["places", "lugares"],
  ]) {
    const response = await page.request.get("/api/v1/" + api + "?pageSize=1");
    const item = (await response.json()).data[0];
    const href = "/" + path + "/" + item.slug;
    await page.goto(href);
    await page.getByRole("button", { name: "Guardar en favoritos" }).click();
    await expect(page.getByRole("button", { name: "Quitar de favoritos" })).toBeVisible();
    await page.goto("/dashboard");
    await page.getByRole("link", { name: "Favoritos (1)" }).click();
    const link = page.locator('main a[href="' + href + '"]');
    await expect(link).toBeVisible();
    await page.getByRole("button", { name: "Quitar de favoritos" }).click();
    await expect(link).toHaveCount(0);
    await page.goto(href);
    await expect(page.getByRole("button", { name: "Guardar en favoritos" })).toBeVisible();
  }
  await page.goto("/dashboard/perfil");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole("button", { name: "Cuenta actualizada E2E" }).click();
  await expect(page.getByRole("menuitem", { name: "Mi cuenta" })).toHaveCount(1);
  await expect(page.getByRole("menuitem", { name: /Mi perfil|Dashboard/ })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(footer.getByRole("link", { name: "Ingresar" })).toBeVisible();
  await expect(footer.getByRole("link", { name: "Mi cuenta" })).toHaveCount(0);
  await page.goto("/dashboard/perfil");
  await expect(page).toHaveURL(/\/login\?callbackUrl=/);
});
