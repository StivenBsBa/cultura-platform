import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";

const panel = "/dashboard/gestion/usuarios";
const api = "/api/v1/admin/users";
const tag = process.env.E2E_DIRECTORY_TAG;
const q = "Directorio" + tag;
const admin = process.env.E2E_ADMIN_EMAIL;
const password = process.env.E2E_ADMIN_PASSWORD;
const widths = [390, 768, 1024, 1366, 1440];
async function login(page: Page, email: string, secret: string) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(secret);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
}
async function capture(page: Page, view: string) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    if (process.env.CULTURA_CAPTURE_LAYOUTS)
      await page.screenshot({
        path: `/tmp/usuarios-${process.env.CULTURA_CAPTURE_LAYOUTS}-${view}-${width}.png`,
        animations: "disabled",
        mask: [page.getByRole("banner").getByRole("button", { name: /Abrir menú/ })],
      });
    expect
      .soft(await page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
  }
}
test("directorio con más de cien cuentas, paginación y edición", async ({ page }) => {
  test.skip(!tag || !admin || !password, "Requiere runner ADMIN");
  test.setTimeout(80000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 100));
  });
  page.setDefaultTimeout(8000);
  await login(page, admin!, password!);
  await page.goto(panel + "?q=" + q);
  await expect(page.getByRole("main").getByText("Resultados (105)")).toBeVisible();
  await capture(page, "lista");
  const first = page
    .getByRole("main")
    .getByRole("button", { name: /María José/ })
    .first();
  await first.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await capture(page, "detalle");
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Siguiente" }).click();
  await expect(page.getByRole("main").getByText("Página 2 de 5")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("main").getByText("Página 2 de 5")).toBeVisible();
  await expect.poll(() => new URL(page.url()).searchParams.get("page")).toBe("2");
  const row = page
    .getByRole("main")
    .getByRole("button", { name: /María José/ })
    .first();
  await row.press("Space");
  const modal = page.getByRole("dialog");
  await modal.getByRole("button", { name: "Editar", exact: true }).click();
  const name = modal.getByLabel("Nombre", { exact: true });
  await capture(page, "editar");
  await name.fill("   ");
  await modal.getByRole("button", { name: "Guardar" }).click();
  await expect(modal.getByRole("alert")).toContainText("dos caracteres");
  const changed = q + " Edición verificada";
  await name.fill(changed);
  await modal.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByRole("main").getByText("Cambios guardados.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("main").getByText(changed)).toBeVisible();
  await expect(page.getByRole("main").getByText("Página 2 de 5")).toBeVisible();
  await page.getByRole("combobox", { name: /^Rol/ }).selectOption("CREATOR");
  await page.getByRole("combobox", { name: /^Orden/ }).selectOption("name");
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page.getByRole("main").getByText("Resultados (53)")).toBeVisible();
  await page.getByRole("link", { name: "Siguiente" }).click();
  await expect(page.getByRole("main").getByText("Página 2 de 3")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("main").getByText("Página 2 de 3")).toBeVisible();
  for (const [key, value] of Object.entries({ role: "CREATOR", sort: "name", page: "2", q }))
    expect(new URL(page.url()).searchParams.get(key)).toBe(value);
  await page.getByRole("link", { name: "Limpiar búsqueda" }).click();
  await expect(page).toHaveURL((url) => url.pathname === panel && !url.search);
  await page.getByRole("searchbox", { name: "Buscar usuarios" }).fill(listEmail(11).toUpperCase());
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await expect(page.getByRole("main").getByText("Resultados (1)")).toBeVisible();
  await expect(page.getByRole("main").getByText(listEmail(11), { exact: true })).toBeVisible();

  expect(errors).toEqual([]);
});

for (const role of ["USER", "CREATOR"]) {
  test("sin acceso administrativo para " + role, async ({ page }) => {
    const email = role === "USER" ? process.env.E2E_OUTSIDER_EMAIL : process.env.E2E_LOGIN_EMAIL;
    test.skip(!email || process.env.E2E_WRITE_TEST_DATA !== "1", "Runner local");
    await login(page, email!, process.env.E2E_LOGIN_PASSWORD!);
    const { user } = await (await page.request.get("/api/auth/session")).json();
    expect(user.role).toBe(role);
    await page.goto(panel);
    await expect(page).toHaveURL((url) => url.pathname === "/");
    for (const method of ["GET", "PATCH", "DELETE", "POST"]) {
      const response = await page.request.fetch(method === "POST" ? api + "/password" : api, {
        method,
        ...(method !== "GET" ? { data: { userId: user.id, role: "ADMIN" } } : {}),
      });
      expect(response.status()).toBe(403);
    }
    expect(
      (await page.request.patch("/api/v1/users/me", { data: { role: "ADMIN" } })).status(),
    ).toBe(422);
  });
}

const listEmail = (n: number) => `qa.list+${n}_${tag}@example.test`;
const idAt = (n: number) => "c" + tag + String(n).padStart(4, "0");
test.describe("administración de fixtures", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!tag || !admin || !password, "Requiere ADMIN configurado y runner local");
    page.setDefaultTimeout(8000);
    await login(page, admin!, password!);
  });
  test("búsqueda literal, protección de ADMIN y concurrencia", async ({ page }) => {
    const client = page.request;
    const userId = idAt(15);
    const get = async (search: string) =>
      await (await client.get(api, { params: { search } })).json();
    const one = await get(listEmail(15).toUpperCase());
    expect(one.pagination.total).toBe(1);
    const user = one.data[0];
    expect(user.id).toBe(userId);
    expect(Object.keys(user).sort()).toEqual([
      "_count",
      "bio",
      "city",
      "cityId",
      "createdAt",
      "email",
      "id",
      "image",
      "lastLoginAt",
      "name",
      "organization",
      "phone",
      "role",
      "updatedAt",
      "website",
    ]);
    expect((await get("15 " + tag)).pagination.total).toBe(0);
    expect((await get("qa.list+15%" + tag)).pagination.total).toBe(0);
    expect((await get("015 maria JOSE munoz")).data.map((r: { id: string }) => r.id)).toContain(
      userId,
    );
    const actor = (await (await client.get("/api/auth/session")).json()).user;
    const patch = async (data: object) =>
      (await client.patch(api, { data: { userId, ...data } })).status();
    for (const data of [
      {},
      { name: " " },
      { email: "sin-arroba" },
      { role: "ADMIN" },
      { passwordHash: "x" },
      { mustChangePassword: false },
      { name: "nuevo", id: actor.id },
    ])
      expect(await patch(data)).toBe(422);
    expect(await patch({ email: listEmail(16).toUpperCase() })).toBe(409);
    expect(await patch({ userId: actor.id, role: "USER", confirmDemotion: true })).toBe(403);
    expect((await client.delete(api, { data: { userId: actor.id } })).status()).toBe(403);
    expect(
      (
        await client.post(api + "/password", {
          data: { userId: actor.id, temporaryPassword: randomUUID() },
        })
      ).status(),
    ).toBe(403);
    const headers = { "If-Match": JSON.stringify(user.updatedAt) };
    const responses = await Promise.all(
      ["CREATOR", "USER"].map((role) =>
        client.patch(api, { headers, data: { userId, role, name: "Cambio " + role } }),
      ),
    );
    expect(responses.map((r) => r.status()).sort()).toEqual([200, 409]);
    expect((await client.delete(api, { headers, data: { userId } })).status()).toBe(409);
  });
  test("edición de rol, revocación y conservación del catálogo", async ({
    page,
    browser,
    request,
  }) => {
    test.setTimeout(60000);
    const email = process.env.E2E_LOGIN_EMAIL!;
    const owner = await browser.newPage();
    const user = (await (await page.request.get(api, { params: { search: email } })).json())
      .data[0];
    expect(user.email).toBe(email);
    expect(user._count.events).toBeGreaterThan(0);
    expect(user._count.places).toBeGreaterThan(0);
    const userId = user.id;
    try {
      await login(owner, email, process.env.E2E_LOGIN_PASSWORD!);
      expect((await page.request.delete(api, { data: { userId } })).status()).toBe(409);
      expect((await page.request.patch(api, { data: { userId, role: "USER" } })).status()).toBe(
        409,
      );
      await page.goto(panel + "?q=" + encodeURIComponent(email));
      await page
        .getByRole("main")
        .getByRole("button", { name: /QA creator/i })
        .click();
      const modal = page.getByRole("dialog");
      await expect(modal.getByRole("button", { name: "Eliminar" })).toBeDisabled();
      await modal.getByRole("button", { name: "Editar", exact: true }).click();
      await modal.getByRole("combobox", { name: /^Rol/ }).selectOption("USER");
      await modal.getByRole("button", { name: "Guardar" }).click();
      await expect(modal).toContainText("conservará su propietario");
      await modal.getByRole("button", { name: "Confirmar cambio" }).click();
      await expect(page.getByRole("main").getByText("Cambios guardados.")).toBeVisible();
      expect((await (await owner.request.get("/api/auth/session")).json()).user.role).toBe("USER");
      for (const url of ["/api/v1/places/covers", "/api/v1/admin/media"])
        expect((await owner.request.get(url)).status()).toBe(403);
      await owner.goto("/dashboard/gestion/eventos");
      await expect(owner).toHaveURL(/dashboard\/perfil/);
      for (const kind of ["places", "events"]) {
        const listing = await (
          await request.get("/api/v1/" + kind, {
            params: {
              search:
                (kind === "places" ? "QA E2E Place " : "QA E2E Event ") + email.slice(11, -13),
            },
          })
        ).json();
        const item = listing.data.find(
          (entry: { slug: string }) =>
            entry.slug === "qa-e2e-" + kind.slice(0, -1) + "-" + email.slice(11, -13),
        );
        expect(item?.status).toBe("PUBLISHED");
        expect(
          (
            await owner.request.patch("/api/v1/" + kind + "/" + item.id, {
              data: { name: "No permitido" },
            })
          ).status(),
        ).toBe(403);
      }
    } finally {
      await owner.close();
      expect((await page.request.patch(api, { data: { userId, role: "CREATOR" } })).status()).toBe(
        200,
      );
    }
  });
  test("contraseña temporal de una cuenta sintética, caducidad y eliminación confirmada", async ({
    page,
    browser,
  }) => {
    test.setTimeout(60000);
    const userId = idAt(101),
      email = listEmail(101),
      secret = randomUUID();
    const owner = await browser.newPage();
    try {
      await login(owner, email, process.env.E2E_LOGIN_PASSWORD!);
      const response = await page.request.post(api + "/password", {
        data: { userId, temporaryPassword: secret },
      });
      expect(await response.json()).toEqual({ data: { changed: true } });
      expect((await owner.request.get("/api/v1/users/me")).status()).toBe(401);
      await owner.context().clearCookies();
      await owner.goto("/login");
      await owner.getByLabel("Correo electrónico").fill(email);
      await owner.getByLabel("Contraseña", { exact: true }).fill(secret);
      await owner.getByRole("button", { name: "Ingresar", exact: true }).click();
      await expect(owner.getByRole("dialog", { name: "Crea una nueva contraseña" })).toBeVisible();
      expect((await owner.request.get("/api/v1/users/me")).status()).toBe(401);
      const newPassword = randomUUID();
      expect(
        (
          await owner.request.post("/api/v1/users/me/password", { data: { password: newPassword } })
        ).status(),
      ).toBe(200);
      await owner.context().clearCookies();
      await login(owner, email, newPassword);
      const suffix = process.env.E2E_LOGIN_EMAIL!.slice(11, -13);
      const places = (
        await (
          await owner.request.get("/api/v1/places", {
            params: { search: "QA E2E Place " + suffix },
          })
        ).json()
      ).data;
      const targetId = places.find(
        (place: { slug: string }) => place.slug === "qa-e2e-place-" + suffix,
      ).id;
      expect(
        (
          await owner.request.post("/api/v1/favorites", { data: { type: "place", targetId } })
        ).status(),
      ).toBe(201);
      await page.goto(panel + "?q=" + encodeURIComponent(email));
      await page
        .getByRole("main")
        .getByRole("button", { name: /María José/ })
        .click();
      const modal = page.getByRole("dialog");
      await modal.getByRole("button", { name: "Eliminar" }).click();
      await modal.getByRole("button", { name: "Cancelar" }).click();
      await modal.getByRole("button", { name: "Eliminar" }).click();
      await expect(modal).toContainText("favoritos (1)");
      await modal.getByRole("button", { name: "Sí, eliminar" }).click();
      await expect(page.getByRole("main").getByText("Cuenta eliminada.")).toBeVisible();
      await expect(page.getByRole("main").getByText("Resultados (0)")).toBeVisible();
      expect((await owner.request.get("/api/v1/users/me")).status()).toBe(401);
      expect((await page.request.delete(api, { data: { userId } })).status()).toBe(404);
    } finally {
      await owner.close();
    }
  });

  test("bloquea borradores, historial y avatar sin quitar favoritos ajenos", async ({
    page,
    browser,
  }) => {
    const client = page.request;
    const editor = await browser.newPage();
    const userId = idAt(104);
    const remove = async () => (await client.delete(api, { data: { userId } })).status();
    const suffix = process.env.E2E_LOGIN_EMAIL!.slice(11, -13);
    try {
      await login(editor, listEmail(104), process.env.E2E_LOGIN_PASSWORD!);
      const places = (
        await (
          await client.get("/api/v1/places", { params: { search: "QA E2E Place " + suffix } })
        ).json()
      ).data;
      const placeId = places.find((p: { slug: string }) => p.slug === "qa-e2e-place-" + suffix).id;
      const draft = await editor.request.post("/api/v1/events", {
        data: {
          placeId,
          name: "QA " + q,
          summary: "Prueba de integridad de cuenta",
          price: 0,
          occurrences: [
            {
              startsAt: "2035-01-01T10:00:00Z",
              endsAt: "2035-01-01T11:00:00Z",
              timezone: "America/Bogota",
            },
          ],
        },
      });
      expect(draft.status()).toBe(201);
      expect(await remove()).toBe(409);
      const event = "/api/v1/events/" + (await draft.json()).data.id;
      expect((await editor.request.patch(event, { data: { status: "PUBLISHED" } })).status()).toBe(
        200,
      );
      expect((await editor.request.delete(event)).status()).toBe(204);
      expect(await remove()).toBe(409);
      const media = (
        await (
          await client.get("/api/v1/admin/media", {
            params: { owner: process.env.E2E_LOGIN_EMAIL! },
          })
        ).json()
      ).data;
      const image = media.find(
        (m: { owner: { email: string } }) => m.owner.email === process.env.E2E_LOGIN_EMAIL,
      ).url;
      expect((await client.patch(api, { data: { userId, image } })).status()).toBe(422);
      const avatarEmail = process.env.E2E_AVATAR_EMAIL!;
      const avatar = (await (await client.get(api, { params: { search: avatarEmail } })).json())
        .data[0];
      if (avatar?.image) {
        expect((await client.delete(api, { data: { userId: avatar.id } })).status()).toBe(409);
      }
    } finally {
      await editor.close();
    }
  });
});
