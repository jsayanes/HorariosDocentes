import { expect, test, type Page } from "@playwright/test";

type CloudUser = {
  email: string;
  password: string;
  expectedCatalog: string;
  hiddenCatalog: string;
};

const users: readonly CloudUser[] = [
  {
    email: "user-a@example.test",
    password: "local-password-a",
    expectedCatalog: "Materia A",
    hiddenCatalog: "Materia B",
  },
  {
    email: "user-b@example.test",
    password: "local-password-b",
    expectedCatalog: "Materia B",
    hiddenCatalog: "Materia A",
  },
];

async function signIn(page: Page, user: CloudUser) {
  await page.addInitScript(() => {
    window.sessionStorage.setItem("planificador-docente.persistence-mode", "cloud");
    window.localStorage.clear();
  });
  await page.goto("/planificador");
  await expect(page.getByRole("heading", { name: "Iniciar sesión cloud" })).toBeVisible();
  await page.getByLabel("Correo").fill(user.email);
  await page.getByLabel("Contraseña").fill(user.password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page.getByRole("heading", { name: "Planificador semanal" })).toBeVisible();
}

for (const user of users) {
  test(`la sesión cloud de ${user.email} sólo muestra sus propios catálogos`, async ({ page }) => {
    await signIn(page, user);
    const mobileNavigation = page.getByRole("button", { name: "Abrir navegación" });
    if (await mobileNavigation.isVisible()) await mobileNavigation.click();
    await page.getByRole("link", { name: "Materias" }).click();
    await expect(page.getByRole("heading", { name: "Materias" })).toBeVisible();
    await expect(page.getByText(user.expectedCatalog)).toBeVisible();
    await expect(page.getByText(user.hiddenCatalog)).not.toBeVisible();
  });
}
