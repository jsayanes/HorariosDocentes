import { expect, test } from "@playwright/test";
import { openProtectedLocalSchedule } from "../fixtures/local-schedule";

async function openProtectedDemoWeek(page: Parameters<typeof openProtectedLocalSchedule>[0]) {
  await openProtectedLocalSchedule(page);
  const target = new Date("2026-07-20T12:00:00");
  const today = new Date();
  const currentMonday = new Date(today);
  currentMonday.setHours(12, 0, 0, 0);
  currentMonday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const weekDifference = Math.round((currentMonday.getTime() - target.getTime()) / (7 * 24 * 60 * 60 * 1000));
  const buttonName = weekDifference > 0 ? "Semana anterior" : "Semana siguiente";
  for (let index = 0; index < Math.abs(weekDifference); index += 1) {
    await page.getByRole("button", { name: buttonName }).click();
  }
  await expect(page.getByText(/20 jul\. al 26 jul\./i)).toBeVisible();
}

test("restaurar semana permite cancelar y luego elimina todos los cambios sin alterar la grilla base", async ({ page }) => {
  await openProtectedDemoWeek(page);
  await expect(page.getByText(/1 movidas/)).toBeVisible();
  await expect(page.getByText(/1 canceladas/)).toBeVisible();
  await expect(page.getByText(/1 extraordinarias/)).toBeVisible();

  await page.getByRole("button", { name: "Restaurar semana" }).click();
  const restoreDialog = page.getByRole("alertdialog", { name: "¿Restaurar esta semana?" });
  await expect(restoreDialog).toBeVisible();
  await restoreDialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByText(/3 cambios temporales/)).toBeVisible();

  await page.getByRole("button", { name: "Restaurar semana" }).click();
  await restoreDialog.getByRole("button", { name: "Restaurar semana" }).click();
  await expect(page.getByText("Semana restaurada al horario base.")).toBeVisible();
  await expect(page.getByText(/0 cambios temporales/)).toBeVisible();
  await expect(page.getByText("No hay cambios temporales en esta semana.")).toBeVisible();
  await expect(page.getByLabel(/1.º BD, Matemática.*Horario base/i).first()).toBeVisible();
});

test("crea y elimina una clase extraordinaria sin modificar el horario base", async ({ page }) => {
  await openProtectedDemoWeek(page);
  await page.getByRole("button", { name: "Clase extraordinaria" }).click();
  await page.locator("#extra-day").selectOption("sunday");
  await page.locator("#extra-slot").selectOption("franja-01");
  await page.locator("#extra-notes").fill("Prueba E2E extraordinaria");
  await page.getByRole("button", { name: "Guardar clase" }).click();
  await expect(page.getByText("Clase extraordinaria guardada.")).toBeVisible();
  await expect(page.getByText(/2 extraordinarias/)).toBeVisible();
  await expect(page.getByText("Prueba E2E extraordinaria")).toBeVisible();

  await page.getByRole("button", { name: "Editar" }).last().click();
  const editDialog = page.getByRole("dialog", { name: "Editar clase extraordinaria" });
  await editDialog.locator("#extra-notes").fill("Prueba E2E extraordinaria editada");
  await editDialog.getByRole("button", { name: "Guardar clase" }).click();
  await expect(page.getByText("Clase extraordinaria actualizada.")).toBeVisible();
  await expect(page.getByText("Prueba E2E extraordinaria editada")).toBeVisible();

  await page.getByRole("button", { name: "Eliminar extraordinaria" }).last().click();
  await page.getByRole("button", { name: "Eliminar extraordinaria" }).last().click();
  await expect(page.getByText("Clase extraordinaria eliminada.")).toBeVisible();
  await expect(page.getByText(/1 extraordinarias/)).toBeVisible();
  await expect(page.getByLabel(/1.º BD, Matemática.*Horario base/i).first()).toBeVisible();
});

test("bloquea un movimiento que se solapa y conserva la clase en su origen", async ({ page }) => {
  await openProtectedDemoWeek(page);
  const baseCard = page.getByLabel(/1.º BD, Matemática.*Horario base/i).first();
  await baseCard.hover();
  await baseCard.getByRole("button", { name: /Acciones de/ }).click();
  await page.getByRole("menuitem", { name: "Mover/editar" }).click();
  await page.locator("#move-day").selectOption("monday");
  await page.locator("#move-slot").selectOption("franja-02");
  await page.getByRole("button", { name: "Guardar movimiento" }).click();
  await expect(page.getByText("No se puede guardar: el horario se superpone con otra clase.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Mover clase esta semana" })).toBeVisible();
  await expect(baseCard).toBeVisible();
});

test("mueve una clase a una franja libre mediante DnD por teclado", async ({ page }) => {
  await openProtectedDemoWeek(page);
  const movedCard = page.getByLabel(/1.º BD, Matemática.*movida esta semana/i).first();
  const dragHandle = movedCard.getByRole("button", { name: "Mover Matemática" });
  const announcement = page.locator("[data-schedule-dnd-announcement]");

  await dragHandle.press("Space");
  await expect(movedCard).toHaveAttribute("data-dragging", "true");
  await expect(announcement).toContainText("Comenzaste a mover Matemática");
  await dragHandle.press("ArrowRight");
  await expect(announcement).toContainText("Destino jueves");
  await dragHandle.press("Space");

  await expect(page.getByText("Movimiento semanal guardado.")).toBeVisible();
  const destination = page.locator("[data-schedule-droppable-id='schedule-slot:thursday:franja-05']");
  await expect(destination.getByLabel(/1.º BD, Matemática.*movida esta semana/i)).toBeVisible();
  await expect(page.getByText(/Jueves · Quinta hora/)).toBeVisible();
});

test("cancela y revierte una clase individual sin alterar el horario base", async ({ page }) => {
  await openProtectedDemoWeek(page);
  const baseCard = page.getByLabel(/2.º EMT Informática, Programación.*horario base/i).first();

  await baseCard.hover();
  await baseCard.getByRole("button", { name: "Acciones de Programación" }).click();
  await page.getByRole("menuitem", { name: "Cancelar" }).click();
  const cancellationDialog = page.getByRole("dialog", { name: "Cancelar clase esta semana" });
  await cancellationDialog.getByLabel("Notas (opcionales)").fill("Cancelación E2E individual");
  await cancellationDialog.getByRole("button", { name: "Guardar cancelación" }).click();

  await expect(page.getByText("Clase cancelada únicamente para esta semana.")).toBeVisible();
  await expect(page.getByText(/2 canceladas/)).toBeVisible();
  const cancelledCell = page.locator("[data-schedule-droppable-id='schedule-slot:monday:franja-02']");
  await expect(cancelledCell.getByText("Cancelada esta semana")).toBeVisible();
  await expect(page.getByText("Cancelación E2E individual")).toBeVisible();

  await page.getByRole("button", { name: "Revertir cancelación" }).last().click();
  const revertDialog = page.getByRole("alertdialog", { name: "¿Revertir cancelación semanal?" });
  await revertDialog.getByRole("button", { name: "Revertir cancelación" }).click();
  await expect(page.getByText("Cancelación semanal revertida.")).toBeVisible();
  await expect(page.getByText(/1 canceladas/)).toBeVisible();
  await expect(page.getByLabel(/2.º EMT Informática, Programación.*horario base/i).first()).toBeVisible();
});
