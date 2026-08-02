// @vitest-environment jsdom

import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ScheduleApplication } from "@/application/schedule";
import { PrototypeDataProvider } from "@/presentation/providers/prototype-data-provider";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { createFailOnceSaveWeeklyChangeRepository } from "@/test/fail-once-save-weekly-change-repository";
import { alignWeeklyChangesWithCurrentWeek, createScheduleTestApplication } from "@/test/schedule-test-utils";
import { createUnlockedScheduleTestComposition } from "@/test-utils/create-unlocked-schedule-test-composition";
import { MemoryScheduleRepository } from "@/infrastructure/memory/memory-schedule-repository";
import type { ScheduleRepository } from "@/domain/schedule/repository";

const runtime = vi.hoisted(() => ({ application: undefined as unknown as ScheduleApplication, compositionFactory: undefined as ReturnType<typeof createUnlockedScheduleTestComposition>["compositionFactory"] | undefined }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("@/config/prototype-composition", () => ({ get scheduleApplication() { return runtime.application; } }));
vi.mock("sonner", () => ({ toast }));
import { SchedulePlanner } from "./schedule-planner";

async function renderSchedulePlannerForTest(options: { repository?: ScheduleRepository; snapshot?: ReturnType<typeof createInitialScheduleSnapshot> } = {}) {
  toast.success.mockClear();
  toast.error.mockClear();
  const snapshot = alignWeeklyChangesWithCurrentWeek(options.snapshot ?? createInitialScheduleSnapshot());
  if (!options.snapshot) { snapshot.weeklyChanges = []; snapshot.baseClasses = [snapshot.baseClasses[0]]; }
  const harness = createScheduleTestApplication(snapshot, { repository: options.repository });
  runtime.application = harness.application;
  runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
  render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
  return { ...harness, user: userEvent.setup(), base: snapshot.baseClasses[0] };
}

describe("SchedulePlanner: movimiento semanal básico", () => {
  beforeEach(() => vi.clearAllMocks());
  it("muestra la clase base, el panel vacío y la acción de mover", async () => {
    await renderSchedulePlannerForTest();
    expect(screen.getByRole("heading", { name: "Planificador semanal" })).toBeInTheDocument();
    expect(screen.getByText(/0 cambios temporales/)).toBeInTheDocument();
    expect(screen.getByText("No hay cambios temporales en esta semana.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Acciones de/ })).toBeInTheDocument();
  });

  it("monta el planificador con un repository controlado inyectado", async () => {
    const snapshot = alignWeeklyChangesWithCurrentWeek(createInitialScheduleSnapshot());
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = [snapshot.baseClasses[0]];
    const memoryRepository = new MemoryScheduleRepository(snapshot);
    const controlled = createFailOnceSaveWeeklyChangeRepository(memoryRepository);
    await renderSchedulePlannerForTest({ snapshot, repository: controlled.repository });
    expect(screen.getByRole("article", { name: /1.º BD, Matemática/ })).toBeInTheDocument();
  });

  it("muestra un movimiento previamente guardado a través del repository delegado", async () => {
    const snapshot = alignWeeklyChangesWithCurrentWeek(createInitialScheduleSnapshot());
    const existing = snapshot.weeklyChanges.find((item) => item.type === "move");
    if (!existing || existing.type !== "move") throw new Error("Falta el movimiento de fixture.");
    snapshot.weeklyChanges = [existing];
    snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === existing.baseClassId);
    const memoryRepository = new MemoryScheduleRepository(snapshot);
    const stored = await memoryRepository.listWeeklyChanges();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ id: existing.id, targetDayOfWeek: existing.targetDayOfWeek, notes: existing.notes });
    const baseBefore = await memoryRepository.findBaseClass(existing.baseClassId);
    const controlled = createFailOnceSaveWeeklyChangeRepository(memoryRepository);
    await renderSchedulePlannerForTest({ snapshot, repository: controlled.repository });
    expect(screen.getByText("Movimiento")).toBeInTheDocument();
    expect(screen.getByText(/Notas: Cambio coordinado/)).toBeInTheDocument();
    expect(screen.getAllByRole("article", { name: /1.º BD, Matemática/ })).toHaveLength(1);
    await userEvent.setup().click(screen.getByRole("button", { name: "Editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Mover clase esta semana" });
    expect(within(dialog).getByLabelText("Día de destino")).toHaveValue(existing.targetDayOfWeek);
    expect(within(dialog).getByLabelText("Franja de destino")).toHaveValue(existing.targetTimeSlotId);
    expect(within(dialog).getByLabelText("Notas (opcionales)")).toHaveValue(existing.notes);
    await userEvent.setup().selectOptions(within(dialog).getByLabelText("Día de destino"), "sunday");
    await userEvent.setup().selectOptions(within(dialog).getByLabelText("Franja de destino"), "franja-01");
    await userEvent.setup().clear(within(dialog).getByLabelText("Notas (opcionales)"));
    await userEvent.setup().type(within(dialog).getByLabelText("Notas (opcionales)"), "Edición pendiente de reintento");
    controlled.failNextSave();
    await userEvent.setup().click(within(dialog).getByRole("button", { name: "Guardar movimiento" }));
    expect(toast.error).toHaveBeenCalledOnce();
    expect(toast.success).not.toHaveBeenCalled();
    expect(within(dialog).getByLabelText("Día de destino")).toHaveValue("sunday");
    expect(within(dialog).getByLabelText("Franja de destino")).toHaveValue("franja-01");
    expect(within(dialog).getByLabelText("Notas (opcionales)")).toHaveValue("Edición pendiente de reintento");
    expect(within(dialog).getByRole("button", { name: "Guardar movimiento" })).toBeEnabled();
    expect(await memoryRepository.listWeeklyChanges()).toEqual(stored);
    expect(await memoryRepository.findBaseClass(existing.baseClassId)).toEqual(baseBefore);
    await userEvent.setup().click(within(dialog).getByRole("button", { name: "Guardar movimiento" }));
    const updated = await memoryRepository.listWeeklyChanges();
    expect(updated).toHaveLength(1);
    expect(updated[0]).toMatchObject({ id: existing.id, baseClassId: existing.baseClassId, targetDayOfWeek: "sunday", targetTimeSlotId: "franja-01", notes: "Edición pendiente de reintento" });
    expect(screen.queryByRole("dialog", { name: "Mover clase esta semana" })).not.toBeInTheDocument();
    expect(await screen.findByText(/Notas: Edición pendiente de reintento/)).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledOnce();
    expect(toast.success).toHaveBeenCalledOnce();
    expect(await memoryRepository.findBaseClass(existing.baseClassId)).toEqual(baseBefore);
  });

  it("conserva el formulario tras el primer fallo de repository al crear un movimiento", async () => {
    const snapshot = alignWeeklyChangesWithCurrentWeek(createInitialScheduleSnapshot());
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = [snapshot.baseClasses[0]];
    const memoryRepository = new MemoryScheduleRepository(snapshot);
    const controlled = createFailOnceSaveWeeklyChangeRepository(memoryRepository);
    const { user } = await renderSchedulePlannerForTest({ snapshot, repository: controlled.repository });
    const before = await memoryRepository.findBaseClass("clase-01" as never);
    await user.click(screen.getByRole("button", { name: /Acciones de/ }));
    await user.click(screen.getByRole("menuitem", { name: "Mover/editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Mover clase esta semana" });
    await user.selectOptions(within(dialog).getByLabelText("Día de destino"), "sunday");
    await user.type(within(dialog).getByLabelText("Notas (opcionales)"), "Reintento después de error");
    controlled.failNextSave();
    await user.click(within(dialog).getByRole("button", { name: "Guardar movimiento" }));
    expect(toast.error).toHaveBeenCalledOnce();
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "Mover clase esta semana" })).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Día de destino")).toHaveValue("sunday");
    expect(within(dialog).getByLabelText("Notas (opcionales)")).toHaveValue("Reintento después de error");
    expect(within(dialog).getByRole("button", { name: "Guardar movimiento" })).toBeEnabled();
    expect(await memoryRepository.listWeeklyChanges()).toEqual([]);
    expect(await memoryRepository.findBaseClass("clase-01" as never)).toEqual(before);
    expect(screen.getByText("No hay cambios temporales en esta semana.")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Guardar movimiento" }));
    const changes = await memoryRepository.listWeeklyChanges();
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ type: "move", baseClassId: "clase-01", targetDayOfWeek: "sunday", notes: "Reintento después de error" });
    expect(screen.queryByRole("dialog", { name: "Mover clase esta semana" })).not.toBeInTheDocument();
    expect(await screen.findByText("Movimiento")).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledOnce();
    expect(toast.success).toHaveBeenCalledOnce();
    expect(await memoryRepository.findBaseClass("clase-01" as never)).toEqual(before);
  });

  it("crea un movimiento, actualiza semana y panel, sin alterar la base", async () => {
    const { user, repository, base } = await renderSchedulePlannerForTest();
    const before = await repository.findBaseClass(base.id);
    await user.click(screen.getByRole("button", { name: /Acciones de/ }));
    await user.click(screen.getByRole("menuitem", { name: "Mover/editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Mover clase esta semana" });
    expect(within(dialog).getByText(/Origen:/)).toBeInTheDocument();
    await user.selectOptions(within(dialog).getByLabelText("Día de destino"), "wednesday");
    await user.selectOptions(within(dialog).getByLabelText("Franja de destino"), "franja-02");
    await user.type(within(dialog).getByLabelText("Notas (opcionales)"), "  Cambio puntual  ");
    await user.click(within(dialog).getByRole("button", { name: "Guardar movimiento" }));
    expect(await screen.findByText(/1 cambios temporales/)).toBeInTheDocument();
    const changes = await repository.listWeeklyChanges();
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ type: "move", baseClassId: base.id, targetDayOfWeek: "wednesday", targetTimeSlotId: "franja-02", notes: "Cambio puntual" });
    expect(await repository.findBaseClass(base.id)).toEqual(before);
    expect(screen.getByText("Movimiento")).toBeInTheDocument();
    expect(screen.getByText(/Lunes · Primera hora → Miércoles · Segunda hora/)).toBeInTheDocument();
    expect(screen.getByText(/Notas: Cambio puntual/)).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalled();
  });

  it("mantiene el formulario abierto ante un destino inválido", async () => {
    const { user, repository } = await renderSchedulePlannerForTest();
    await user.click(screen.getByRole("button", { name: /Acciones de/ }));
    await user.click(screen.getByRole("menuitem", { name: "Mover/editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Mover clase esta semana" });
    await user.selectOptions(within(dialog).getByLabelText("Franja de destino"), "");
    await user.click(within(dialog).getByRole("button", { name: "Guardar movimiento" }));
    expect(await within(dialog).findByRole("alert")).toBeInTheDocument();
    expect(await repository.listWeeklyChanges()).toEqual([]);
  });

  it("conserva el movimiento en edición tras un conflicto y permite reintentar", async () => {
    const snapshot = alignWeeklyChangesWithCurrentWeek(createInitialScheduleSnapshot());
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === "clase-01" || item.id === "clase-02");
    const harness = createScheduleTestApplication(snapshot);
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const user = userEvent.setup();
    const before = await harness.repository.listBaseClasses();
    const cards = screen.getAllByRole("article", { name: /1.º BD, Matemática/ });
    await user.click(within(cards[0]).getByRole("button", { name: /Acciones de/ }));
    await user.click(screen.getByRole("menuitem", { name: "Mover/editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Mover clase esta semana" });
    await user.selectOptions(within(dialog).getByLabelText("Día de destino"), "monday");
    await user.selectOptions(within(dialog).getByLabelText("Franja de destino"), "franja-02");
    await user.type(within(dialog).getByLabelText("Notas (opcionales)"), "Conflicto de prueba");
    await user.click(within(dialog).getByRole("button", { name: "Guardar movimiento" }));
    expect(toast.error).toHaveBeenCalledWith("No se puede guardar: el horario se superpone con otra clase.");
    expect(within(dialog).getByLabelText("Franja de destino")).toHaveValue("franja-02");
    expect(within(dialog).getByLabelText("Notas (opcionales)")).toHaveValue("Conflicto de prueba");
    expect(await harness.repository.listWeeklyChanges()).toEqual([]);
    expect(await harness.repository.listBaseClasses()).toEqual(before);
    expect(screen.getByText("No hay cambios temporales en esta semana.")).toBeInTheDocument();
    await user.selectOptions(within(dialog).getByLabelText("Franja de destino"), "franja-03");
    await user.click(within(dialog).getByRole("button", { name: "Guardar movimiento" }));
    expect(await harness.repository.listWeeklyChanges()).toHaveLength(1);
    expect(screen.queryByRole("dialog", { name: "Mover clase esta semana" })).not.toBeInTheDocument();
    expect(screen.getByText("Movimiento")).toBeInTheDocument();
  });

  it("edita desde el panel sin duplicar el movimiento ni alterar la base", async () => {
    const snapshot = alignWeeklyChangesWithCurrentWeek(createInitialScheduleSnapshot());
    snapshot.weeklyChanges = [snapshot.weeklyChanges.find((item) => item.type === "move")!];
    const harness = createScheduleTestApplication(snapshot);
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const user = userEvent.setup();
    const before = await harness.repository.findBaseClass("clase-01" as never);
    const original = (await harness.repository.listWeeklyChanges())[0];
    if (original.type !== "move") throw new Error("Se esperaba un movimiento de fixture.");
    await user.click(screen.getByRole("button", { name: "Editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Mover clase esta semana" });
    expect(within(dialog).getByLabelText("Día de destino")).toHaveValue("wednesday");
    await user.selectOptions(within(dialog).getByLabelText("Día de destino"), "thursday");
    await user.selectOptions(within(dialog).getByLabelText("Franja de destino"), "franja-02");
    await user.clear(within(dialog).getByLabelText("Notas (opcionales)"));
    await user.type(within(dialog).getByLabelText("Notas (opcionales)"), "  Editado  ");
    await user.click(within(dialog).getByRole("button", { name: "Guardar movimiento" }));
    const changes = await harness.repository.listWeeklyChanges();
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ id: original.id, baseClassId: original.baseClassId, weekStart: original.weekStart, targetDayOfWeek: "thursday", targetTimeSlotId: "franja-02", notes: "Editado" });
    expect(await harness.repository.findBaseClass("clase-01" as never)).toEqual(before);
  });

  it("permite cancelar o confirmar la reversión sin afectar el horario base", async () => {
    const snapshot = alignWeeklyChangesWithCurrentWeek(createInitialScheduleSnapshot());
    snapshot.weeklyChanges = [snapshot.weeklyChanges.find((item) => item.type === "move")!];
    const harness = createScheduleTestApplication(snapshot);
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const user = userEvent.setup();
    const before = await harness.repository.findBaseClass("clase-01" as never);
    await user.click(screen.getByRole("button", { name: "Revertir movimiento" }));
    const dialog = await screen.findByRole("alertdialog", { name: "¿Revertir movimiento semanal?" });
    expect(within(dialog).getByText("Grupo")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(await harness.repository.listWeeklyChanges()).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Revertir movimiento" }));
    const confirmation = await screen.findByRole("alertdialog", { name: "¿Revertir movimiento semanal?" });
    await user.click(within(confirmation).getByRole("button", { name: "Revertir movimiento" }));
    expect(await harness.repository.listWeeklyChanges()).toEqual([]);
    expect(await harness.repository.findBaseClass("clase-01" as never)).toEqual(before);
  });

  it("conserva el movimiento anterior ante conflicto de edición y lo actualiza al reintentar", async () => {
    const snapshot = alignWeeklyChangesWithCurrentWeek(createInitialScheduleSnapshot());
    snapshot.weeklyChanges = [snapshot.weeklyChanges.find((item) => item.type === "move")!];
    const harness = createScheduleTestApplication(snapshot);
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const user = userEvent.setup();
    const beforeBase = await harness.repository.listBaseClasses();
    const original = (await harness.repository.listWeeklyChanges())[0];
    if (original.type !== "move") throw new Error("Se esperaba un movimiento de fixture.");
    await user.click(screen.getByRole("button", { name: "Editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Mover clase esta semana" });
    expect(within(dialog).getByLabelText("Día de destino")).toHaveValue(original.targetDayOfWeek);
    await user.selectOptions(within(dialog).getByLabelText("Día de destino"), "monday");
    await user.selectOptions(within(dialog).getByLabelText("Franja de destino"), "franja-02");
    await user.clear(within(dialog).getByLabelText("Notas (opcionales)"));
    await user.type(within(dialog).getByLabelText("Notas (opcionales)"), "Edición conflictiva");
    await user.click(within(dialog).getByRole("button", { name: "Guardar movimiento" }));
    expect(toast.error).toHaveBeenCalledWith("No se puede guardar: el horario se superpone con otra clase.");
    expect(within(dialog).getByLabelText("Notas (opcionales)")).toHaveValue("Edición conflictiva");
    expect(await harness.repository.listWeeklyChanges()).toEqual([original]);
    expect(await harness.repository.listBaseClasses()).toEqual(beforeBase);
    await user.selectOptions(within(dialog).getByLabelText("Franja de destino"), "franja-03");
    await user.click(within(dialog).getByRole("button", { name: "Guardar movimiento" }));
    const changes = await harness.repository.listWeeklyChanges();
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ id: original.id, baseClassId: original.baseClassId, weekStart: original.weekStart, targetDayOfWeek: "monday", targetTimeSlotId: "franja-03", notes: "Edición conflictiva" });
    expect(await harness.repository.listBaseClasses()).toEqual(beforeBase);
  });

  it("acepta franjas consecutivas sin crear un solapamiento", async () => {
    const snapshot = alignWeeklyChangesWithCurrentWeek(createInitialScheduleSnapshot());
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === "clase-01" || item.id === "clase-02").map((item) => item.id === "clase-02" ? { ...item, timeSlotId: "franja-03" as never } : item);
    const first = snapshot.timeSlots.find((slot) => slot.id === "franja-01")!;
    const destination = snapshot.timeSlots.find((slot) => slot.id === "franja-02")!;
    expect(first.endTime).toBe(destination.startTime);
    const harness = createScheduleTestApplication(snapshot);
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const user = userEvent.setup();
    const before = await harness.repository.findBaseClass("clase-02" as never);
    const cards = screen.getAllByRole("article", { name: /2.º EMT Informática, Programación/ });
    await user.click(within(cards[0]).getByRole("button", { name: /Acciones de/ }));
    await user.click(screen.getByRole("menuitem", { name: "Mover/editar" }));
    const dialog = await screen.findByRole("dialog", { name: "Mover clase esta semana" });
    await user.selectOptions(within(dialog).getByLabelText("Día de destino"), "monday");
    await user.selectOptions(within(dialog).getByLabelText("Franja de destino"), "franja-02");
    await user.type(within(dialog).getByLabelText("Notas (opcionales)"), "Horario consecutivo");
    await user.click(within(dialog).getByRole("button", { name: "Guardar movimiento" }));
    const changes = await harness.repository.listWeeklyChanges();
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ type: "move", baseClassId: "clase-02", targetTimeSlotId: "franja-02", notes: "Horario consecutivo" });
    expect(await harness.repository.findBaseClass("clase-02" as never)).toEqual(before);
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalled();
  });
});
