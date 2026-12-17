import { expect, test, type Page } from "@playwright/test";

const env = process.env;

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(env.E2E_LOGIN_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test("selector de mapa maneja ciudad no registrada, coordenadas fuera de Colombia, sin dirección, error 503 y geolocalización denegada", async ({
  page,
}) => {
  await login(page, env.E2E_LOGIN_EMAIL!);
  await page.goto("/dashboard/gestion/lugares/nuevo");

  const mapRegion = page.getByRole("region", { name: "Mapa de lugares" });
  await expect(mapRegion.locator(".maplibregl-canvas")).toBeVisible({ timeout: 15000 });

  // 1. Ciudad no registrada en catálogo local ("Bogotá")
  await page.route("**/api/v1/locations/reverse**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          type: "ADDRESS",
          label: "Carrera 7 # 11-10, Bogotá",
          address: "Carrera 7 # 11-10",
          city: "Bogotá",
          latitude: 4.5981,
          longitude: -74.0758,
          source: "GEOAPIFY",
        },
      }),
    }),
  );
  await mapRegion.click({ position: { x: 160, y: 140 } });
  await expect(page.getByText(/La ciudad detectada \(«Bogotá»\) no está registrada/)).toBeVisible();
  await page.unroute("**/api/v1/locations/reverse**");

  // 2. Resultado sin dirección
  await page.route("**/api/v1/locations/reverse**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: null }),
    }),
  );
  await mapRegion.click({ position: { x: 190, y: 150 } });
  await expect(page.getByText(/No encontramos una dirección exacta para este punto/)).toBeVisible();
  await page.unroute("**/api/v1/locations/reverse**");

  // 3. Error 503 del servicio de geocodificación y recuperación con Reintentar dirección
  let attempts = 0;
  await page.route("**/api/v1/locations/reverse**", (route) => {
    attempts += 1;
    if (attempts === 1) {
      return route.fulfill({
        status: 503,
        body: JSON.stringify({ error: { message: "Unavailable" } }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          type: "ADDRESS",
          label: "Carrera 52 # 52-43, Medellín",
          address: "Carrera 52 # 52-43",
          city: "Medellín",
          source: "GEOAPIFY",
        },
      }),
    });
  });
  await mapRegion.click({ position: { x: 210, y: 170 } });
  await expect(page.getByRole("button", { name: "Reintentar dirección" })).toBeVisible();
  await page.getByRole("button", { name: "Reintentar dirección" }).click();
  await expect(page.getByText(/Carrera 52 # 52-43/)).toBeVisible();
  await page.unroute("**/api/v1/locations/reverse**");

  // 4. Coordenadas fuera de Colombia (Madrid)
  await page.getByLabel("Latitud").fill("40.4168");
  await page.getByLabel("Longitud").fill("-3.7038");
  await expect(page.getByText(/coordenadas seleccionadas están fuera de Colombia/)).toBeVisible();

  // 5. Geolocalización denegada en el navegador
  await page.evaluate(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (_ok: unknown, err: (e: { code: number }) => void) => err({ code: 1 }),
      },
    });
  });
  await page.getByRole("button", { name: "Mi ubicación" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: /No pudimos obtener tu ubicación/ }),
  ).toBeVisible();
});
