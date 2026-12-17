import { expect, test, type Page } from "@playwright/test";

const env = process.env;

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(env.E2E_LOGIN_PASSWORD!);
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test("selector interactivo de mapa permite ubicar, revertir, confirmar y previsualizar fielmente lugar y evento", async ({
  page,
}) => {
  await login(page, env.E2E_LOGIN_EMAIL!);

  // 1. Crear lugar: el mapa interactivo está disponible desde el inicio sin pedir coordenadas manuales
  await page.goto("/dashboard/gestion/lugares/nuevo");
  const mapRegion = page.getByRole("region", { name: "Mapa de lugares" });
  await expect(mapRegion).toBeVisible();

  // Simular geocodificación inversa determinista para validar resumen, cancelar y confirmar
  await page.route("**/api/v1/locations/reverse**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          type: "ADDRESS",
          label: "Calle 50 # 45-20, Medellín",
          address: "Calle 50 # 45-20",
          city: "Medellín",
          region: "Antioquia",
          latitude: 6.245,
          longitude: -75.57,
          source: "GEOAPIFY",
        },
      }),
    }),
  );

  await expect(mapRegion.locator(".maplibregl-canvas")).toBeVisible({ timeout: 15000 });
  await mapRegion.click({ position: { x: 180, y: 150 } });

  // Resumen de ubicación con dirección detectada y controles Confirmar / Cancelar
  await expect(page.getByText("Resumen de ubicación")).toBeVisible();
  await expect(page.getByText(/Calle 50 # 45-20/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirmar ubicación" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancelar cambio" })).toBeVisible();

  // Cancelar revierte al estado inicial sin ubicación marcada
  await page.getByRole("button", { name: "Cancelar cambio" }).click();
  await expect(page.getByLabel("Latitud")).toHaveValue("");

  // Nuevo clic y confirmar ubicación
  await mapRegion.click({ position: { x: 200, y: 160 } });
  await expect(page.getByRole("button", { name: "Confirmar ubicación" })).toBeVisible();
  await page.getByRole("button", { name: "Confirmar ubicación" }).click();
  await expect(page.getByText("Ubicación confirmada")).toBeVisible();
  await expect(page.getByLabel("Dirección", { exact: true })).toHaveValue("Calle 50 # 45-20");

  // Previsualización fiel de lugar (compartida con PlaceDetailView)
  await page.getByLabel("Nombre", { exact: true }).fill("Casa Cultural Mapa UI");
  await page
    .getByPlaceholder("Resume el contenido", { exact: false })
    .fill("Espacio cultural verificado con el nuevo selector interactivo.");
  await page.getByRole("button", { name: "Vista previa" }).click();
  const placePreview = page.getByRole("dialog", { name: "Vista previa" });
  await expect(placePreview.getByRole("heading", { name: "Casa Cultural Mapa UI" })).toBeVisible();
  await expect(placePreview.getByText("Calle 50 # 45-20").first()).toBeVisible();
  await expect(placePreview.getByRole("region", { name: "Mapa de vista previa" })).toBeVisible();
  await placePreview.getByRole("button", { name: "Volver a editar" }).click();

  // 2. Crear evento: al seleccionar lugar publicado muestra mapa del lugar y previsualización fiel
  await page.goto("/dashboard/gestion/eventos/nuevo");
  await page.getByLabel("Nombre", { exact: true }).fill("Encuentro Cultural Preview");
  await page
    .getByPlaceholder("Resume el contenido", { exact: false })
    .fill("Resumen de evento para comprobar la vista previa compartida con la página pública.");
  await page.getByRole("combobox", { name: "Lugar", exact: true }).click();
  await page.getByRole("option").nth(1).click();
  await expect(
    page.getByRole("region", { name: "Ubicación del lugar seleccionado" }),
  ).toBeVisible();
  await page.getByLabel("Inicio", { exact: true }).fill("2030-05-10T15:00");
  await page.getByLabel("Fin", { exact: true }).fill("2030-05-10T17:00");

  await page.getByRole("button", { name: "Vista previa" }).click();
  const eventPreview = page.getByRole("dialog", { name: "Vista previa" });
  await expect(
    eventPreview.getByRole("heading", { name: "Encuentro Cultural Preview" }),
  ).toBeVisible();
  await expect(eventPreview.getByText("Entrada libre")).toBeVisible();
  await expect(eventPreview.getByText("Fechas y horarios")).toBeVisible();
  await expect(eventPreview.getByText("Próxima")).toBeVisible();
  await eventPreview.getByRole("button", { name: "Volver a editar" }).click();

  // 3. Responsive en móvil (390px): sin desbordamiento horizontal en creación de lugar y evento
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["/dashboard/gestion/lugares/nuevo", "/dashboard/gestion/eventos/nuevo"]) {
    await page.goto(route);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  }
});
