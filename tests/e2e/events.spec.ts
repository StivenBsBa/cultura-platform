import { require as loadTS } from "tsx/cjs/api";
import { expect, test, type Page } from "@playwright/test";

const panel = "/dashboard/gestion/eventos";
const email = process.env.E2E_LOGIN_EMAIL;
test.skip(
  !email?.startsWith("qa-creator-") || process.env.E2E_WRITE_TEST_DATA !== "1",
  "Requiere el runner local",
);

async function login(page: Page, user = email, password = process.env.E2E_LOGIN_PASSWORD!) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(user!);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
}

test("catálogo, detalle, gestión y formulario de eventos", async ({ page }) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 120));
  });
  const run = email!.slice(11, -13);
  await login(page);
  for (const [view, url] of Object.entries({
    catalogo: "/eventos",
    detalle: "/eventos/qa-e2e-event-" + run,
    gestion: panel,
    nuevo: panel + "/nuevo",
    editar: panel + "/" + (await fixture()).id + "/editar",
  })) {
    await page.goto(url);
    await expect(page.locator("h1").first()).toBeVisible();
    console.log(view, await page.locator("h1").first().innerText());
    for (const width of [390, 768, 1024, 1366, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => document.fonts.ready);
      if (process.env.CULTURA_CAPTURE_LAYOUTS)
        await page.screenshot({
          path: `/tmp/eventos-${process.env.CULTURA_CAPTURE_LAYOUTS}-${view}-${width}.png`,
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

const api = "/api/v1/events";
const runId = email?.slice(11, -13);
function database() {
  return (loadTS("../../lib/db/prisma", __filename) as typeof import("../../lib/db/prisma")).prisma;
}
async function fixture() {
  return database().event.findUniqueOrThrow({ where: { slug: "qa-e2e-event-" + runId } });
}

test("filtra y pagina eventos y lugares con fechas colombianas", async ({ page }) => {
  const { authorId, placeId } = await fixture();
  const db = database();
  const { cityId } = await db.place.findUniqueOrThrow({ where: { id: placeId! } });
  try {
    const tag = runId!.slice(0, 12);
    const name = "Ágora " + tag;
    await db.place.createMany({
      data: Array.from({ length: 205 }, (_, index) => ({
        authorId,
        cityId,
        address: "Calle del Parque",
        status: "PUBLISHED" as const,
        slug: "qa-ev-" + runId + "-" + index,
        name: name + " " + String(index).padStart(3, "0"),
      })),
    });
    const target = await db.place.findUniqueOrThrow({ where: { slug: "qa-ev-" + runId + "-0" } });
    const matches = await page.request.get(
      "/api/v1/locations/search?q=" + encodeURIComponent(target.name),
    );
    expect((await matches.json()).data).toContainEqual(
      expect.objectContaining({ placeId: target.id }),
    );
    const base = Date.parse("2032-01-01T04:30:00Z");
    const events = await db.event.createManyAndReturn({
      data: Array.from({ length: 58 }, (_, index) => ({
        authorId,
        placeId: target.id,
        slug: "ev-" + runId + "-" + index,
        price: index,
        name: "Música Única " + tag + " " + index,
        summary: "Exposición de grabado " + tag,
        status:
          index < 54 ? "PUBLISHED" : (["DRAFT", "DRAFT", "ARCHIVED", "DRAFT"] as const)[index - 54],
      })),
      select: { id: true, price: true, status: true },
    });
    await db.eventOccurrence.createMany({
      data: events.flatMap((e) =>
        [0, 1].map((day) => ({
          eventId: e.id,
          startsAt: new Date(base + day * 86400000),
          endsAt: new Date(base + (day + 1) * 86400000 - 82800000),
          status: e.status,
        })),
      ),
    });
    const { eventRepository } = loadTS(
      "../../lib/repositories/event.repository",
      __filename,
    ) as typeof import("../../lib/repositories/event.repository");
    const { eventWindow } = loadTS(
      "../../lib/utils/event-time",
      __filename,
    ) as typeof import("../../lib/utils/event-time");
    const query = {
      search: "musica unica " + tag,
      cityId,
      sort: "upcoming" as const,
      page: 1,
      pageSize: 12,
    };
    const at = async (period: "upcoming" | "past", hours: number) =>
      eventRepository.page(
        query,
        eventWindow({ ...query, period }, new Date(base + hours * 3600000)),
        { status: "PUBLISHED" },
      );
    const ongoing = await at("upcoming", 0.5);
    expect(ongoing.total).toBe(54);
    expect(ongoing.data[0].sessionId).toBe(ongoing.data[0].occurrences[0].id);
    expect((await at("past", 1)).total).toBe(0);
    expect((await at("upcoming", 25)).total).toBe(0);
    expect((await at("past", 25)).total).toBe(54);
    const params = "?search=musica+unica+" + tag + "&date=2032-01-01&sort=price_asc";
    const result = await (await page.request.get(api + params + "&pageSize=10&page=6")).json();
    expect(result.pagination).toMatchObject({ total: 54, totalPages: 6 });
    expect(result.data.map((row: { price: string }) => Number(row.price))).toEqual([
      50, 51, 52, 53,
    ]);
    for (const term of ["exposicion de grabado ", "agora "])
      expect(
        (
          await (
            await page.request.get(api + "?period=all&search=" + encodeURIComponent(term + tag))
          ).json()
        ).pagination.total,
      ).toBe(54);
    await page.goto("/eventos" + params);
    await page.getByRole("combobox", { name: "Ciudad del lugar" }).click();
    await page.getByRole("option", { name: new RegExp(runId!) }).click();
    await page.getByRole("button", { name: "Filtrar", exact: true }).click();
    await expect(page).toHaveURL((url) => url.searchParams.get("cityId") === cityId);
    await expect(page.getByText("Página 1 de 5")).toBeVisible();
    await page.getByRole("link", { name: "Siguiente" }).click();
    await page.getByRole("link", { name: new RegExp(tag + " 12") }).click();
    await expect(page.locator("main time").first()).toHaveAttribute(
      "datetime",
      new Date(base).toISOString(),
    );
    await page.getByRole("link", { name: /Ver eventos/ }).click();
    await expect(page.getByText("Página 2 de 5")).toBeVisible();
    await login(page);
    await page.goto(panel + params + "&page=5");
    await expect(page.getByText("58 eventos")).toBeVisible();
    await page.getByRole("combobox", { name: "Estado del evento" }).click();
    await page.getByRole("option", { name: "Archivado" }).click();
    await page.getByRole("button", { name: "Filtrar" }).click();
    await expect(page.getByText("1 evento", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Editar", exact: true }).click();
    await expect(page.getByRole("combobox", { name: "Lugar", exact: true })).toContainText(
      target.name,
    );
    await expect(page.getByLabel("Inicio", { exact: true }).first()).toHaveValue(
      "2031-12-31T23:30",
    );
    await page.goto(panel + "/nuevo");
    const finder = page.getByRole("searchbox", { name: "Buscar lugar publicado" });
    await finder.fill("agora " + tag);
    await expect(page.getByText("1 de 18", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Siguiente", exact: true }).click();
    await expect(page.getByText("2 de 18", { exact: true })).toBeVisible();
    await finder.fill("agora " + tag + " 000");
    const field = page.getByRole("combobox", { name: "Lugar", exact: true });
    await field.click();
    await page.getByRole("option", { name: new RegExp(target.name) }).click();
    await expect(field).toContainText(target.name);
  } finally {
    await db.event.deleteMany({ where: { authorId, slug: { startsWith: "ev-" + runId + "-" } } });
    await db.place.deleteMany({
      where: { authorId, slug: { startsWith: "qa-ev-" + runId + "-" } },
    });
  }
});

test("permisos de autor, usuario y otro creador, fechas e identificadores", async ({
  page,
  browser,
}) => {
  const { placeId, id } = await fixture();
  const occurrence = {
    startsAt: "2020-02-29T05:00:00Z",
    endsAt: "2020-03-02T05:00:00Z",
    timezone: "America/Bogota",
  };
  const data = {
    name: "Histórico " + runId,
    placeId,
    price: 0,
    summary: "Encuentro de prueba",
    occurrences: [occurrence],
  };
  expect((await page.request.post(api, { data })).status()).toBe(401);
  await login(page, process.env.E2E_OUTSIDER_EMAIL);
  await page.goto(panel);
  await expect(page).toHaveURL(/dashboard\/perfil/);
  expect((await page.request.post(api, { data })).status()).toBe(403);
  expect((await page.request.patch(api + "/" + id, { data: { name: "Ajeno" } })).status()).toBe(
    403,
  );
  expect((await page.request.delete(api + "/" + id)).status()).toBe(403);
  const creator = await browser.newPage(),
    peer = await browser.newPage();
  try {
    await login(creator);
    await login(peer, process.env.E2E_PEER_EMAIL);
    const privatePlace = await (
      await creator.request.post("/api/v1/places", {
        data: {
          cityId: (await database().place.findUniqueOrThrow({ where: { id: placeId! } })).cityId,
          name: "Privado " + runId,
          address: "Calle prueba",
          summary: data.summary,
          lat: 6,
          lng: -75,
        },
      })
    ).json();
    expect(
      (
        await creator.request.post(api, { data: { ...data, placeId: privatePlace.data.id } })
      ).status(),
    ).toBe(404);
    for (const invalid of [
      { occurrences: [occurrence, occurrence] },
      { occurrences: [{ ...occurrence, endsAt: occurrence.startsAt }] },
      { price: -1 },
      { capacity: 0 },
    ])
      expect((await creator.request.post(api, { data: { ...data, ...invalid } })).status()).toBe(
        422,
      );
    const created = await creator.request.post(api, { data });
    expect(created.status()).toBe(201);
    const event = (await created.json()).data;
    const path = api + "/" + event.id;
    const patch = async (p: Page, body: object) =>
      (await p.request.patch(path, { data: body })).status();
    expect(await patch(creator, { status: "ARCHIVED" })).toBe(403);
    expect(
      await patch(creator, {
        occurrences: [
          {
            ...occurrence,
            id: (await database().eventOccurrence.findFirstOrThrow({ where: { eventId: id } })).id,
          },
        ],
      }),
    ).toBe(422);
    expect(await patch(peer, { name: "Edición " + runId })).toBe(403);
    expect(await patch(peer, { status: "PUBLISHED" })).toBe(403);
    expect((await page.request.get(path)).status()).toBe(404);
    for (const status of ["PUBLISHED", "ARCHIVED", "PUBLISHED"])
      expect(await patch(creator, { status })).toBe(200);
    const published = (await (await page.request.get(path)).json()).data;
    expect(published.occurrences[0].status).toBe("PUBLISHED");
    expect(
      (await (await page.request.get(api + "?date=2020-03-01&search=" + runId)).json()).pagination
        .total,
    ).toBe(1);
    expect(
      (await (await page.request.get(api + "?date=2020-03-02&search=" + runId)).json()).pagination
        .total,
    ).toBe(0);
    await page.goto("/eventos/" + event.slug);
    await page.getByRole("button", { name: "Guardar en favoritos" }).click();
    await expect(page.getByRole("button", { name: "Quitar de favoritos" })).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: "Quitar de favoritos" }).click();
    await expect(page.getByRole("button", { name: "Guardar en favoritos" })).toBeVisible();
    expect((await peer.request.delete(path)).status()).toBe(403);
    expect((await creator.request.delete(path)).status()).toBe(204);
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

test("ADMIN retira y republica un evento del runner", async ({ page, request }) => {
  const { E2E_ADMIN_EMAIL: user, E2E_ADMIN_PASSWORD: password } = process.env;
  test.skip(!user || !password, "Requiere ADMIN local");
  const { id, name } = await fixture();
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(user!);
  await page.getByLabel("Contraseña", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  await page.goto(panel + "?search=" + encodeURIComponent(name));
  const row = page.getByRole("article").filter({ hasText: name });
  await expect(row.getByRole("link", { name: "Editar" })).toBeVisible();
  for (const [action, confirmation, status] of [
    ["Retirar", "Sí, retirar", 404],
    ["Publicar", "Sí, publicar", 200],
  ] as const) {
    await row.getByRole("button", { name: action, exact: true }).click();
    await page.getByRole("button", { name: confirmation, exact: true }).click();
    await expect.poll(async () => (await request.get(api + "/" + id)).status()).toBe(status);
  }
});

test("varias fechas, mapa, Tiptap y portada compartida con lugar", async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(75000);
  const { placeId, authorId } = await fixture();
  const place = await database().place.findUniqueOrThrow({ where: { id: placeId! } });
  expect(place.authorId).toBe(authorId);
  await login(page);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(panel + "/nuevo");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const title = page.getByLabel("Nombre", { exact: true });
  const name = "Sesiones " + runId;
  await title.fill(name);
  await page
    .getByPlaceholder("Resume el contenido", { exact: false })
    .fill("Evento temporal con dos sesiones.");
  await page.getByRole("searchbox", { name: "Buscar lugar publicado" }).fill(place.name);
  await page.getByRole("combobox", { name: "Lugar", exact: true }).click();
  await page.getByRole("option", { name: new RegExp(place.name) }).click();
  const begin = page.getByLabel("Inicio", { exact: true }),
    end = page.getByLabel("Fin", { exact: true });
  await begin.first().fill("2032-12-31T23:00");
  await end.first().fill("2032-12-31T22:00");
  await button("Guardar borrador").click();
  await expect(page.getByRole("alert").filter({ hasText: /terminar después/ })).toBeVisible();
  await expect(title).toHaveValue(name);
  await end.first().fill("2033-01-01T01:00");
  await button("Agregar fecha").click();
  await begin.last().fill("2033-01-03T12:30");
  await end.last().fill("2033-01-04T18:15");
  const category = page.getByRole("combobox", { name: "Categorías" });
  await category.click();
  await page.getByRole("option").nth(0).click();
  await page.getByRole("option").nth(1).click();
  await page.keyboard.press("Escape");
  const bytes = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 144;
    canvas.height = 96;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ad4321";
    ctx.fillRect(0, 0, 144, 96);
    return canvas.toDataURL().split(",")[1];
  });
  const file = { name: "prueba.png", mimeType: "image/png", buffer: Buffer.from(bytes, "base64") };
  const chooser = page.waitForEvent("filechooser");
  await button("Imagen").click();
  const complete = page.waitForResponse((r) => r.url().endsWith("/uploads/complete"));
  await (await chooser).setFiles(file);
  const media = (await (await complete).json()).data;
  expect(media.ownerId).toBe(authorId);
  await button("Elegir de la biblioteca").click();
  await page
    .getByRole("dialog")
    .locator('img[src*="' + media.id + '"]')
    .click();
  await expect(page.getByAltText("Portada actual")).toHaveJSProperty("naturalWidth", 144);
  await button("Quitar portada").click();
  await expect(page.getByAltText("Portada actual")).toHaveCount(0);
  await button("Elegir de la biblioteca").click();
  await page
    .getByRole("dialog")
    .locator('img[src*="' + media.id + '"]')
    .click();
  const save = page.waitForResponse(
    (r) => r.url().endsWith(api) && r.request().method() === "POST",
  );
  await button("Guardar borrador").click();
  const saved = await save;
  expect(saved.status()).toBe(201);
  const event = (await saved.json()).data;
  expect(event.coverMediaId).toBe(media.id);
  expect(event.categories).toHaveLength(2);
  expect(JSON.stringify(event.content)).toContain(media.id);
  expect(event.occurrences.map((o: { startsAt: string }) => o.startsAt)).toEqual([
    "2033-01-01T04:00:00.000Z",
    "2033-01-03T17:30:00.000Z",
  ]);
  const image = "/api/v1/uploads/object?id=" + media.id;
  expect((await request.get(image)).status()).toBe(404);
  await button("Volver a gestión").click();
  await expect(page).toHaveURL(/gestion\/eventos$/);
  await page.goto(panel + "/" + event.id + "/editar");
  await expect(begin.first()).toHaveValue("2032-12-31T23:00");
  await expect(end.last()).toHaveValue("2033-01-04T18:15");
  await end.last().fill("2033-01-04T19:00");
  await page.getByRole("combobox", { name: "Estado", exact: true }).click();
  await page.getByRole("option", { name: "Publicar ahora" }).click();
  const path = api + "/" + event.id;
  const updated = page.waitForResponse(
    (r) => r.url().endsWith(path) && r.request().method() === "PATCH",
  );
  await button("Publicar").click();
  expect((await updated).status()).toBe(200);
  await button("Volver a gestión").click();
  const rows = await database().eventOccurrence.findMany({
    where: { eventId: event.id },
    orderBy: { startsAt: "asc" },
  });
  expect(rows).toHaveLength(2);
  expect(rows[1].id).toBe(event.occurrences[1].id);
  expect(rows[1].endsAt.toISOString()).toBe("2033-01-05T00:00:00.000Z");
  const peer = await browser.newPage();
  try {
    await login(peer, process.env.E2E_PEER_EMAIL);
    expect((await peer.request.patch(path, { data: { coverMediaId: media.id } })).status()).toBe(
      403,
    );
  } finally {
    await peer.close();
  }
  expect((await request.get(image)).status()).toBe(200);
  const placePath = "/api/v1/places/" + placeId;
  expect(
    (
      await page.request.patch(placePath, {
        data: { coverMediaId: media.id, lat: 6.24, lng: -75.56 },
      })
    ).status(),
  ).toBe(200);
  const { mediaRepository } = loadTS(
    "../../lib/repositories/media.repository",
    __filename,
  ) as typeof import("../../lib/repositories/media.repository");
  expect((await mediaRepository.claimDeletion(media.id)).kind).toBe("referenced");
  await page.goto("/eventos/" + event.slug);
  const mapRegion = page.getByRole("region", { name: "Mapa de lugares" });
  await mapRegion.scrollIntoViewIfNeeded();
  await expect(mapRegion.locator(".maplibregl-marker")).toBeVisible();
  await expect(page.locator("main time")).toHaveCount(5);
  await expect(page.locator("main img").first()).toHaveJSProperty("naturalWidth", 144);
  await expect(page.getByRole("link", { name: place.name, exact: true })).toBeVisible();
  expect(
    (await page.request.patch(path, { data: { coverMediaId: null, status: "DRAFT" } })).status(),
  ).toBe(200);
  expect((await request.get(image)).status()).toBe(200);
  expect((await page.request.patch(placePath, { data: { coverMediaId: null } })).status()).toBe(
    200,
  );
  expect((await request.get(image)).status()).toBe(404);
  expect((await mediaRepository.claimDeletion(media.id)).kind).toBe("referenced");
  expect((await page.request.delete(path)).status()).toBe(204);
});

test("asignación de CREATOR, sesiones vigentes y retirada concurrente de eventos y lugares", async ({
  page,
  browser,
  request,
}) => {
  const {
    E2E_ADMIN_EMAIL: admin,
    E2E_ADMIN_PASSWORD: password,
    E2E_OUTSIDER_EMAIL: user,
  } = process.env;
  test.skip(!admin || !password, "Requiere ADMIN local");
  test.setTimeout(90000);
  if (!user?.startsWith("qa-outsider-")) throw Error("Se requiere usuario del runner");
  const owner = await browser.newPage();
  const db = database();
  const { id: userId } = await db.user.findUniqueOrThrow({ where: { email: user, role: "USER" } });
  const assign = async (p: Page, role: string) =>
    (
      await p.request.patch("/api/v1/admin/users", {
        data: { userId, role, ...(role === "USER" ? { confirmDemotion: true } : {}) },
      })
    ).status();
  const sessionRole = async () =>
    (await (await owner.request.get("/api/auth/session")).json()).user.role;
  try {
    await login(page, admin, password);
    await login(owner, user);
    expect(await assign(owner, "CREATOR")).toBe(403);
    expect(await assign(page, "ADMIN")).toBe(422);
    expect(await assign(page, "CREATOR")).toBe(200);
    expect(await sessionRole()).toBe("CREATOR");
    const { placeId } = await fixture();
    const { cityId } = await db.place.findUniqueOrThrow({ where: { id: placeId! } });
    for (const kind of ["places", "events"]) {
      const common = {
        name: "QA Direct " + kind + " " + runId,
        summary: "Publicación de prueba",
        status: "PUBLISHED",
      };
      const data =
        kind === "places"
          ? { ...common, cityId, lat: 6, lng: -75, address: "Calle del Parque" }
          : {
              ...common,
              placeId,
              price: 0,
              occurrences: [
                {
                  startsAt: "2034-04-01T14:00:00Z",
                  endsAt: "2034-04-01T15:00:00Z",
                  timezone: "America/Bogota",
                },
              ],
            };
      const created = await owner.request.post("/api/v1/" + kind, { data });
      expect(created.status()).toBe(201);
      const { id, updatedAt } = (await created.json()).data;
      const path = "/api/v1/" + kind + "/" + id;
      const headers = { "If-Match": JSON.stringify(updatedAt) };
      const retire = { status: "ARCHIVED" };
      const results = await Promise.all([
        page.request.patch(path, { headers, data: retire }),
        owner.request.patch(path, { headers, data: { name: common.name + " editado" } }),
      ]);
      expect(results.map((r) => r.status()).sort()).toEqual([200, 409]);
      if (results[0].status() !== 200)
        expect((await page.request.patch(path, { data: retire })).status()).toBe(200);
      expect((await request.get(path)).status()).toBe(404);
      expect((await owner.request.delete(path, { headers })).status()).toBe(409);
      for (const status of ["PUBLISHED", "DRAFT"]) {
        expect(
          (await owner.request.patch(path, { data: { withdrawnByAdmin: false, status } })).status(),
        ).toBe(422);
        expect((await owner.request.patch(path, { data: { status } })).status()).toBe(403);
      }
      const edited = await owner.request.patch(path, {
        data: { name: common.name + " corregido" },
      });
      expect((await edited.json()).data.withdrawnByAdmin).toBe(true);
      await owner.goto(
        "/dashboard/gestion/" + (kind === "places" ? "lugares" : "eventos") + "?search=" + runId,
      );
      await expect(owner.getByText("Retirado por administración")).toBeVisible();
      await expect(owner.getByRole("button", { name: "Publicar", exact: true })).toHaveCount(0);
      if (process.env.CULTURA_CAPTURE_LAYOUTS)
        await owner.screenshot({ path: "/tmp/direct-" + kind + "-retirado.png" });
      expect((await page.request.patch(path, { data: { status: "PUBLISHED" } })).status()).toBe(
        200,
      );
      expect((await request.get(path)).status()).toBe(200);
    }
  } finally {
    await owner.close();
    expect(await assign(page, "USER")).toBe(200);
  }
});
