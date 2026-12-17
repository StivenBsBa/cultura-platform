import { require as loadTS } from "tsx/cjs/api";
import { expect, test, type Page } from "@playwright/test";

const panel = "/dashboard/gestion/lugares";
const email = process.env.E2E_LOGIN_EMAIL;
test.skip(
  !email?.startsWith("qa-creator-") || process.env.E2E_WRITE_TEST_DATA !== "1",
  "Requiere el runner local",
);

async function login(page: Page, user = email) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(user!);
  await page.getByLabel("Contraseña", { exact: true }).fill(process.env.E2E_LOGIN_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
}

test("catálogo, detalle, gestión y formulario de lugares", async ({ page }) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 120));
  });
  const run = email!.slice(11, -13);
  await login(page);
  for (const [view, url] of Object.entries({
    catalogo: "/lugares",
    detalle: "/lugares/qa-e2e-place-" + run,
    gestion: panel,
    nuevo: panel + "/nuevo",
  })) {
    await page.goto(url);
    await expect(page.locator("h1").first()).toBeVisible();
    console.log(view, await page.locator("h1").first().innerText());
    for (const width of [390, 768, 1024, 1366, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => document.fonts.ready);
      if (process.env.CULTURA_CAPTURE_LAYOUTS)
        await page.screenshot({
          path: `/tmp/lugares-${process.env.CULTURA_CAPTURE_LAYOUTS}-${view}-${width}.png`,
          fullPage: true,
          animations: "disabled",
        });
      expect
        .soft(await page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width);
    }
  }
  expect(errors).toEqual([]);
});

const api = "/api/v1/places";
const runId = email?.slice(11, -13);
function database() {
  return (loadTS("../../lib/db/prisma", __filename) as typeof import("../../lib/db/prisma")).prisma;
}
async function fixture() {
  return database().place.findUniqueOrThrow({ where: { slug: "qa-e2e-place-" + runId } });
}

test("paginación estable, búsqueda y estado más allá de 50 lugares", async ({ page }) => {
  const { authorId, cityId } = await fixture();
  const db = database();
  const key = "qa-" + runId;
  await db.place.createMany({
    data: Array.from({ length: 57 }, (_, i) => ({
      name: "Música Árbol " + String(i).padStart(2, "0"),
      slug: key + "-" + i,
      address: "Vía Única " + key,
      authorId,
      cityId,
      status: i < 53 ? "PUBLISHED" : (["DRAFT", "DRAFT", "DRAFT", "ARCHIVED"] as const)[i - 53],
    })),
  });
  const url = "?cityId=" + cityId + "&search=musica+arbol&sort=name";
  const result = await (await page.request.get(api + url + "&pageSize=5&page=11")).json();
  expect(result.pagination).toMatchObject({ total: 53, totalPages: 11 });
  expect(result.data.map((p: { name: string }) => p.name)).toEqual([
    "Música Árbol 50",
    "Música Árbol 51",
    "Música Árbol 52",
  ]);
  expect(
    (await (await page.request.get(api + "?search=via+unica+" + key)).json()).pagination.total,
  ).toBe(53);
  await page.goto("/lugares" + url);
  await expect(page.getByText("Página 1 de 5")).toBeVisible();
  await page.getByRole("link", { name: "Siguiente" }).click();
  await page.getByRole("link", { name: /Música Árbol 12/ }).click();
  await page.getByRole("link", { name: /Ver lugares/ }).click();
  await expect(page.getByText("Página 2 de 5")).toBeVisible();
  await login(page);
  await page.goto(panel + url + "&page=5");
  await expect(page.getByText("57 lugares")).toBeVisible();
  await page.getByRole("combobox", { name: "Estado del lugar" }).click();
  await page.getByRole("option", { name: "Archivado" }).click();
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page.getByText("1 lugar", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Música Árbol 56")).toBeVisible();
  await page.getByRole("searchbox", { name: "Buscar lugares" }).fill("ninguno-" + runId);
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page.getByText("No hay lugares que coincidan con la búsqueda.")).toBeVisible();
});

test("permisos, eventos vinculados, validación, duplicados y publicación directa", async ({
  page,
  browser,
}) => {
  const { cityId, id, slug } = await fixture();
  const data = {
    name: "   Salón    QA   ",
    address: "Calle QA  12",
    summary: "Prueba de lugares",
    lat: 6.24,
    lng: -75.56,
    cityId,
  };
  expect((await page.request.post(api, { data })).status()).toBe(401);
  await login(page, process.env.E2E_OUTSIDER_EMAIL);
  await page.goto(panel);
  await expect(page).toHaveURL(/dashboard\/perfil/);
  expect((await page.request.get(api + "/covers")).status()).toBe(403);
  expect((await page.request.post(api, { data })).status()).toBe(403);
  expect(
    (await page.request.patch(api + "/" + id, { data: { name: "Fuera de alcance" } })).status(),
  ).toBe(403);
  expect((await page.request.delete(api + "/" + id)).status()).toBe(403);
  const creator = await browser.newPage();
  const peer = await browser.newPage();
  try {
    await login(creator);
    await login(peer, process.env.E2E_PEER_EMAIL);
    expect((await creator.request.delete(api + "/" + id)).status()).toBe(409);
    await creator.goto("/lugares/" + slug);
    await expect(creator.getByRole("link", { name: /QA E2E Event/ })).toBeVisible();
    await creator.getByRole("button", { name: "Guardar en favoritos" }).click();
    await expect(creator.getByRole("button", { name: "Quitar de favoritos" })).toBeVisible();
    await creator.reload();
    await creator.getByRole("button", { name: "Quitar de favoritos" }).click();
    await expect(creator.getByRole("button", { name: "Guardar en favoritos" })).toBeVisible();
    for (const invalid of [{ lat: 91 }, { lng: -181 }, { name: "    " }, { address: "abc" }])
      expect((await creator.request.post(api, { data: { ...data, ...invalid } })).status()).toBe(
        422,
      );
    expect((await creator.request.post(api, { data: { ...data, slug } })).status()).toBe(409);
    const related = await database().event.findFirstOrThrow({
      where: { placeId: id, slug: "qa-e2e-event-" + runId, status: "PUBLISHED" },
    });
    expect(
      (await creator.request.patch(api + "/" + id, { data: { status: "DRAFT" } })).status(),
    ).toBe(200);
    const linked = (await (await page.request.get("/api/v1/events/" + related.id)).json()).data;
    expect(linked.status).toBe("PUBLISHED");
    expect(linked.place).toBeUndefined();
    await page.goto("/eventos/" + related.slug);
    await expect(page.getByText("Ubicación no disponible")).toBeVisible();
    await expect(page.locator('a[href="/lugares/' + slug + '"]')).toHaveCount(0);
    expect(
      (await creator.request.patch(api + "/" + id, { data: { status: "PUBLISHED" } })).status(),
    ).toBe(200);
    const place = (await (await creator.request.post(api, { data })).json()).data;
    expect(place.name).toBe("Salón QA");
    const path = api + "/" + place.id;
    const status = async (p: Page, status: string) =>
      (await p.request.patch(path, { data: { status } })).status();
    expect(await status(creator, "ARCHIVED")).toBe(403);
    expect(await status(peer, "PUBLISHED")).toBe(403);
    expect((await page.request.get(path)).status()).toBe(404);
    for (const next of ["PUBLISHED", "ARCHIVED", "PUBLISHED"])
      expect(await status(creator, next)).toBe(200);
    expect((await page.request.get(path)).status()).toBe(200);
    const nearby = api + "?lat=6.24&lng=-75.56&radius=5000&cityId=" + cityId;
    expect((await (await page.request.get(nearby + "&search=salon")).json()).data).toMatchObject([
      { id: place.id, distanceMeters: 0 },
    ]);
    expect((await (await page.request.get(nearby + "&search=ausente")).json()).data).toEqual([]);
    await creator.goto(panel + "?search=salon");
    await creator.getByRole("button", { name: "Eliminar", exact: true }).click();
    await creator.getByRole("button", { name: "Cancelar", exact: true }).click();
    await creator.getByRole("button", { name: "Eliminar", exact: true }).click();
    const removed = creator.waitForResponse(
      (r) => r.url().endsWith(path) && r.request().method() === "DELETE",
    );
    await creator.getByRole("button", { name: "Sí, eliminar" }).click();
    expect((await removed).status()).toBe(204);
    const own = (await (await peer.request.post(api, { data })).json()).data;
    expect(own.status).toBe("DRAFT");
    expect(
      (await creator.request.patch(api + "/" + own.id, { data: { name: "Ajeno" } })).status(),
    ).toBe(403);
    expect((await creator.request.delete(api + "/" + own.id)).status()).toBe(403);
  } finally {
    await creator.close();
    await peer.close();
  }
});

test("crear, editar y publicar con PostGIS, biblioteca, RustFS y Tiptap", async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text().slice(0, 100));
  });
  await login(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(panel + "/nuevo");
  const name = "Pabellón " + runId;
  const title = page.getByLabel("Nombre", { exact: true });
  await title.fill(name);
  await page
    .getByPlaceholder("Resume el contenido", { exact: false })
    .fill("Descripción del pabellón de prueba.");
  await page.getByLabel("Dirección", { exact: true }).fill("Calle de prueba 12");
  await page.getByRole("combobox", { name: "Ciudad" }).fill("QA " + runId);
  await page.getByRole("option").first().click();
  await page.getByRole("combobox", { name: "Categorías" }).click();
  await page.getByRole("option").first().click();
  await page.keyboard.press("Escape");
  await page.getByLabel("Latitud").fill("6.24");
  await page.getByLabel("Longitud").fill("-75.56");
  await expect(page.getByText(/6.240000, -75.560000/)).toBeVisible();
  const buffer = Buffer.from(
    await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 150;
      canvas.height = 100;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#153c32";
      ctx.fillRect(0, 0, 150, 100);
      return canvas.toDataURL().split(",")[1];
    }),
    "base64",
  );
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  async function upload(cover: boolean) {
    const choose = page.waitForEvent("filechooser");
    await button(cover ? "Seleccionar imagen" : "Imagen")
      .first()
      .click();
    const complete = page.waitForResponse((r) => r.url().endsWith("/api/v1/uploads/complete"));
    await (
      await choose
    ).setFiles({ name: (cover ? "fachada" : "sala") + ".png", mimeType: "image/png", buffer });
    if (cover) await button("Usar recorte").click();
    const response = await complete;
    expect(response.status()).toBe(201);
    return (await response.json()).data.id as string;
  }
  const cover = await upload(true);
  await expect(page.getByAltText("Portada actual")).toHaveJSProperty("naturalWidth", 1200);
  const image = await upload(false);
  await button("Quitar portada").click();
  await button("Elegir de la biblioteca").click();
  await page
    .getByRole("dialog")
    .locator('img[src*="' + image + '"]')
    .click();
  await expect(page.getByAltText("Portada actual")).toHaveJSProperty("naturalWidth", 150);
  await button("Elegir de la biblioteca").click();
  await page
    .getByRole("dialog")
    .locator('img[src*="' + cover + '"]')
    .click();
  await expect(page.getByAltText("Portada actual")).toHaveJSProperty("naturalWidth", 1200);
  const save = page.waitForResponse(
    (r) => r.url().endsWith(api) && r.request().method() === "POST",
  );
  await button("Guardar borrador").click();
  const saved = await save;
  expect(saved.status()).toBe(201);
  const place = (await saved.json()).data;
  expect(place.coverMediaId).toBe(cover);
  expect(place.status).toBe("DRAFT");
  expect(JSON.stringify(place.content)).toContain(image);
  const category = place.categories[0].category;
  const path = api + "/" + place.id;
  const object = "/api/v1/uploads/object?id=";
  for (const id of [image, cover]) expect((await request.get(object + id)).status()).toBe(404);
  expect((await request.get(path)).status()).toBe(404);
  await button("Volver a gestión").click();
  await expect(page).toHaveURL(/gestion\/lugares$/);
  await page.goto(panel + "?status=DRAFT&search=Pabellon");
  await page.getByRole("link", { name: "Editar", exact: true }).click();
  await expect(page.getByLabel("Latitud")).toHaveValue("6.24");
  await expect(page.getByLabel("Longitud")).toHaveValue("-75.56");
  await expect(page.getByAltText("Portada actual")).toHaveJSProperty("naturalWidth", 1200);
  const map = page.getByRole("region", { name: "Mapa de lugares" });
  await expect(map.locator(".maplibregl-marker")).toBeVisible();
  await map.locator("canvas").click({ position: { x: 55, y: 55 } });
  await expect(page.getByLabel("Latitud")).not.toHaveValue("6.24");
  await page.getByLabel("Longitud").fill("-75.56");
  await page.getByLabel("Latitud").fill("6.25");
  await page.getByRole("combobox", { name: "Estado", exact: true }).click();
  await page.getByRole("option", { name: "Publicar ahora" }).click();
  const update = page.waitForResponse(
    (r) => r.url().endsWith(path) && r.request().method() === "PATCH",
  );
  await button("Publicar").click();
  expect((await update).status()).toBe(200);
  await button("Volver a gestión").click();
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === panel &&
      url.searchParams.get("status") === "DRAFT" &&
      url.searchParams.get("search") === "Pabellon",
  );
  const db = database();
  const [point] = await db.$queryRaw<
    { lat: number; lng: number }[]
  >`SELECT ST_Y(location::geometry) lat,ST_X(location::geometry) lng FROM "Place" WHERE id=${place.id}`;
  expect(point).toEqual({ lat: 6.25, lng: -75.56 });
  const { mediaRepository } = loadTS(
    "../../lib/repositories/media.repository",
    __filename,
  ) as typeof import("../../lib/repositories/media.repository");
  for (const id of [image, cover])
    expect((await mediaRepository.claimDeletion(id)).kind).toBe("referenced");
  const peer = await browser.newPage();
  try {
    await login(peer, process.env.E2E_PEER_EMAIL);
    expect((await peer.request.get(object + image)).status()).toBe(200);
    expect((await (await peer.request.get(api + "/covers")).json()).data.items).not.toContainEqual(
      expect.objectContaining({ id: cover }),
    );
    expect((await peer.request.patch(path, { data: { coverMediaId: cover } })).status()).toBe(403);
  } finally {
    await peer.close();
  }
  for (const id of [image, cover]) expect((await request.get(object + id)).status()).toBe(200);
  await page.goto(
    "/lugares?lat=6.25&lng=-75.56&radius=5000&search=Pabellon&category=" + category.slug,
  );
  await page.getByRole("link", { name: new RegExp(name) }).click();
  await expect(page.getByRole("link", { name: category.name, exact: true })).toBeVisible();
  await expect(page.getByText(/6.250000, -75.560000/)).toBeVisible();
  await expect(page.locator('main img[src*="' + image + '"]')).toHaveJSProperty(
    "naturalWidth",
    150,
  );
  await expect(page.getByText("Cargando mapa…", { exact: false })).toHaveCount(0, {
    timeout: 20000,
  });
  console.log("Mapa", await page.getByText(/6.250000, -75.560000/).innerText());
  for (const width of [390, 768, 1024, 1366, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect
      .soft(await page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
    if (process.env.CULTURA_CAPTURE_LAYOUTS)
      await page.screenshot({ path: `/tmp/lugares-despues-mapa-${width}.png`, fullPage: true });
  }
  expect(errors).toEqual([]);
});

test("conserva los campos al fallar el mapa o rechazar el archivo", async ({ page }) => {
  await login(page);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (type: string, ...args: unknown[]) {
        return type === "webgl2" ? null : Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await page.goto(panel + "/nuevo");
  const title = page.getByLabel("Nombre", { exact: true });
  await title.fill("Pabellón sin WebGL");
  await page.getByLabel("Dirección", { exact: true }).fill("Carrera 12");
  await page.getByLabel("Latitud").fill("0");
  await page.getByLabel("Longitud").fill("0");
  await expect(page.getByText(/Mapa no disponible/)).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Seleccionar imagen" }).first().click();
  await (
    await chooser
  ).setFiles({ name: "invalido.txt", mimeType: "text/plain", buffer: Buffer.from("qa") });
  await expect(page.getByText(/Formato no permitido/)).toBeVisible();
  await expect(title).toHaveValue("Pabellón sin WebGL");
  const dialog = page.waitForEvent("dialog");
  const click = page.locator("nav a[href='/dashboard/perfil']").click();
  await (await dialog).dismiss();
  await click;
  await expect(title).toHaveValue("Pabellón sin WebGL");
});

test("ADMIN retira y republica un lugar sintético con evento", async ({ page }) => {
  const { E2E_ADMIN_EMAIL: user, E2E_ADMIN_PASSWORD: password } = process.env;
  test.skip(!user || !password, "No hay sesión ADMIN de pruebas disponible");
  const { id, slug } = await fixture();
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(user!);
  await page.getByLabel("Contraseña", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto(panel + "?search=" + encodeURIComponent("QA E2E Place " + runId));
  await page.getByRole("button", { name: "Retirar", exact: true }).click();
  await page.getByRole("button", { name: "Sí, retirar" }).click();
  await expect(page.getByText("Archivado", { exact: true }).last()).toBeVisible();
  await expect.poll(async () => (await page.request.get(api + "/" + id)).status()).toBe(404);
  expect(
    (await page.request.patch(api + "/" + id, { data: { status: "PUBLISHED" } })).status(),
  ).toBe(200);
  await page.goto("/lugares/" + slug);
  await expect(page.getByRole("link", { name: /QA E2E Event/ })).toBeVisible();
});
