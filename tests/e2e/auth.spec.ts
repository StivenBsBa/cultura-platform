import { test, expect } from "@playwright/test";
test("registro muestra formulario", async ({ page }) => {
  await page.goto("/registro");
  await expect(page.getByRole("heading", { name: "Crea tu cuenta" })).toBeVisible();
});

test("registro muestra la validación cuando las contraseñas no coinciden", async ({ page }) => {
  await page.goto("/registro");
  await page.getByLabel("Nombre", { exact: true }).fill("Prueba de validación");
  await page.getByLabel("Correo electrónico").fill("validacion@example.test");
  await page.getByLabel("Contraseña", { exact: true }).fill("Prueba-segura-123");
  await page.getByLabel("Confirmar contraseña").fill("Otra-contraseña-123");
  await page.getByRole("button", { name: "Registrarme" }).click();
  await expect(page.getByText("Las contraseñas no coinciden.", { exact: true })).toBeVisible();
});

test("el acceso de visitante ofrece un único enlace Ingresar en escritorio y móvil", async ({
  page,
}) => {
  const header = page.getByRole("banner");
  for (const width of [390, 768, 1024, 1366, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(header.getByRole("link", { name: "Ingresar", exact: true })).toHaveCount(1);
    await expect(header.getByRole("link", { name: "Ingresar", exact: true })).toHaveAttribute(
      "href",
      "/login",
    );
    await expect(header.getByRole("link", { name: "Registrarse", exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
});

test("el selector cambia entre login y registro conservando el callbackUrl", async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on("pageerror", (error) => {
    if (/hydration|server rendered|didn't match/i.test(error.message))
      hydrationErrors.push(error.message);
  });
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /hydration|server rendered|didn't match/i.test(message.text())
    )
      hydrationErrors.push(message.text());
  });

  for (const width of [390, 768, 1024, 1366, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/login?callbackUrl=%2Fdashboard%2Ffavoritos");
    const navigation = page.getByRole("navigation", { name: "Opciones de autenticación" });
    const login = navigation.getByRole("link", { name: "Iniciar sesión" });
    const register = navigation.getByRole("link", { name: "Registrarse" });
    await expect(login).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Bienvenido nuevamente" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );

    await register.click();
    await expect(page).toHaveURL(/\/registro\?callbackUrl=%2Fdashboard%2Ffavoritos$/);
    await expect(register).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Crea tu cuenta" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );

    await login.click();
    await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fdashboard%2Ffavoritos$/);
    await expect(login).toHaveAttribute("aria-current", "page");
  }

  expect(hydrationErrors).toEqual([]);
});

test("páginas legales y de autenticación no desbordan en móvil", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  for (const [path, heading] of [
    ["/", "Encuentra historias para vivir cerca de ti."],
    ["/acerca", "Acerca de Cultura Platform"],
    ["/privacidad", "Privacidad"],
    ["/terminos", "Términos de uso"],
    ["/login", "Bienvenido nuevamente"],
    ["/registro", "Crea tu cuenta"],
  ]) {
    const response = await page.goto(path);
    expect(response?.ok(), `${path} debe responder correctamente`).toBeTruthy();
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
      `${path} no debe desbordar horizontalmente`,
    ).toBeTruthy();
  }
});

test("alias y rutas protegidas devuelven al login sin sesión", async ({ page }) => {
  for (const path of ["/dashboard", "/dashboard/eventos", "/dashboard/eventos/nuevo"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login\?callbackUrl=/);
  }
});

test("login con credenciales reales redirige al dashboard", async ({ page }) => {
  const email = process.env.E2E_LOGIN_EMAIL;
  const password = process.env.E2E_LOGIN_PASSWORD;

  test.skip(!email || !password, "Requiere credenciales de prueba configuradas en el entorno.");

  await page.goto("/login");
  await page.getByLabel("Correo electrónico").fill(email!);
  await page.getByLabel("Contraseña", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Ingresar" }).click();

  await expect(page).toHaveURL(/\/dashboard(?:\/|$)/);
});

test("cabeceras de documento, nonce por petición y cookies de NextAuth", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (entry) => {
    if (/content security policy/i.test(entry.text())) violations.push(entry.type());
  });
  const response = await page.goto("/login");
  const headers = response!.headers();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  const policy = headers["content-security-policy"];
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).toContain("'strict-dynamic'");
  expect(policy).not.toContain("'unsafe-eval'");
  await expect(page.getByLabel("Correo electrónico")).toBeVisible();
  await page.request.get("/api/auth/csrf");
  const cookie = (await page.context().cookies()).find((c) => c.name.endsWith("csrf-token"));
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe("Lax");
  expect(cookie?.secure).toBe(page.url().startsWith("https:"));
  expect((await page.reload())!.headers()["content-security-policy"]).not.toBe(policy);
  await page.getByLabel("Correo electrónico").focus();
  expect(violations).toEqual([]);
});
