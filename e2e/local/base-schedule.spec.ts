import { expect, test } from "@playwright/test";
import { openProtectedLocalSchedule } from "../fixtures/local-schedule";

test("crea, edita y elimina una clase del horario base conservando los colores", async ({ page }) => {
  await openProtectedLocalSchedule(page);
  const mobileNavigation = page.getByRole("button", { name: "Abrir navegación" });
  if (await mobileNavigation.isVisible()) await mobileNavigation.click();
  await page.getByRole("link", { name: "Horario base" }).click();
  await expect(page.getByRole("heading", { name: "Horario base" })).toBeVisible();
  const baseCards = page.locator("[data-schedule-draggable-id^='schedule-item:base:']");
  const initialCardCount = await baseCards.count();

  await page.getByRole("button", { name: "Agregar clase base" }).click();
  const createDialog = page.getByRole("dialog", { name: "Agregar clase base" });
  await createDialog.getByLabel("Día").selectOption("friday");
  await createDialog.getByLabel("Franja horaria").selectOption("franja-15");
  await createDialog.getByLabel("Notas (opcionales)").fill("Clase base E2E");
  await createDialog.getByRole("button", { name: "Guardar clase" }).click();
  await expect(page.getByText("Clase base guardada.")).toBeVisible();
  await expect(baseCards).toHaveCount(initialCardCount + 1);

  const createdCard = baseCards.last();
  await createdCard.hover();
  await createdCard.getByRole("button", { name: /Acciones de/ }).click();
  await page.getByRole("menuitem", { name: "Mover/editar" }).click();
  const editDialog = page.getByRole("dialog", { name: "Editar clase base" });
  await editDialog.getByLabel("Notas (opcionales)").fill("Clase base E2E editada");
  await editDialog.getByRole("button", { name: "Usar color heredado" }).click();
  await editDialog.getByRole("button", { name: "Guardar clase" }).click();
  await expect(page.getByText("Clase base guardada.")).toBeVisible();

  await createdCard.hover();
  await createdCard.getByRole("button", { name: /Acciones de/ }).click();
  await page.getByRole("menuitem", { name: "Eliminar" }).click();
  const deletionDialog = page.getByRole("alertdialog", { name: "¿Eliminar clase base?" });
  await deletionDialog.getByRole("button", { name: "Eliminar" }).click();
  await expect(page.getByText("Clase eliminada del horario base.")).toBeVisible();
  await expect(baseCards).toHaveCount(initialCardCount);
});

test("muestra y oculta sábado y domingo redistribuyendo las columnas en ambas vistas", async ({ page }) => {
  await openProtectedLocalSchedule(page);
  const mobileNavigation = page.getByRole("button", { name: "Abrir navegación" });
  if (await mobileNavigation.isVisible()) await mobileNavigation.click();
  await page.getByRole("link", { name: "Horario base" }).click();

  const grid = page.getByLabel("Grilla semanal, desplazable horizontalmente");
  const board = grid.locator(":scope > div");
  await expect(board).toHaveAttribute("style", /--schedule-day-count: 5/);

  await page.getByRole("checkbox", { name: "Mostrar sábado" }).check();
  await expect(board).toHaveAttribute("style", /--schedule-day-count: 6/);
  await expect(grid.getByText("Sábado", { exact: true })).toBeVisible();

  await page.getByRole("checkbox", { name: "Mostrar domingo" }).check();
  await expect(board).toHaveAttribute("style", /--schedule-day-count: 7/);
  await expect(grid.getByText("Domingo", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Ocultar ambos" }).click();
  await expect(board).toHaveAttribute("style", /--schedule-day-count: 5/);
  await expect(grid.getByText("Sábado", { exact: true })).toHaveCount(0);
  await expect(grid.getByText("Domingo", { exact: true })).toHaveCount(0);

  if (await mobileNavigation.isVisible()) await mobileNavigation.click();
  await page.getByRole("link", { name: "Planificador", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Mostrar sábado" })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Mostrar domingo" })).not.toBeChecked();
});
