// @vitest-environment jsdom

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ScheduleApplication } from "@/application/schedule";
import { PrototypeDataProvider } from "@/presentation/providers/prototype-data-provider";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { createScheduleTestApplication } from "@/test/schedule-test-utils";
import { createUnlockedScheduleTestComposition } from "@/test-utils/create-unlocked-schedule-test-composition";
import { parseLocalTime } from "@/domain/schedule/value-objects/local-time";
import { getWeekStart } from "@/domain/schedule/dates";

const runtime = vi.hoisted(() => ({ application: undefined as unknown as ScheduleApplication, compositionFactory: undefined as ReturnType<typeof createUnlockedScheduleTestComposition>["compositionFactory"] | undefined }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/config/prototype-composition", () => ({
  get scheduleApplication() { return runtime.application; },
}));
vi.mock("sonner", () => ({ toast }));

import { SchedulePlanner } from "./schedule-planner";

async function renderSchedulePlanner(snapshot = createInitialScheduleSnapshot()) {
  const currentWeekStart = getWeekStart(new Date());
  const harness = createScheduleTestApplication({
    ...snapshot,
    weeklyChanges: snapshot.weeklyChanges.map((change) => ({ ...change, weekStart: currentWeekStart })),
  });
  runtime.application = harness.application;
  runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
  const rendered = render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  return { ...harness, user: userEvent.setup(), ...rendered };
}

describe("SchedulePlanner", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("informa una semana efectiva vacía sin tarjetas ni cambios temporales", async () => {
    const empty = createInitialScheduleSnapshot();
    empty.baseClasses = [];
    empty.weeklyChanges = [];
    await renderSchedulePlanner(empty);

    expect(screen.getByText("No hay clases visibles en esta semana.")).toHaveAttribute("role", "status");
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(screen.getByText("No hay cambios temporales en esta semana.")).toBeInTheDocument();
    expect(screen.queryByText("Movimiento")).not.toBeInTheDocument();
    expect(screen.queryByText("Cancelación")).not.toBeInTheDocument();
    const changesPanel = screen.getByText("Cambios de la semana").closest('[data-slot="card"]');
    expect(changesPanel?.querySelectorAll("article")).toHaveLength(0);
  });

  it("renderiza el panel con movimiento, cancelación, extraordinaria y sus datos", async () => {
    await renderSchedulePlanner();
    expect(screen.getByRole("heading", { name: "Planificador semanal" })).toBeInTheDocument();
    expect(screen.getByText("3 cambios temporales", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Movimiento")).toBeInTheDocument();
    expect(screen.getByText("Cancelación")).toBeInTheDocument();
    expect(screen.getAllByText("Clase extraordinaria")).toHaveLength(2);
    expect(screen.getByText(/Lunes · Primera hora → Miércoles · Quinta hora/)).toBeInTheDocument();
    expect(screen.getByText(/Notas: Cambio coordinado/)).toBeInTheDocument();
    expect(screen.getByText("UTU Informática Buceo")).toBeInTheDocument();
  });

  it("crea una extraordinaria, la muestra en la semana efectiva y conserva las clases base", async () => {
    const { user, repository } = await renderSchedulePlanner();
    expect(screen.getByRole("heading", { name: "Planificador semanal" })).toBeInTheDocument();
    const beforeBase = await repository.listBaseClasses();
    await user.click(screen.getByRole("button", { name: "Clase extraordinaria" }));
    expect(await screen.findByRole("dialog", { name: "Agregar clase extraordinaria" })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Día"), "sunday");
    await user.type(screen.getByLabelText("Notas"), "Ensayo semanal");
    await user.click(screen.getByRole("button", { name: "Guardar clase" }));

    expect(await screen.findByText("4 cambios temporales", { exact: false })).toBeInTheDocument();
    expect(screen.getByText(/Notas: Ensayo semanal/)).toBeInTheDocument();
    expect(await repository.listBaseClasses()).toEqual(beforeBase);
  });

  it("conserva el formulario de extraordinaria ante solapamiento y permite corregir a una franja adyacente", async () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === "clase-01");
    snapshot.timeSlots = snapshot.timeSlots.map((slot) =>
      slot.id === "franja-02" ? { ...slot, startTime: validTime("08:10") } : slot,
    );
    const { user, repository } = await renderSchedulePlanner(snapshot);
    const beforeBase = await repository.listBaseClasses();

    await user.click(screen.getByRole("button", { name: "Clase extraordinaria" }));
    const dialog = await screen.findByRole("dialog", { name: "Agregar clase extraordinaria" });
    await user.selectOptions(within(dialog).getByLabelText("Día"), "monday");
    await user.selectOptions(within(dialog).getByLabelText("Franja"), "franja-01");
    await user.type(within(dialog).getByLabelText("Notas"), "Extra conflictiva");
    await user.click(within(dialog).getByRole("button", { name: "Guardar clase" }));

    expect(toast.error).toHaveBeenCalledWith("No se puede guardar: el horario se superpone con otra clase.");
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Agregar clase extraordinaria" })).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Franja")).toHaveValue("franja-01");
    expect(within(dialog).getByLabelText("Notas")).toHaveValue("Extra conflictiva");
    expect(await repository.listWeeklyChanges()).toEqual([]);
    expect(await repository.listBaseClasses()).toEqual(beforeBase);
    expect(screen.queryByText(/Notas: Extra conflictiva/)).not.toBeInTheDocument();

    await user.selectOptions(within(dialog).getByLabelText("Franja"), "franja-02");
    await user.click(within(dialog).getByRole("button", { name: "Guardar clase" }));

    expect(screen.queryByRole("dialog", { name: "Agregar clase extraordinaria" })).not.toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith("Clase extraordinaria guardada.");
    const changes = await repository.listWeeklyChanges();
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ type: "extra", notes: "Extra conflictiva", timeSlotId: "franja-02" });
    expect(await repository.listBaseClasses()).toEqual(beforeBase);
    expect(await screen.findByText(/Notas: Extra conflictiva/)).toBeInTheDocument();
  });

  it("cancela una clase base y refleja el cambio semanal sin alterar la base", async () => {
    const { user, repository } = await renderSchedulePlanner();
    expect(screen.getByRole("heading", { name: "Planificador semanal" })).toBeInTheDocument();
    const before = await repository.findBaseClass("clase-02" as never);
    const classCard = document.querySelector<HTMLElement>("[data-schedule-draggable-id='schedule-item:base:clase-02']");
    if (!classCard) throw new Error("No se encontró la clase base esperada.");
    await user.click(within(classCard).getByRole("button", { name: /Acciones de/ }));
    await user.click(screen.getByRole("menuitem", { name: "Cancelar" }));
    expect(await screen.findByRole("dialog", { name: "Cancelar clase esta semana" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Notas (opcionales)"), "Ausencia docente");
    await user.click(screen.getByRole("button", { name: "Guardar cancelación" }));

    expect(await screen.findByText("4 cambios temporales", { exact: false })).toBeInTheDocument();
    expect(screen.getByText(/Notas: Ausencia docente/)).toBeInTheDocument();
    expect(await repository.findBaseClass("clase-02" as never)).toEqual(before);
  });

  it("abre la restauración, conserva el diálogo ante fallo y permite reintentar", async () => {
    const { user, repository } = await renderSchedulePlanner();
    expect(screen.getByRole("heading", { name: "Planificador semanal" })).toBeInTheDocument();
    const beforeBase = await repository.listBaseClasses();
    await user.click(screen.getByRole("button", { name: "Restaurar semana" }));
    const dialog = await screen.findByRole("alertdialog", { name: "¿Restaurar esta semana?" });
    expect(within(dialog).getByText("1 movimientos")).toBeInTheDocument();
    expect(within(dialog).getByText("1 cancelaciones")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Simular fallo" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("No se pudo restaurar");
    expect(await repository.listWeeklyChanges()).toHaveLength(3);
    await user.click(within(dialog).getByRole("button", { name: "Restaurar semana" }));

    expect(await screen.findByText("No hay cambios temporales en esta semana.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restaurar semana" })).toBeDisabled();
    expect(await repository.listBaseClasses()).toEqual(beforeBase);
  });

  it("aísla los cambios por semana al navegar y vuelve a hoy", async () => {
    const { user } = await renderSchedulePlanner();
    expect(screen.getByRole("heading", { name: "Planificador semanal" })).toBeInTheDocument();
    expect(screen.getByText("3 cambios temporales", { exact: false })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Semana siguiente" }));
    expect(await screen.findByText("No hay cambios temporales en esta semana.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Hoy" }));
    expect(await screen.findByText("3 cambios temporales", { exact: false })).toBeInTheDocument();
  });
});

function validTime(value: string) {
  const result = parseLocalTime(value);
  if (!result.ok) throw result.error;
  return result.value;
}
