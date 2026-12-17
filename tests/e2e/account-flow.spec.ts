import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("registra una cuenta, vuelve a Mi cuenta y guarda un avatar", async ({ page }) => {
  test.skip(
    process.env.E2E_WRITE_TEST_DATA !== "1",
    "Este flujo crea una cuenta y un avatar de prueba en el entorno seleccionado.",
  );
  test.setTimeout(60_000);
  const email = process.env.E2E_AVATAR_EMAIL ?? `qa-${randomUUID()}@example.test`;
  const password = `Prueba-${randomUUID()}`;
  const testIp = `198.51.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 254) + 1}`;

  await page.setViewportSize({ width: 390, height: 844 });
  await page.setExtraHTTPHeaders({ "x-forwarded-for": testIp });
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
  await expect(
    page.getByText("Solicitud recibida. Inicia sesión para continuar.", { exact: true }),
  ).toBeVisible();

  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill("contraseña incorrecta");
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Correo o contraseña incorrectos.",
  );
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/perfil$/);
  await expect(page.getByRole("heading", { name: "Mi perfil", level: 1 })).toBeVisible();
  expect((await (await page.request.get("/api/auth/session")).json()).user.role).toBe("USER");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Mi cuenta" })).toBeVisible();
  await expect(footer.getByRole("link", { name: /Ingresar|Registrarse/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Abrir menú del panel" }).click();
  await expect(
    page
      .getByRole("navigation", { name: "Navegación del Dashboard móvil" })
      .locator("a[href='/dashboard/favoritos']"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cerrar menú del panel" }).click();
  await expect(page.getByRole("link", { name: "Crear evento" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Administración" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await expect(page.getByText("Sin información").first()).toBeVisible();
  await page.getByRole("button", { name: "Editar perfil" }).click();
  const profile = page.locator("main form");
  const nameField = profile.getByLabel(/Nombre visible/);
  await nameField.fill("Nombre temporal");
  await profile.getByRole("button", { name: "Cancelar" }).click();
  await expect(nameField).toHaveValue("Cuenta de prueba E2E");
  await nameField.fill("Cuenta actualizada E2E");
  await profile.getByLabel(/Organización o colectivo/).fill("Colectivo Cultural E2E");
  await profile.getByLabel(/Biografía corta/).fill("Gestora cultural de prueba.");

  const save = profile.getByRole("button", { name: "Guardar cambios" });
  const fileInput = profile.locator("input[type=file]");
  await fileInput.setInputFiles({
    name: "bad.gif",
    mimeType: "image/gif",
    buffer: Buffer.from("invalid"),
  });
  await expect(profile.getByRole("status")).toContainText("Formato no permitido");
  await fileInput.setInputFiles({
    name: "big.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  });
  await expect(profile.getByRole("status")).toContainText("no puede superar 5 MB");
  await fileInput.setInputFiles({
    name: "bad.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("invalid"),
  });
  await expect(profile.getByRole("status")).toContainText("No se pudo abrir");
  for (const mimeType of ["image/jpeg", "image/webp"]) {
    const data = await page.evaluate(
      (type) => document.createElement("canvas").toDataURL(type).split(",")[1],
      mimeType,
    );
    await fileInput.setInputFiles({
      name: "qa." + mimeType.split("/")[1],
      mimeType,
      buffer: Buffer.from(data, "base64"),
    });
    const dialog = page.getByRole("dialog", { name: "Ajustar avatar" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toBeHidden();
  }
  const image = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 32;
    canvas.height = 32;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#135a4c";
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png").split(",")[1];
  });

  const selectImage = profile.getByRole("button", { name: "Cambiar foto de perfil" });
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
  const pending = Promise.withResolvers<void>();
  await page.route(
    "**/api/v1/uploads/complete",
    async (route) => {
      await pending.promise;
      await route.continue();
    },
    { times: 1 },
  );
  await crop.getByRole("button", { name: "Usar avatar" }).click();
  try {
    await expect(profile.getByRole("status")).toHaveText("Registrando imagen…");
    await expect(save).toBeDisabled();
    await nameField.press("Enter");
    await expect(profile).toHaveAttribute("aria-busy", "true");
  } finally {
    pending.resolve();
  }
  await expect(profile.getByRole("status")).toHaveText("Imagen subida correctamente.");
  await expect(profile.getByRole("img", { name: "Vista previa del avatar" })).toHaveJSProperty(
    "naturalWidth",
    512,
  );
  await page.route(
    "**/api/v1/users/me",
    (route) => route.fulfill({ status: 409, json: { error: { message: "Conflicto de prueba" } } }),
    { times: 1 },
  );
  await save.click();
  await expect(profile.getByRole("alert")).toHaveText("Conflicto de prueba");
  await save.click();

  await expect(page.getByRole("button", { name: "Cuenta actualizada E2E" })).toBeVisible();
  await page.reload();

  const avatar = page
    .getByRole("main")
    .getByRole("img", { name: "Avatar de Cuenta actualizada E2E" });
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
    const query = api === "events" ? "pageSize=1&period=all" : "pageSize=1";
    const response = await page.request.get(`/api/v1/${api}?${query}`);
    expect(response.ok()).toBe(true);
    const item = (await response.json()).data[0];
    expect(item, `Se requiere al menos un registro publicado en ${api}`).toBeDefined();
    const href = "/" + path + "/" + item.slug;
    await page.goto(href);
    await page.getByRole("button", { name: "Guardar en favoritos" }).click();
    await expect(page.getByRole("button", { name: "Quitar de favoritos" })).toBeVisible();
    await page.goto("/dashboard/perfil");
    await expect(page.getByRole("region", { name: "Mi actividad" }).locator("strong")).toHaveText(
      "1",
    );
    await page.getByRole("button", { name: "Abrir menú del panel" }).click();
    await page
      .getByRole("navigation", { name: "Navegación del Dashboard móvil" })
      .locator("a[href='/dashboard/favoritos']")
      .click();
    const link = page.locator('main a[href="' + href + '"]');
    await expect(link).toBeVisible();
    await page.getByRole("button", { name: "Quitar de favoritos" }).click();
    await expect(link).toHaveCount(0);
    await page.goto(href);
    await expect(page.getByRole("button", { name: "Guardar en favoritos" })).toBeVisible();
  }
  await page.goto("/dashboard/perfil");
  await expect(page).toHaveURL(/\/dashboard\/perfil$/);
  await page.getByRole("button", { name: "Cuenta actualizada E2E" }).click();
  await expect(page.getByRole("menuitem", { name: "Mi cuenta" })).toHaveCount(1);
  await expect(page.getByRole("menuitem", { name: /Mi perfil|Dashboard/ })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(footer.getByRole("link", { name: "Ingresar" })).toBeVisible();
  await expect(footer.getByRole("link", { name: "Mi cuenta" })).toHaveCount(0);
  await page.goto("/dashboard/perfil");
  await expect(page).toHaveURL(/\/login\?callbackUrl=/);
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(avatar).toHaveJSProperty("naturalWidth", 512);
  await expect(page.getByText("Colectivo Cultural E2E")).toBeVisible();
  await expect(page.getByText("Gestora cultural de prueba.")).toBeVisible();
  await expect(page.getByText("Sin información").first()).toBeVisible();
  await page.getByRole("button", { name: "Editar perfil" }).click();
  await expect(nameField).toHaveValue("Cuenta actualizada E2E");
  await expect(profile.getByLabel(/Organización o colectivo/)).toHaveValue(
    "Colectivo Cultural E2E",
  );
  await expect(profile.getByLabel(/Biografía corta/)).toHaveValue("Gestora cultural de prueba.");
});
