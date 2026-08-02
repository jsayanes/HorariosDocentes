import { expect, test } from "@playwright/test";

test("crea un almacenamiento local protegido y abre el planificador", async ({ page }) => {
  await page.addInitScript(() => {
    window.sessionStorage.setItem("planificador-docente.persistence-mode", "local");
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /protegé tus datos/i })).toBeVisible();
  await page.getByLabel("Contraseña", { exact: true }).fill("contraseña E2E segura");
  await page.getByLabel("Confirmar contraseña").fill("contraseña E2E segura");
  await page.getByRole("button", { name: /proteger mis datos/i }).click();
  await expect(page.getByRole("heading", { name: /tu actividad docente/i })).toBeVisible();

  await page.getByRole("link", { name: /abrir planificador/i }).click();
  await expect(page).toHaveURL(/\/planificador$/);
  await expect(page.getByRole("button", { name: /restaurar semana/i })).toBeVisible();
});
