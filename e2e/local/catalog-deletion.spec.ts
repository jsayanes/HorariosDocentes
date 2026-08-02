import { expect, test, type Page } from "@playwright/test";

import { openProtectedLocalSchedule } from "../fixtures/local-schedule";

async function deleteCatalogEntry(
  page: Page,
  section: "Grupos" | "Materias" | "Instituciones" | "Localidades",
  name: string,
) {
  const link = page.getByRole("link", { name: section, exact: true });
  if ((page.viewportSize()?.width ?? 1280) >= 1024) {
    await link.click();
  } else {
    await page.getByRole("button", { name: "Abrir navegación" }).click();
    const candidates = await link.all();
    const visibleLink = (
      await Promise.all(
        candidates.map(async (candidate) => ({
          candidate,
          visible: await candidate.isVisible(),
        })),
      )
    ).find((item) => item.visible)?.candidate;
    if (!visibleLink) throw new Error(`No se encontró el enlace visible ${section}.`);
    await visibleLink.click();
  }
  await expect(page.getByRole("heading", { name: section })).toBeVisible();
  const deleteButton = page.getByRole("button", { name: `Eliminar ${name}` });
  await deleteButton.click();
  const dialog = page.getByRole("alertdialog", {
    name: `¿Eliminar ${name}?`,
  });
  await expect(dialog).toContainText("forma atómica");
  await dialog
    .getByRole("button", { name: /Eliminar( todo lo relacionado)?$/ })
    .click();
  await expect(deleteButton).toHaveCount(0);
}

test("elimina Taller de Robótica, Programación, UTU Buceo y Montevideo resolviendo sus referencias", async ({
  page,
}) => {
  await openProtectedLocalSchedule(page);

  await deleteCatalogEntry(page, "Grupos", "Taller de Robótica");
  await deleteCatalogEntry(page, "Materias", "Programación");
  await deleteCatalogEntry(page, "Instituciones", "UTU Informática Buceo");
  await deleteCatalogEntry(page, "Localidades", "Montevideo");
});
