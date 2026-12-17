import { require as loadTS } from "tsx/cjs/api";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test("SEO, robots, sitemap, 404 y enlaces públicos principales", async ({ page, request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  const robotsText = await robots.text();
  expect(robotsText).toContain("Disallow: /dashboard");
  expect(robotsText).toContain("Disallow: /login");

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const sitemapText = await sitemap.text();
  expect(sitemapText).toContain("/eventos");
  expect(sitemapText).toContain("/lugares");
  expect(sitemapText).toContain("/categorias");

  expect((await request.get("/categorias/inexistente-" + randomUUID())).status()).toBe(404);
  expect((await request.get("/eventos/inexistente-" + randomUUID())).status()).toBe(404);
  expect((await request.get("/lugares/inexistente-" + randomUUID())).status()).toBe(404);

  await page.goto("/acerca");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Acerca de Cultura Platform");

  await page.goto("/login");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

  const categorySlug = process.env.E2E_CATEGORY_SLUG || "arte";
  await page.goto(`/categorias/${categorySlug}`);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    new RegExp(`/categorias/${categorySlug}$`),
  );
  await expect(page.locator("main")).not.toContainText("Publicado");
});

test("favoritos sincronizados entre tarjetas, detalle, listado, sesiones y retirada", async ({
  page,
  browser,
}) => {
  const creatorEmail = process.env.E2E_LOGIN_EMAIL;
  const outsiderEmail = process.env.E2E_OUTSIDER_EMAIL;
  const password = process.env.E2E_LOGIN_PASSWORD;
  test.skip(
    !creatorEmail?.startsWith("qa-creator-") ||
      !outsiderEmail ||
      !password ||
      process.env.E2E_WRITE_TEST_DATA !== "1",
    "Requiere el runner local",
  );
  test.setTimeout(90000);

  const { prisma } = loadTS(
    "../../lib/db/prisma",
    __filename,
  ) as typeof import("../../lib/db/prisma");
  const run = creatorEmail!.slice(11, -13);
  const event = await prisma.event.findUniqueOrThrow({ where: { slug: "qa-e2e-event-" + run } });
  const place = await prisma.place.findUniqueOrThrow({ where: { slug: "qa-e2e-place-" + run } });

  const userPage = await browser.newPage();
  const creatorPage = await browser.newPage();
  try {
    await login(userPage, outsiderEmail!, password!);
    await login(creatorPage, creatorEmail!, password!);

    // Guardar evento y lugar desde sus fichas
    await userPage.goto("/eventos/" + event.slug);
    await userPage.getByRole("button", { name: "Guardar en favoritos" }).click();
    await expect(userPage.getByRole("button", { name: "Quitar de favoritos" })).toBeVisible();

    await userPage.goto("/lugares/" + place.slug);
    await userPage.getByRole("button", { name: "Guardar en favoritos" }).click();
    await expect(userPage.getByRole("button", { name: "Quitar de favoritos" })).toBeVisible();

    // Sincronización en /dashboard/favoritos y tras recarga
    await userPage.goto("/dashboard/favoritos");
    await expect(userPage.getByRole("link", { name: event.name })).toBeVisible();
    await expect(userPage.getByRole("link", { name: place.name })).toBeVisible();
    await userPage.reload();
    await expect(userPage.getByRole("link", { name: event.name })).toBeVisible();
    await expect(userPage.getByRole("link", { name: place.name })).toBeVisible();

    // Separación entre propietarios: creator no ve los favoritos del outsider
    await creatorPage.goto("/dashboard/favoritos");
    await expect(creatorPage.getByRole("link", { name: event.name })).toHaveCount(0);
    await expect(creatorPage.getByRole("link", { name: place.name })).toHaveCount(0);

    // Sincronización en tarjetas del catálogo público
    await userPage.goto("/eventos?search=" + encodeURIComponent(event.name));
    await expect(
      userPage.getByRole("button", { name: "Quitar de favoritos: " + event.name }),
    ).toHaveAttribute("aria-pressed", "true");

    // Archivar el evento debe ocultarlo de /dashboard/favoritos y devolver 404 en su ficha
    expect(
      (
        await creatorPage.request.patch("/api/v1/events/" + event.id, {
          data: { status: "ARCHIVED" },
        })
      ).status(),
    ).toBe(200);
    await userPage.goto("/dashboard/favoritos");
    await expect(userPage.getByRole("link", { name: event.name })).toHaveCount(0);
    expect((await userPage.request.get("/eventos/" + event.slug)).status()).toBe(404);

    // Republicar el evento restaura visibilidad para dejar el fixture intacto
    expect(
      (
        await creatorPage.request.patch("/api/v1/events/" + event.id, {
          data: { status: "PUBLISHED" },
        })
      ).status(),
    ).toBe(200);

    // Cerrar sesión y volver a ingresar conserva favoritos
    await userPage.getByRole("button", { name: /Abrir menú de/ }).click();
    await userPage.getByRole("menuitem", { name: "Cerrar sesión" }).click();
    await expect(userPage).toHaveURL(/\/$/);
    await login(userPage, outsiderEmail!, password!);
    await userPage.goto("/dashboard/favoritos");
    await expect(userPage.getByRole("link", { name: event.name })).toBeVisible();
    await expect(userPage.getByRole("link", { name: place.name })).toBeVisible();

    // Limpiar favoritos desde la propia UI
    await userPage
      .locator("article")
      .filter({ hasText: event.name })
      .getByRole("button", { name: "Quitar de favoritos" })
      .click();
    await expect(userPage.getByRole("link", { name: event.name })).toHaveCount(0);
    await userPage
      .locator("article")
      .filter({ hasText: place.name })
      .getByRole("button", { name: "Quitar de favoritos" })
      .click();
    await expect(userPage.getByRole("link", { name: place.name })).toHaveCount(0);
  } finally {
    await userPage.close();
    await creatorPage.close();
  }
});

test("categorías paginan más allá de 12 publicaciones y preservan navegación", async ({ page }) => {
  const email = process.env.E2E_LOGIN_EMAIL;
  test.skip(
    !email?.startsWith("qa-creator-") || process.env.E2E_WRITE_TEST_DATA !== "1",
    "Requiere el runner local",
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
  const suffix = randomUUID().slice(0, 8);
  const category = await categoryService.create({
    name: "QA Paginación " + suffix,
    description: "Categoría temporal para comprobar paginación pública.",
    scope: "BOTH",
  });

  try {
    const places = await prisma.place.createManyAndReturn({
      data: Array.from({ length: 14 }, (_, i) => ({
        name: `Lugar Cat ${suffix} ${String(i).padStart(2, "0")}`,
        slug: `qa-cat-place-${suffix}-${i}`,
        address: "Calle Categoría 1",
        status: "PUBLISHED",
        cityId: place.cityId,
        authorId: creator.id,
      })),
      select: { id: true },
    });
    await prisma.placeCategory.createMany({
      data: places.map((p) => ({ placeId: p.id, categoryId: category.id })),
    });

    await page.goto("/categorias/" + category.slug);
    await expect(page.getByText("14 publicaciones", { exact: true })).toBeVisible();
    await expect(page.getByText("Lugares (14)", { exact: true })).toBeVisible();
    await expect(page.getByText("Página 1 de 2")).toBeVisible();
    await page.getByRole("link", { name: "Siguiente" }).click();
    await expect(page).toHaveURL(/placesPage=2/);
    await expect(page.getByText("Página 2 de 2")).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/categorias/${category.slug}$`));
  } finally {
    await prisma.place.deleteMany({
      where: { authorId: creator.id, slug: { startsWith: `qa-cat-place-${suffix}-` } },
    });
    await prisma.placeCategory.deleteMany({ where: { categoryId: category.id } });
    await categoryService.remove(category.id);
  }
});
