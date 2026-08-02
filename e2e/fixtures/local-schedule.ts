import { expect, type Page } from "@playwright/test";

export async function openProtectedLocalSchedule(page: Page) {
  await page.addInitScript(() => {
    window.sessionStorage.setItem("planificador-docente.persistence-mode", "local");
  });
  await page.goto("/");
  const createScreen = page.getByRole("heading", { name: /protegé tus datos/i });
  const unlockScreen = page.getByRole("heading", { name: /desbloqueá tus datos/i });

  await expect(createScreen.or(unlockScreen)).toBeVisible();
  await page.getByLabel("Contraseña", { exact: true }).fill("contraseña E2E segura");

  if (await createScreen.isVisible()) {
    await page.getByLabel("Confirmar contraseña").fill("contraseña E2E segura");
    await page.getByRole("button", { name: /proteger mis datos/i }).click();
  } else {
    await page.getByRole("button", { name: "Desbloquear" }).click();
  }
  await expect(page.getByRole("heading", { name: /tu actividad docente/i })).toBeVisible();
  await page.getByRole("link", { name: /abrir planificador/i }).click();
  await expect(page.getByRole("heading", { name: "Planificador semanal" })).toBeVisible();
}
