import { expect, test } from "@playwright/test";

const roles = [
  {
    name: "USER",
    email: () => process.env.E2E_OUTSIDER_EMAIL,
    password: () => process.env.E2E_LOGIN_PASSWORD,
    visible: ["Mi perfil", "Favoritos"],
    hidden: ["Eventos", "Lugares", "Usuarios", "Categorías", "Imágenes"],
    contentMenu: false,
  },
  {
    name: "CREATOR",
    email: () => process.env.E2E_LOGIN_EMAIL,
    password: () => process.env.E2E_LOGIN_PASSWORD,
    visible: ["Mi perfil", "Favoritos", "Eventos", "Lugares", "Imágenes"],
    hidden: ["Usuarios", "Categorías"],
    contentMenu: true,
  },
  {
    name: "ADMIN",
    email: () => process.env.E2E_ADMIN_EMAIL,
    password: () => process.env.E2E_ADMIN_PASSWORD,
    visible: ["Mi perfil", "Favoritos", "Eventos", "Lugares", "Usuarios", "Categorías", "Imágenes"],
    hidden: [],
    contentMenu: true,
  },
];

for (const role of roles) {
  test("Dashboard y perfil de " + role.name, async ({ page }) => {
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    const viewports = [390, 768, 1024, 1366, 1440];

    const email = role.email();
    const password = role.password();
    if (!email || !password) {
      if (role.name === "ADMIN")
        test.skip(true, "Se requiere un ADMIN disponible o credenciales E2E configuradas");
      throw new Error("Faltan credenciales de fixture para el rol " + role.name + ".");
    }

    await page.goto("/login");
    await page.getByLabel("Correo electrónico").fill(email);
    await page.getByLabel("Contraseña", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Ingresar", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard(?:\/|$)/);
    await page.goto("/dashboard/perfil");

    const nav = page.getByRole("navigation", { name: "Navegación del Dashboard" });
    const sidebar = page.locator("aside").filter({ has: nav });
    await expect(nav.getByRole("link", { name: "Mi perfil", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    for (const label of role.visible)
      await expect(nav.getByRole("link", { name: label, exact: true })).toBeVisible();
    for (const label of role.hidden)
      await expect(nav.getByRole("link", { name: label, exact: true })).toHaveCount(0);

    const account = page.getByRole("complementary", { name: "Información de cuenta" });
    const activity = page.getByRole("region", { name: "Mi actividad" });
    await expect(account.getByText(email, { exact: true })).toBeVisible();
    expect(await account.locator("dd").count()).toBeGreaterThanOrEqual(4);
    await expect(
      account.getByText(
        (
          {
            USER: "Usuario",
            CREATOR: "Creador",
            ADMIN: "Administrador",
          } as Record<string, string>
        )[role.name],
        { exact: true },
      ),
    ).toBeVisible();
    await expect(activity.getByRole("link", { name: /Favoritos/ })).toHaveAttribute(
      "href",
      "/dashboard/favoritos",
    );
    await expect(activity.locator("strong")).toHaveCount(role.contentMenu ? 4 : 1);
    if (role.name !== "ADMIN") {
      await expect(activity.locator("strong")).toHaveText(
        role.name === "USER"
          ? ["0"]
          : role.name === "CREATOR"
            ? ["1", "1", "2", "0"]
            : ["0", "0", "0", "0"],
      );
    }
    await expect(activity.getByRole("link")).toHaveCount(["CREATOR"].includes(role.name) ? 3 : 1);
    await expect(page.getByRole("region", { name: "Administración" })).toHaveCount(
      role.name === "ADMIN" ? 1 : 0,
    );
    await account.getByRole("button", { name: "Editar perfil" }).press("Enter");
    await expect(page.getByRole("textbox", { name: /Nombre visible/ })).toBeFocused();
    expect(errors).toEqual([]);
    const userMenuButton = page.getByRole("banner").getByRole("button", { name: /Abrir menú de/ });
    await userMenuButton.click();
    const userMenu = page.getByRole("menu");
    await expect(userMenu.getByRole("menuitem", { name: "Mi cuenta" })).toBeVisible();
    await expect(userMenu.getByRole("menuitem", { name: "Favoritos" })).toBeVisible();
    if (role.contentMenu) {
      await expect(userMenu.getByRole("menuitem", { name: "Mis eventos" })).toBeVisible();
      await expect(userMenu.getByRole("menuitem", { name: "Mis lugares" })).toBeVisible();
    } else {
      await expect(userMenu.getByRole("menuitem", { name: "Mis eventos" })).toHaveCount(0);
      await expect(userMenu.getByRole("menuitem", { name: "Mis lugares" })).toHaveCount(0);
    }
    await page.keyboard.press("Escape");

    for (const width of viewports) {
      await page.setViewportSize({ width, height: 900 });
      if (process.env.CULTURA_CAPTURE_LAYOUTS === "1") {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: "/tmp/cultura-perfil-" + role.name + "-" + width + ".png",
          fullPage: true,
          mask: role.name === "ADMIN" ? [account, page.locator("form input")] : [],
        });
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        role.name + " no debe desbordar a " + width + "px",
      ).toBeLessThanOrEqual(width);
      const headerHeight = await page
        .getByRole("banner")
        .evaluate((element) => Math.round(element.getBoundingClientRect().height));
      if (width <= 860) {
        const mobileMenuBtn = page.getByRole("button", { name: "Abrir menú del panel" });
        await expect(mobileMenuBtn).toBeVisible();
        const barTop = await mobileMenuBtn.evaluate((element) =>
          Number.parseFloat(getComputedStyle(element.parentElement!).top),
        );
        expect(
          barTop,
          "barra móvil del dashboard no debe superponer el header a " + width + "px",
        ).toBeGreaterThanOrEqual(headerHeight);
        if (width === 390) {
          await mobileMenuBtn.click();
          const mobileNav = page.getByRole("navigation", {
            name: "Navegación del Dashboard móvil",
          });
          for (const label of role.visible)
            await expect(mobileNav.getByRole("link", { name: label, exact: true })).toBeVisible();
          for (const label of role.hidden)
            await expect(mobileNav.getByRole("link", { name: label, exact: true })).toHaveCount(0);
          await page.getByRole("button", { name: "Cerrar menú del panel" }).click();
        }
      } else {
        await expect(sidebar.getByRole("link", { name: "Ver sitio público" })).toBeVisible();
        const sidebarTop = await sidebar.evaluate((element) =>
          Number.parseFloat(getComputedStyle(element).top),
        );
        expect(
          sidebarTop,
          "sidebar no debe superponer el header a " + width + "px",
        ).toBeGreaterThanOrEqual(headerHeight);
      }
    }

    for (const label of role.visible) {
      const link = nav.getByRole("link", { name: label, exact: true });
      await link.click();
      await expect(link).toHaveAttribute("aria-current", "page");
    }

    await sidebar.getByRole("link", { name: "Ver sitio público" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Ingresar", exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole("banner")
      .getByRole("button", { name: /Abrir menú de/ })
      .click();
    await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Ingresar", exact: true }),
    ).toBeVisible();
  });
}

test("shell público: skip link, enlaces, footer y contenido corto", async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on("pageerror", (error) => hydrationErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") hydrationErrors.push(message.text());
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/acerca");
  const skipLink = page.getByRole("link", { name: "Saltar al contenido" });
  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeInViewport();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/acerca");
  const footer = await page.getByRole("contentinfo").boundingBox();
  expect(Math.abs((footer?.y ?? 0) + (footer?.height ?? 0) - 900)).toBeLessThanOrEqual(1);
  for (const [label, href] of [
    ["Eventos", "/eventos"],
    ["Lugares", "/lugares"],
    ["Categorías", "/categorias"],
    ["Ingresar", "/login"],
    ["Privacidad", "/privacidad"],
    ["Términos", "/terminos"],
  ]) {
    await expect(page.getByRole("contentinfo").getByRole("link", { name: label })).toHaveAttribute(
      "href",
      href,
    );
  }
  expect(hydrationErrors).toEqual([]);
});
