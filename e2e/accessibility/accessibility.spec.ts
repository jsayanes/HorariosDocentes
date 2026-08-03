import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { openProtectedLocalSchedule } from "../fixtures/local-schedule";

const wcagTags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function expectNoSeriousOrCriticalViolations(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(wcagTags)
    .include("main")
    .analyze();
  const blocking = result.violations
    .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      targets: violation.nodes.map((node) => node.target),
    }));

  expect(blocking).toEqual([]);
}

test("la consulta pública inicial no tiene violaciones graves de WCAG A/AA", async ({ page }) => {
  await page.addInitScript(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Horario planificado" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Habilitar edición protegida" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: /navegación principal/i })).toHaveCount(0);
  await expect(page.getByText(/contraseña local/i)).toHaveCount(0);
  await expectNoSeriousOrCriticalViolations(page);
});

test("el planificador protegido conserva labels, contraste semántico y anuncios accesibles", async ({ page }) => {
  await openProtectedLocalSchedule(page);
  await expectNoSeriousOrCriticalViolations(page);

  const card = page.getByLabel(/1.º BD, Matemática, Liceo N.º 12 Dr. Luis Batlle/i).first();
  await expect(card).toContainText("1.º BD");
  await expect(card).toContainText("Matemática");
  await expect(card).toContainText("Liceo 12");
  await expect(card.getByRole("button", { name: "Mover Matemática" })).toBeVisible();
  await expect(page.locator("[data-schedule-dnd-announcement]")).toHaveAttribute("aria-atomic", "true");
});

test("el diálogo devuelve el foco al disparador y la grilla sigue siendo usable al 200 %", async ({ page }) => {
  await openProtectedLocalSchedule(page);
  const trigger = page.getByRole("button", { name: "Clase extraordinaria" });
  await trigger.focus();
  await trigger.press("Enter");
  await expect(page.getByRole("dialog", { name: "Agregar clase extraordinaria" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();

  await page.evaluate(() => {
    document.documentElement.style.zoom = "2";
  });
  const grid = page.getByLabel("Grilla semanal, desplazable horizontalmente");
  const scrollMetrics = await grid.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
  expect(scrollMetrics.scrollWidth).toBeGreaterThan(scrollMetrics.clientWidth);
  await grid.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect.poll(() => grid.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);

  const controlSizes = await page.locator(".schedule-card-control").evaluateAll((controls) =>
    controls.map((control) => {
      const rect = control.getBoundingClientRect();
      return { height: rect.height, width: rect.width };
    }),
  );
  expect(controlSizes).not.toEqual([]);
  expect(controlSizes.every((size) => size.width >= 32 || size.height >= 32)).toBe(true);
});
