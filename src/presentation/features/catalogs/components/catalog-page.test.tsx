// @vitest-environment jsdom

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ScheduleApplication } from "@/application/schedule";
import { PrototypeDataProvider } from "@/presentation/providers/prototype-data-provider";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { createScheduleTestApplication } from "@/test/schedule-test-utils";
import { createUnlockedScheduleTestComposition } from "@/test-utils/create-unlocked-schedule-test-composition";

const runtime = vi.hoisted(() => ({
  application: undefined as unknown as ScheduleApplication,
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/config/prototype-composition", () => ({
  get scheduleApplication() {
    return runtime.application;
  },
}));
vi.mock("sonner", () => ({ toast }));

import { CatalogPage } from "./catalog-page";

describe("CatalogPage: eliminación de referencias", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("explica el impacto, permite cancelar y elimina atómicamente Taller de Robótica", async () => {
    const harness = createScheduleTestApplication(createInitialScheduleSnapshot());
    runtime.application = harness.application;
    const compositionFactory = createUnlockedScheduleTestComposition({
      application: harness.application,
      repository: harness.repository,
    }).compositionFactory;
    const user = userEvent.setup();
    render(
      <PrototypeDataProvider compositionFactory={compositionFactory}>
        <CatalogPage kind="groups" />
      </PrototypeDataProvider>,
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    const before = await harness.repository.getSnapshot();

    await user.click(
      screen.getByRole("button", { name: "Eliminar Taller de Robótica" }),
    );
    let dialog = await screen.findByRole("alertdialog", {
      name: "¿Eliminar Taller de Robótica?",
    });
    expect(dialog).toHaveTextContent("clase");
    expect(dialog).toHaveTextContent("forma atómica");
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(await harness.repository.getSnapshot()).toEqual(before);

    await user.click(
      screen.getByRole("button", { name: "Eliminar Taller de Robótica" }),
    );
    dialog = await screen.findByRole("alertdialog", {
      name: "¿Eliminar Taller de Robótica?",
    });
    await user.click(
      within(dialog).getByRole("button", {
        name: "Eliminar todo lo relacionado",
      }),
    );

    const after = await harness.repository.getSnapshot();
    expect(after.groups.some((item) => item.name === "Taller de Robótica")).toBe(
      false,
    );
    expect(after.baseClasses.length).toBeLessThan(before.baseClasses.length);
    expect(toast.success).toHaveBeenCalledWith(
      "grupo y sus datos relacionados fueron eliminados.",
    );
  });

  it("permite crear referencias sin abandonar el formulario de grupo", async () => {
    const harness = createScheduleTestApplication(createInitialScheduleSnapshot());
    runtime.application = harness.application;
    const compositionFactory = createUnlockedScheduleTestComposition({
      application: harness.application,
      repository: harness.repository,
    }).compositionFactory;
    const user = userEvent.setup();
    render(<PrototypeDataProvider compositionFactory={compositionFactory}><CatalogPage kind="groups" /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });

    await user.click(screen.getByRole("button", { name: "Agregar grupo" }));
    const dialog = await screen.findByRole("dialog", { name: "Agregar grupo" });
    expect(within(dialog).getByRole("button", { name: "Nueva institución" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Nueva materia" })).toBeInTheDocument();
  });
});
