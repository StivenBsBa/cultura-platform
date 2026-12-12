import { test, expect } from "@playwright/test";

test("la navegación y las acciones de cuenta caben sin desplazamiento horizontal", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("main")).toHaveCount(1);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const header = page.getByRole("banner");
    for (const name of ["Inicio", "Eventos", "Lugares", "Categorías", "Ingresar", "Registrarse"]) {
      await expect(header.getByRole("link", { name, exact: true })).toBeInViewport({ ratio: 0.99 });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
  await page.getByRole("link", { name: /Explorar categorías/ }).click();
  await expect(page).toHaveURL(/\/categorias$/);
});

test("el buscador descarta opciones anteriores y permite elegir con teclado", async ({ page }) => {
  await page.route("**/api/v1/locations/search?*", (route) =>
    route.fulfill({
      json: {
        data: [
          { type: "CITY", cityId: "cm12345678901234567890123", label: "Medellín", source: "LOCAL" },
        ],
      },
    }),
  );
  await page.goto("/");
  const search = page.getByRole("combobox", { name: "Buscar ubicación" });
  await search.fill("Med");
  await expect(page.getByRole("option")).toBeVisible();
  await search.press("ArrowDown");
  await expect(search).toHaveAttribute("aria-activedescendant", /.+-0$/);
  await search.press("Escape");
  await search.press("Enter");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await search.fill("Medellín");
  await expect(page.getByRole("option")).toBeVisible();
  await search.press("ArrowDown");
  await search.press("Enter");
  await expect(page).toHaveURL(/lugares\?cityId=/);
});

test("seleccionar un lugar publicado abre su ficha", async ({ page }) => {
  const response = await page.request.get("/api/v1/places?pageSize=1");
  const place = (await response.json()).data[0];
  await page.goto("/");
  await page.getByRole("combobox", { name: "Buscar ubicación" }).fill(place.name);
  await page.getByRole("option").filter({ hasText: place.name }).first().click();
  await expect(page).toHaveURL((url) => url.pathname === "/lugares/" + place.slug);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(place.name);
});
