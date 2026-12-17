import { test, expect, type Page } from "@playwright/test";
import sharp from "sharp";

const env = process.env;
const path = "/dashboard/gestion/media";
const api = "/api/v1/admin/media";
test.skip(
  env.E2E_WRITE_TEST_DATA !== "1" || !env.E2E_LOGIN_EMAIL?.startsWith("qa-creator-"),
  "Requiere las cuentas sintéticas del runner local",
);
async function login(page: Page, email: string, password = env.E2E_LOGIN_PASSWORD!) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
}
async function capture(page: Page, name: string) {
  for (const width of [390, 768, 1024, 1366, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    if (env.MEDIA_CAPTURE)
      await page.screenshot({
        path: `/tmp/media-${env.MEDIA_CAPTURE}-${name}-${width}.png`,
        animations: "disabled",
        mask: [page.getByRole("banner").getByRole("button", { name: /Abrir menú/ })],
      });
    expect
      .soft(await page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
  }
}
async function image(i: number) {
  const svg = `<svg width="640" height="420" xmlns="http://www.w3.org/2000/svg"><rect width="640" height="420" fill="${["#9ccbc4", "#ecc393", "#b1bbc6"][i % 3]}"/><circle fill="#fff4bd" cx="${100 + i * 20}" cy="128" r="76"/><path fill="#38786c" d="M0 360L224 135L500 412H0Z"/><path fill="#15433c" d="M0 420L490 182L640 295V420Z"/></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
test("biblioteca personal y global", async ({ page, browser }) => {
  test.skip(!env.E2E_ADMIN_EMAIL || !env.E2E_LOGIN_EMAIL, "Requiere runner con ADMIN");
  test.setTimeout(95000);
  page.setDefaultTimeout(7000);
  await login(page, env.E2E_LOGIN_EMAIL!);
  const client = page.request;
  const names: string[] = [];
  for (let i = 0; i < 17; i++) {
    const buffer = await image(i);
    const signed = await client.post("/api/v1/uploads/presign", {
      data: {
        filename: "paisaje.png",
        kind: "CATEGORY",
        size: buffer.length,
        mimeType: "image/png",
      },
    });
    expect(signed.status()).toBe(201);
    const { uploadUrl, objectKey } = (await signed.json()).data;
    const put = await client.put(uploadUrl, {
      data: buffer,
      headers: { "Content-Type": "image/png", "If-None-Match": "*" },
    });
    expect(put.status()).toBe(200);
    if (i === 0) {
      expect(new URL(uploadUrl).searchParams.get("X-Amz-Expires")).toBe("300");
      const replay = await client.put(uploadUrl, {
        data: buffer,
        headers: { "Content-Type": "image/png", "If-None-Match": "*" },
      });
      expect(replay.status()).toBe(412);
    }
    const alt = "Paisaje QA Río " + i;
    const complete = await client.post("/api/v1/uploads/complete", { data: { objectKey, alt } });
    expect(complete.status()).toBe(201);
    if (i === 0)
      expect(
        (await client.post("/api/v1/uploads/complete", { data: { objectKey } })).status(),
      ).toBe(200);
    names.push((await complete.json()).data.id);
  }
  const admin = await browser.newPage();
  admin.setDefaultTimeout(7000);
  await login(admin, env.E2E_ADMIN_EMAIL!, env.E2E_ADMIN_PASSWORD!);
  for (const [role, view] of [
    ["creator", page],
    ["admin", admin],
  ] as const) {
    await view.goto(path + "?q=Paisaje");
    const card = view.getByRole("button", { name: /Paisaje QA Río 16/ }).first();
    await expect(card).toBeVisible();
    await expect(card.getByRole("img")).toHaveJSProperty("naturalWidth", 480);
    await capture(view, role);
    await card.press("Enter");
    await expect(view.getByRole("dialog")).toBeVisible();
    await capture(view, role + "-detalle");
    await view.keyboard.press("Escape");
  }
  await expect(page.getByLabel("Propietario")).toHaveCount(0);
  await page.getByRole("searchbox", { name: "Buscar imágenes" }).fill("paisaje qa rio");
  await page.getByRole("combobox", { name: "Formato" }).selectOption("png");
  await page.getByRole("combobox", { name: "Uso" }).selectOption("free");
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(page.getByText("Resultados (17)")).toBeVisible();
  await page.getByRole("link", { name: "Siguiente" }).click();
  await expect(page.getByText("Página 2 de 2")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Página 2 de 2")).toBeVisible();
  await page.getByRole("button", { name: /Paisaje QA Río 0/ }).click();
  await page.getByRole("button", { name: "Editar descripción" }).click();
  await page
    .getByRole("textbox", { name: "Descripción alternativa" })
    .fill("Paisaje QA Río editado");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByText("Descripción actualizada.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Paisaje QA Río editado")).toBeVisible();
  await admin.getByLabel("Propietario").fill(env.E2E_LOGIN_EMAIL!);
  await admin.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(admin).toHaveURL(/owner=qa-creator/);
  await expect(admin.getByText("Resultados (17)")).toBeVisible();
  const id = names[0];
  const target = api + "/" + id;
  const object = "/api/v1/uploads/object?id=" + id;
  const peer = await browser.newPage();
  await login(peer, env.E2E_PEER_EMAIL!);
  expect((await peer.request.get(target)).status()).toBe(404);
  expect((await peer.request.get(object + "&preview=1")).status()).toBe(404);
  expect(
    (
      await peer.request
        .get(api + "?owner=" + encodeURIComponent(env.E2E_LOGIN_EMAIL!))
        .then((r) => r.json())
    ).pagination.total,
  ).toBe(0);
  await peer.close();
  expect((await client.patch(target, { data: { ownerId: "bad", alt: "wrong" } })).status()).toBe(
    422,
  );
  expect((await admin.request.patch(target, { data: { alt: "QA global" } })).status()).toBe(200);
  expect(
    (await admin.request.get(api + "?q=QA%20global&to=2001-01-01").then((r) => r.json())).pagination
      .total,
  ).toBe(0);
  await admin.goto(path + "?q=QA%20global&owner=" + encodeURIComponent(env.E2E_LOGIN_EMAIL!));
  await admin.getByRole("button", { name: /QA global/ }).click();
  await admin.getByRole("button", { name: "Eliminar", exact: true }).click();
  await admin.getByRole("button", { name: "Cancelar", exact: true }).click();
  await admin.getByRole("button", { name: "Eliminar", exact: true }).click();
  await admin.getByRole("button", { name: "Sí, eliminar" }).click();
  await expect(admin.getByText("Imagen eliminada.")).toBeVisible();
  expect((await client.get(object)).status()).toBe(404);
  await admin.close();
});
test("subida en navegador, validación y eliminación propia", async ({ page }) => {
  test.skip(!env.E2E_LOGIN_EMAIL, "Requiere runner");
  await login(page, env.E2E_LOGIN_EMAIL!);
  await page.goto(path);
  await page.getByRole("button", { name: "Subir imagen" }).click();
  const input = page.locator("input[type=file]");
  await input.setInputFiles({
    name: "exceso.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(5242881),
  });
  await expect(page.getByText(/no puede superar/)).toBeVisible();
  await input.setInputFiles({
    name: "error.png",
    mimeType: "image/png",
    buffer: Buffer.from("no png"),
  });
  await expect(page.getByText(/No se pudo abrir/)).toBeVisible();
  const file = { name: "muestra.png", mimeType: "image/png", buffer: await image(5) };
  await input.setInputFiles(file);
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("button", { name: "Confirmar subida" })).toHaveCount(0);
  await input.setInputFiles(file);
  let transfers = 0;
  page.on("request", (req) => {
    if (req.method() === "PUT") transfers++;
  });
  await page.route(
    "**/api/v1/uploads/complete",
    async (route) => {
      const saved = await route.fetch();
      expect(saved.status()).toBe(201);
      await route.fulfill({
        status: 503,
        json: { error: { message: "Respuesta temporalmente no disponible" } },
      });
    },
    { times: 1 },
  );
  await page.getByRole("button", { name: "Confirmar subida" }).click();
  await expect(page.getByText("Respuesta temporalmente no disponible")).toBeVisible();
  const result = page.waitForResponse((r) => r.url().endsWith("/uploads/complete"), {
    timeout: 10000,
  });
  await page.getByRole("button", { name: "Reintentar registro" }).click();
  const response = await result;
  expect(response.status()).toBe(200);
  expect(transfers).toBe(1);
  await expect(page.getByText(/Imagen registrada/)).toBeVisible();
  const id = (await response.json()).data.id;
  expect((await page.request.delete(api + "/" + id)).status()).toBe(204);
});
test("USER conserva avatar sin acceso a gestión", async ({ page }) => {
  test.skip(!env.E2E_OUTSIDER_EMAIL, "Requiere runner");
  await login(page, env.E2E_OUTSIDER_EMAIL!);
  await page.goto(path);
  await expect(page).toHaveURL(/dashboard(\/perfil)?$/);
  expect((await page.request.get(api)).status()).toBe(403);
  const data = { kind: "CATEGORY", filename: "qa.png", size: 20, mimeType: "image/png" };
  expect((await page.request.post("/api/v1/uploads/presign", { data })).status()).toBe(403);
  expect(
    (
      await page.request.post("/api/v1/uploads/presign", { data: { ...data, kind: "USER" } })
    ).status(),
  ).toBe(201);
});
test("complete rechaza una cabecera PNG truncada y una clave ajena", async ({ page, browser }) => {
  test.skip(!env.E2E_LOGIN_EMAIL, "Requiere runner");
  await login(page, env.E2E_LOGIN_EMAIL!);
  const bytes = (await image(0)).subarray(0, 24);
  const signed = await page.request.post("/api/v1/uploads/presign", {
    data: { kind: "CATEGORY", filename: "qa.png", size: bytes.length, mimeType: "image/png" },
  });
  expect(signed.status()).toBe(201);
  const { uploadUrl, objectKey } = (await signed.json()).data;
  const stored = await page.request.put(uploadUrl, {
    data: bytes,
    headers: { "Content-Type": "image/png", "If-None-Match": "*" },
  });
  expect(stored.status()).toBe(200);
  const peer = await browser.newPage();
  await login(peer, env.E2E_PEER_EMAIL!);
  for (const [viewer, expectedStatus] of [
    [peer, 403],
    [page, 422],
  ] as const) {
    expect(
      (await viewer.request.post("/api/v1/uploads/complete", { data: { objectKey } })).status(),
    ).toBe(expectedStatus);
    expect(
      (
        await viewer.request.get("/api/v1/uploads/object?key=" + encodeURIComponent(objectKey))
      ).status(),
    ).toBe(404);
  }
  await peer.close();
});
