import { require as loadTS } from "tsx/cjs/api";
import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";

const api = "/api/v1/admin/categories";
const dashboard = "/dashboard/gestion/categorias";
const widths = [390, 768, 1024, 1366, 1440];
async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

for (const [role, email] of [
  ["visitante", ""],
  ["USER", process.env.E2E_OUTSIDER_EMAIL],
  ["CREATOR", process.env.E2E_LOGIN_EMAIL],
]) {
  test("Categorías bloquea gestión para " + role, async ({ page }) => {
    test.skip(
      role !== "visitante" && (!email || !process.env.E2E_LOGIN_PASSWORD),
      "Requiere el runner local",
    );
    if (email) {
      await login(page, email, process.env.E2E_LOGIN_PASSWORD!);
      await expect(
        page
          .getByRole("navigation", { name: "Navegación del Dashboard" })
          .getByRole("link", { name: "Categorías" }),
      ).toHaveCount(0);
    }
    await page.goto(dashboard);
    await expect(page).toHaveURL((url) => url.pathname === (email ? "/" : "/login"));
    for (const method of ["GET", "POST", "PATCH", "DELETE"]) {
      const path = method === "PATCH" || method === "DELETE" ? api + "/invalid" : api;
      expect((await page.request.fetch(path, { method })).status()).toBe(email ? 403 : 401);
    }
  });
}

test("Categorías separa usos internos y publicaciones", async ({ page }) => {
  const email = process.env.E2E_LOGIN_EMAIL;
  test.skip(
    !email?.startsWith("qa-creator-") || process.env.E2E_WRITE_TEST_DATA !== "1",
    "Requiere los datos temporales del runner",
  );
  const { prisma } = loadTS(
    "../../lib/db/prisma",
    __filename,
  ) as typeof import("../../lib/db/prisma");
  const { categoryService } = loadTS(
    "../../lib/services/category.service",
    __filename,
  ) as typeof import("../../lib/services/category.service");
  const creator = await prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } });
  const place = await prisma.place.findFirstOrThrow({
    where: { authorId: creator.id, status: "PUBLISHED" },
  });
  const event = await prisma.event.findFirstOrThrow({
    where: { authorId: creator.id, status: "PUBLISHED" },
  });
  const suffix = randomUUID();
  const name = "Música QA " + suffix;
  const input = { name, scope: "BOTH" as const, description: "Temporal" };
  const category = await categoryService.create(input);
  try {
    expect(category._count).toEqual({ events: 0, places: 0 });
    expect(category.slug).toBe("musica-qa-" + suffix);
    await expect(
      categoryService.create({ ...input, name: "MUSICA QA " + suffix }),
    ).rejects.toMatchObject({ code: "P2002" });
    await prisma.eventCategory.create({ data: { eventId: event.id, categoryId: category.id } });
    await prisma.placeCategory.create({ data: { placeId: place.id, categoryId: category.id } });
    const categories = { create: { categoryId: category.id } };
    for (const status of ["DRAFT", "ARCHIVED"] as const) {
      const shared = {
        name: status + " " + suffix,
        slug: status.toLowerCase() + "-" + suffix,
        authorId: creator.id,
        categories,
        status,
      };
      await prisma.place.create({ data: { ...shared, cityId: place.cityId, address: "QA" } });
      await prisma.event.create({
        data: {
          ...shared,
          placeId: place.id,
          price: 0,
          occurrences: {
            create: { startsAt: new Date("2031-01-01"), endsAt: new Date("2031-01-02"), status },
          },
        },
      });
    }
    const saved = await categoryService.update(category.id, {
      ...input,
      description: "Actualizada",
    });
    expect(saved._count).toEqual({ events: 3, places: 3 });
    await expect(categoryService.update(category.id, { ...input, scope: "PLACE" })).rejects.toThrow(
      "CATEGORY_IN_USE",
    );
    await expect(categoryService.remove(category.id)).rejects.toThrow("CATEGORY_IN_USE");
    await page.goto("/categorias");
    await page.getByLabel("Buscar categoría", { exact: true }).fill("musica qa " + suffix);
    const card = page.getByRole("link", { name: /Música QA/ }).filter({ hasText: suffix });
    await expect(page.locator("main article")).toHaveCount(1);
    await expect(card).toContainText("2 publicaciones");
    await page.getByRole("button", { name: "Eventos y lugares" }).click();
    await expect(page).toHaveURL(/scope=BOTH/);
    await page.reload();
    await expect(card).toContainText("Actualizada");
    await card.click();
    await expect(page.getByText("2 publicaciones", { exact: true })).toBeVisible();
    await expect(page.getByText("Eventos (1)", { exact: true })).toBeVisible();
    await expect(page.getByText("Lugares (1)", { exact: true })).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/DRAFT|ARCHIVED/);
  } finally {
    const temporary = { authorId: creator.id, slug: { endsWith: "-" + suffix } };
    await prisma.event.deleteMany({ where: temporary });
    await prisma.place.deleteMany({ where: temporary });
    await prisma.eventCategory.deleteMany({ where: { categoryId: category.id } });
    await prisma.placeCategory.deleteMany({ where: { categoryId: category.id } });
    await categoryService.remove(category.id);
    expect(await categoryService.findBySlug(category.slug)).toBeNull();
  }
});

test("ADMIN crea, edita y elimina una categoría", async ({ page }) => {
  const { E2E_ADMIN_EMAIL: email, E2E_ADMIN_PASSWORD: password } = process.env;
  test.skip(
    !email || !password || process.env.E2E_WRITE_TEST_DATA !== "1",
    "Requiere ADMIN y runner local",
  );
  await login(page, email!, password!);
  await page
    .getByRole("navigation", { name: "Navegación del Dashboard" })
    .getByRole("link", { name: "Categorías" })
    .click();
  await expect(page).toHaveURL((url) => url.pathname === dashboard);
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    if (process.env.CULTURA_CAPTURE_LAYOUTS === "1")
      await page.screenshot({ path: "/tmp/cultura-admin-categorias-" + width + ".png" });
  }
  const name = "QA Música " + randomUUID();
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: "Nueva categoría" }).click();
  await dialog.getByLabel("Nombre").fill(name);
  const created = page.waitForResponse(
    (r) => r.url().endsWith(api) && r.request().method() === "POST",
  );
  await dialog.getByRole("button", { name: "Guardar" }).click();
  const res = await created;
  expect(res.status()).toBe(201);
  const id = (await res.json()).data.id;
  try {
    await page.getByRole("button", { name: "Editar " + name }).click();
    await dialog.getByLabel("Descripción").fill("Cambio QA");
    await dialog.getByRole("button", { name: "Guardar" }).click();
    await expect(dialog).toBeHidden();
    await page.reload();
    await expect(page.getByRole("row").filter({ hasText: name })).toContainText("Cambio QA");
    await page.getByRole("button", { name: "Eliminar " + name }).click();
    await dialog.getByRole("button", { name: "Sí, eliminar" }).click();
    await expect(page.getByRole("row").filter({ hasText: name })).toHaveCount(0);
  } finally {
    const cleanup = await page.request.delete(api + "/" + id);
    expect([204, 404]).toContain(cleanup.status());
  }
});
