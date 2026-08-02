// @vitest-environment jsdom

import { act, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ScheduleApplication } from "@/application/schedule";
import { PrototypeDataProvider } from "@/presentation/providers/prototype-data-provider";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { MemoryScheduleRepository } from "@/infrastructure/memory/memory-schedule-repository";
import { createFailOnceSaveWeeklyChangeRepository } from "@/test/fail-once-save-weekly-change-repository";
import type { ScheduleRepository } from "@/domain/schedule/repository";
import { alignWeeklyChangesWithCurrentWeek, createScheduleTestApplication } from "@/test/schedule-test-utils";
import { createUnlockedScheduleTestComposition } from "@/test-utils/create-unlocked-schedule-test-composition";

const runtime = vi.hoisted(() => ({ application: undefined as unknown as ScheduleApplication, compositionFactory: undefined as ReturnType<typeof createUnlockedScheduleTestComposition>["compositionFactory"] | undefined, dragEnd: undefined as undefined | ((event: { active: { id: string }; over: { id: string } | null }) => void) }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/config/prototype-composition", () => ({ get scheduleApplication() { return runtime.application; } }));
vi.mock("sonner", () => ({ toast }));
vi.mock("@dnd-kit/core", () => ({
  DndContext: ({ children, onDragEnd }: { children: ReactNode; onDragEnd: (event: { active: { id: string }; over: { id: string } | null }) => void }) => { runtime.dragEnd = onDragEnd; return children; },
  PointerSensor: class PointerSensor {}, TouchSensor: class TouchSensor {}, KeyboardSensor: class KeyboardSensor {},
  defaultKeyboardCoordinateGetter: () => ({ x: 0, y: 0 }), useSensor: () => ({}), useSensors: () => [],
  useDraggable: () => ({ attributes: { tabIndex: 0 }, listeners: {}, setNodeRef: () => undefined, transform: null, isDragging: false }),
  useDroppable: () => ({ setNodeRef: () => undefined, isOver: false }),
}));

import { SchedulePlanner } from "./schedule-planner";

describe("guardado automático por arrastre", () => {
  function currentWeekSnapshot() {
    return alignWeeklyChangesWithCurrentWeek(createInitialScheduleSnapshot());
  }
  function createDeferred<T>() {
    let resolve!: (value: T | PromiseLike<T>) => void;
    const promise = new Promise<T>((resolvePromise) => { resolve = resolvePromise; });
    return { promise, resolve };
  }

  beforeEach(() => {
    toast.success.mockClear();
    toast.error.mockClear();
    runtime.dragEnd = undefined;
  });

  it("guarda una vez al soltar una base válida y omite misma celda y extraordinaria", async () => {
    const snapshot = currentWeekSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = [snapshot.baseClasses[0]];
    const harness = createScheduleTestApplication(snapshot);
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const before = await harness.repository.findBaseClass("clase-01" as never);
    const dragEnd = runtime.dragEnd;
    if (!dragEnd) throw new Error("No se capturó onDragEnd.");

    await act(async () => { dragEnd({ active: { id: "schedule-item:base:clase-01" }, over: { id: "schedule-slot:sunday:franja-01" } }); });
    await waitFor(async () => expect(await harness.repository.listWeeklyChanges()).toHaveLength(1));
    expect(await harness.repository.findBaseClass("clase-01" as never)).toEqual(before);
    expect(toast.success).toHaveBeenCalledOnce();
    expect(screen.getByText("Movimiento")).toBeInTheDocument();

    await act(async () => { dragEnd({ active: { id: "schedule-item:base:clase-01" }, over: { id: "schedule-slot:monday:franja-01" } }); });
    await act(async () => { dragEnd({ active: { id: "schedule-item:extra:extra-01" }, over: { id: "schedule-slot:sunday:franja-02" } }); });
    expect(await harness.repository.listWeeklyChanges()).toHaveLength(1);
    expect(toast.success).toHaveBeenCalledOnce();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("bloquea un destino ocupado sin modificar el repository ni la grilla", async () => {
    const snapshot = currentWeekSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === "clase-01" || item.id === "clase-02");
    const harness = createScheduleTestApplication(snapshot);
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    const { container } = render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const beforeBase = await harness.repository.listBaseClasses();
    const beforeChanges = await harness.repository.listWeeklyChanges();
    const origin = container.querySelector("[data-schedule-draggable-id='schedule-item:base:clase-01']");
    const occupied = container.querySelector("[data-schedule-draggable-id='schedule-item:base:clase-02']");
    expect(origin?.closest("[role='group']")).toHaveAttribute("aria-label", "Lunes, turno mañana, módulo 1.º, de 07:20 a 08:10");
    expect(occupied?.closest("[role='group']")).toHaveAttribute("aria-label", "Lunes, turno mañana, módulo 2.º, de 08:10 a 08:50");
    expect(screen.getByText("No hay cambios temporales en esta semana.")).toBeInTheDocument();
    const dragEnd = runtime.dragEnd;
    if (!dragEnd) throw new Error("No se capturó onDragEnd.");

    await act(async () => { dragEnd({ active: { id: "schedule-item:base:clase-01" }, over: { id: "schedule-slot:monday:franja-02" } }); });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("No se puede guardar: el horario se superpone con otra clase."));

    expect(toast.error).toHaveBeenCalledOnce();
    expect(toast.success).not.toHaveBeenCalled();
    expect(await harness.repository.listBaseClasses()).toEqual(beforeBase);
    expect(await harness.repository.listWeeklyChanges()).toEqual(beforeChanges);
    expect(container.querySelectorAll("[data-schedule-draggable-id]")).toHaveLength(2);
    expect(origin?.closest("[role='group']")).toHaveAttribute("aria-label", "Lunes, turno mañana, módulo 1.º, de 07:20 a 08:10");
    expect(occupied?.closest("[role='group']")).toHaveAttribute("aria-label", "Lunes, turno mañana, módulo 2.º, de 08:10 a 08:50");
    expect(screen.getByText("No hay cambios temporales en esta semana.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(origin).not.toHaveAttribute("aria-busy", "true");
    expect(origin).not.toHaveAttribute("data-saving", "true");
  });

  it("conserva el estado al fallar saveWeeklyChange una vez durante un arrastre válido", async () => {
    const snapshot = currentWeekSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = [snapshot.baseClasses[0]];
    const memoryRepository = new MemoryScheduleRepository(snapshot);
    const controlled = createFailOnceSaveWeeklyChangeRepository(memoryRepository);
    const harness = createScheduleTestApplication(snapshot, { repository: controlled.repository });
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    const { container } = render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const beforeBase = await memoryRepository.listBaseClasses();
    const beforeChanges = await memoryRepository.listWeeklyChanges();
    const origin = container.querySelector("[data-schedule-draggable-id='schedule-item:base:clase-01']");
    expect(origin?.closest("[role='group']")).toHaveAttribute("aria-label", "Lunes, turno mañana, módulo 1.º, de 07:20 a 08:10");
    expect(container.querySelector("[data-schedule-droppable-id='schedule-slot:tuesday:franja-02'] article")).toBeNull();
    expect(screen.getByText("No hay cambios temporales en esta semana.")).toBeInTheDocument();
    controlled.failNextSave();
    const dragEnd = runtime.dragEnd;
    if (!dragEnd) throw new Error("No se capturó onDragEnd.");

    await act(async () => { dragEnd({ active: { id: "schedule-item:base:clase-01" }, over: { id: "schedule-slot:tuesday:franja-02" } }); });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Falló la operación de repository: saveWeeklyChange."));

    expect(toast.error).toHaveBeenCalledOnce();
    expect(toast.success).not.toHaveBeenCalled();
    expect(await memoryRepository.listBaseClasses()).toEqual(beforeBase);
    expect(await memoryRepository.listWeeklyChanges()).toEqual(beforeChanges);
    expect(await memoryRepository.listWeeklyChanges()).toHaveLength(0);
    expect(origin?.closest("[role='group']")).toHaveAttribute("aria-label", "Lunes, turno mañana, módulo 1.º, de 07:20 a 08:10");
    expect(container.querySelector("[data-schedule-droppable-id='schedule-slot:tuesday:franja-02'] article")).toBeNull();
    expect(screen.getByText("No hay cambios temporales en esta semana.")).toBeInTheDocument();
    expect(container.querySelectorAll("[data-schedule-draggable-id]")).toHaveLength(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(origin).not.toHaveAttribute("aria-busy", "true");
    expect(origin).not.toHaveAttribute("data-saving", "true");
    expect(screen.queryByText("Guardando movimiento…")).not.toBeInTheDocument();
    expect(origin).toHaveAttribute("tabindex", "0");
  });

  it("guarda el segundo arrastre cuando el fallo único ya fue consumido", async () => {
    const snapshot = currentWeekSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = [snapshot.baseClasses[0]];
    const memoryRepository = new MemoryScheduleRepository(snapshot);
    const controlled = createFailOnceSaveWeeklyChangeRepository(memoryRepository);
    const harness = createScheduleTestApplication(snapshot, { repository: controlled.repository });
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    const { container } = render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const beforeBase = await memoryRepository.listBaseClasses();
    const dragEnd = runtime.dragEnd;
    if (!dragEnd) throw new Error("No se capturó onDragEnd.");
    controlled.failNextSave();

    await act(async () => { dragEnd({ active: { id: "schedule-item:base:clase-01" }, over: { id: "schedule-slot:tuesday:franja-02" } }); });
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
    expect(await memoryRepository.listWeeklyChanges()).toHaveLength(0);
    expect(toast.error).toHaveBeenCalledOnce();
    expect(toast.success).not.toHaveBeenCalled();
    expect(await memoryRepository.listBaseClasses()).toEqual(beforeBase);

    await act(async () => { dragEnd({ active: { id: "schedule-item:base:clase-01" }, over: { id: "schedule-slot:tuesday:franja-02" } }); });
    await waitFor(async () => expect(await memoryRepository.listWeeklyChanges()).toHaveLength(1));
    const changes = await memoryRepository.listWeeklyChanges();
    expect(changes).toMatchObject([{ id: "weekly-test-02", type: "move", baseClassId: "clase-01", targetDayOfWeek: "tuesday", targetTimeSlotId: "franja-02" }]);
    expect(await memoryRepository.listBaseClasses()).toEqual(beforeBase);
    expect(toast.error).toHaveBeenCalledOnce();
    expect(toast.success).toHaveBeenCalledOnce();
    expect(container.querySelector("[data-schedule-droppable-id='schedule-slot:monday:franja-01'] article")).toBeNull();
    const destination = container.querySelector("[data-schedule-droppable-id='schedule-slot:tuesday:franja-02'] article");
    expect(destination).toHaveAttribute("data-schedule-draggable-id", "schedule-item:moved:weekly-test-02");
    expect(screen.getByText("Movimiento")).toBeInTheDocument();
    expect(container.querySelectorAll("[data-schedule-draggable-id]")).toHaveLength(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(destination).not.toHaveAttribute("aria-busy", "true");
    expect(destination).not.toHaveAttribute("data-saving", "true");
    expect(screen.queryByText("Guardando movimiento…")).not.toBeInTheDocument();
    expect(destination).toHaveAttribute("tabindex", "0");
  });

  it("ignora un segundo drag de la misma clase mientras el primero guarda", async () => {
    const snapshot = currentWeekSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = [snapshot.baseClasses[0]];
    const memoryRepository = new MemoryScheduleRepository(snapshot);
    const deferred = createDeferred<void>();
    let saveCalls = 0;
    const repository = new Proxy<ScheduleRepository>(memoryRepository, {
      get(target, property, receiver) {
        if (property === "saveWeeklyChange") {
          return async (...args: Parameters<ScheduleRepository["saveWeeklyChange"]>) => {
            saveCalls += 1;
            await deferred.promise;
            return target.saveWeeklyChange(...args);
          };
        }
        const value = Reflect.get(target, property, receiver);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    const harness = createScheduleTestApplication(snapshot, { repository });
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    const { container } = render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const beforeBase = await memoryRepository.listBaseClasses();
    const dragEnd = runtime.dragEnd;
    if (!dragEnd) throw new Error("No se capturó onDragEnd.");

    act(() => { dragEnd({ active: { id: "schedule-item:base:clase-01" }, over: { id: "schedule-slot:tuesday:franja-02" } }); });
    await waitFor(() => expect(saveCalls).toBe(1));
    const pendingCard = container.querySelector("[data-schedule-draggable-id='schedule-item:base:clase-01']");
    expect(pendingCard).toHaveAttribute("aria-busy", "true");
    expect(pendingCard).toHaveAttribute("data-saving", "true");
    expect(screen.getByText("Guardando movimiento…")).toBeInTheDocument();
    expect(await memoryRepository.listWeeklyChanges()).toEqual([]);
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();

    act(() => { dragEnd({ active: { id: "schedule-item:base:clase-01" }, over: { id: "schedule-slot:wednesday:franja-02" } }); });
    expect(saveCalls).toBe(1);
    expect(await memoryRepository.listWeeklyChanges()).toEqual([]);
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();

    await act(async () => { deferred.resolve(); await deferred.promise; });
    await waitFor(async () => expect(await memoryRepository.listWeeklyChanges()).toHaveLength(1));
    const changes = await memoryRepository.listWeeklyChanges();
    expect(changes).toMatchObject([{ id: "weekly-test-01", targetDayOfWeek: "tuesday", targetTimeSlotId: "franja-02" }]);
    expect(saveCalls).toBe(1);
    expect(await memoryRepository.listBaseClasses()).toEqual(beforeBase);
    expect(container.querySelector("[data-schedule-droppable-id='schedule-slot:monday:franja-01'] article")).toBeNull();
    const destination = container.querySelector("[data-schedule-droppable-id='schedule-slot:tuesday:franja-02'] article");
    expect(destination).toHaveAttribute("data-schedule-draggable-id", "schedule-item:moved:weekly-test-01");
    expect(container.querySelector("[data-schedule-droppable-id='schedule-slot:wednesday:franja-02'] article")).toBeNull();
    expect(screen.getByText("Movimiento")).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledOnce();
    expect(toast.error).not.toHaveBeenCalled();
    expect(destination).not.toHaveAttribute("aria-busy", "true");
    expect(destination).not.toHaveAttribute("data-saving", "true");
    expect(screen.queryByText("Guardando movimiento…")).not.toBeInTheDocument();
    expect(destination).toHaveAttribute("tabindex", "0");
  });

  it("reconstruye el movimiento persistido al remontar con el mismo repository", async () => {
    const snapshot = currentWeekSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = [snapshot.baseClasses[0]];
    const memoryRepository = new MemoryScheduleRepository(snapshot);
    const firstHarness = createScheduleTestApplication(snapshot, { repository: memoryRepository });
    runtime.application = firstHarness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: firstHarness.application, repository: firstHarness.repository }).compositionFactory;
    const firstMount = render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const beforeBase = await memoryRepository.listBaseClasses();
    const dragEnd = runtime.dragEnd;
    if (!dragEnd) throw new Error("No se capturó onDragEnd.");

    await act(async () => { dragEnd({ active: { id: "schedule-item:base:clase-01" }, over: { id: "schedule-slot:tuesday:franja-02" } }); });
    await waitFor(async () => expect(await memoryRepository.listWeeklyChanges()).toHaveLength(1));
    const persisted = await memoryRepository.listWeeklyChanges();
    expect(persisted).toMatchObject([{ id: "weekly-test-01", targetDayOfWeek: "tuesday", targetTimeSlotId: "franja-02" }]);
    expect(await memoryRepository.listBaseClasses()).toEqual(beforeBase);
    expect(firstMount.container.querySelector("[data-schedule-droppable-id='schedule-slot:monday:franja-01'] article")).toBeNull();
    expect(firstMount.container.querySelectorAll("[data-schedule-droppable-id='schedule-slot:tuesday:franja-02'] article")).toHaveLength(1);
    expect(toast.success).toHaveBeenCalledOnce();
    firstMount.unmount();

    const secondHarness = createScheduleTestApplication(snapshot, { repository: memoryRepository });
    runtime.application = secondHarness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: secondHarness.application, repository: secondHarness.repository }).compositionFactory;
    const secondMount = render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(await memoryRepository.listBaseClasses()).toEqual(beforeBase);
    expect(await memoryRepository.listWeeklyChanges()).toEqual(persisted);
    expect(secondMount.container.querySelector("[data-schedule-droppable-id='schedule-slot:monday:franja-01'] article")).toBeNull();
    expect(secondMount.container.querySelectorAll("[data-schedule-droppable-id='schedule-slot:tuesday:franja-02'] article")).toHaveLength(1);
    expect(screen.getByText("Movimiento")).toBeInTheDocument();
    expect(secondMount.container.querySelectorAll("[data-schedule-draggable-id='schedule-item:moved:weekly-test-01']")).toHaveLength(1);
    expect(toast.success).toHaveBeenCalledOnce();
    expect(toast.error).not.toHaveBeenCalled();
    expect(screen.queryByText("Guardando movimiento…")).not.toBeInTheDocument();
  });

  it("actualiza la misma extraordinaria al soltarla en un destino libre", async () => {
    const snapshot = currentWeekSnapshot();
    snapshot.baseClasses = [];
    snapshot.weeklyChanges = snapshot.weeklyChanges.filter((change) => change.type === "extra");
    const harness = createScheduleTestApplication(snapshot);
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    const { container } = render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const beforeBase = await harness.repository.listBaseClasses();
    const before = await harness.repository.listWeeklyChanges();
    const original = before.find((change) => change.type === "extra");
    if (!original || original.type !== "extra") throw new Error("Falta la extraordinaria del fixture.");
    const dragEnd = runtime.dragEnd;
    if (!dragEnd) throw new Error("No se capturó onDragEnd.");

    await act(async () => { dragEnd({ active: { id: "schedule-item:extra:cambio-extra" }, over: { id: "schedule-slot:tuesday:franja-01" } }); });
    await waitFor(async () => expect((await harness.repository.findWeeklyChange(original.id))?.type).toBe("extra"));

    const changes = await harness.repository.listWeeklyChanges();
    expect(changes.filter((change) => change.type === "extra")).toMatchObject([{ id: original.id, dayOfWeek: "tuesday", timeSlotId: "franja-01", notes: original.notes, color: original.color }]);
    expect(changes.filter((change) => change.type === "move")).toHaveLength(0);
    expect(changes).toHaveLength(before.length);
    expect(await harness.repository.listBaseClasses()).toEqual(beforeBase);
    expect(toast.success).toHaveBeenCalledWith("Clase extraordinaria actualizada.");
    expect(toast.error).not.toHaveBeenCalled();
    const card = container.querySelector("[data-schedule-draggable-id='schedule-item:extra:cambio-extra']");
    expect(card?.closest("[role='group']")).toHaveAttribute("aria-label", "Martes, turno mañana, módulo 1.º, de 07:20 a 08:10");
    expect(screen.getAllByText("Clase extraordinaria")).not.toHaveLength(0);
    expect(screen.getByText("Martes · Primera hora")).toBeInTheDocument();
    expect(card).not.toHaveAttribute("data-saving", "true");
  });

  it("mantiene una extraordinaria en origen ante solapamiento y no crea movimientos", async () => {
    const snapshot = currentWeekSnapshot();
    snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === "clase-01");
    snapshot.weeklyChanges = snapshot.weeklyChanges.filter((change) => change.type === "extra");
    const harness = createScheduleTestApplication(snapshot);
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    const { container } = render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const beforeBase = await harness.repository.listBaseClasses();
    const beforeChanges = await harness.repository.listWeeklyChanges();
    const dragEnd = runtime.dragEnd;
    if (!dragEnd) throw new Error("No se capturó onDragEnd.");

    await act(async () => { dragEnd({ active: { id: "schedule-item:extra:cambio-extra" }, over: { id: "schedule-slot:monday:franja-01" } }); });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("No se puede guardar: el horario se superpone con otra clase."));

    expect(toast.error).toHaveBeenCalledOnce();
    expect(toast.success).not.toHaveBeenCalled();
    expect(await harness.repository.listBaseClasses()).toEqual(beforeBase);
    expect(await harness.repository.listWeeklyChanges()).toEqual(beforeChanges);
    expect(container.querySelector("[data-schedule-draggable-id='schedule-item:extra:cambio-extra']")?.closest("[role='group']")).toHaveAttribute("aria-label", "Viernes, turno mañana, módulo 5.º, de 10:35 a 11:20");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("omite una extraordinaria soltada en su misma celda", async () => {
    const snapshot = currentWeekSnapshot();
    snapshot.baseClasses = [];
    snapshot.weeklyChanges = snapshot.weeklyChanges.filter((change) => change.type === "extra");
    const harness = createScheduleTestApplication(snapshot);
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const before = await harness.repository.listWeeklyChanges();
    const dragEnd = runtime.dragEnd;
    if (!dragEnd) throw new Error("No se capturó onDragEnd.");

    await act(async () => { dragEnd({ active: { id: "schedule-item:extra:cambio-extra" }, over: { id: "schedule-slot:friday:franja-05" } }); });

    expect(await harness.repository.listWeeklyChanges()).toEqual(before);
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("recupera el arrastre de una extraordinaria después de un fallo único de repository", async () => {
    const snapshot = currentWeekSnapshot();
    snapshot.baseClasses = [];
    snapshot.weeklyChanges = snapshot.weeklyChanges.filter((change) => change.type === "extra");
    const memoryRepository = new MemoryScheduleRepository(snapshot);
    const controlled = createFailOnceSaveWeeklyChangeRepository(memoryRepository);
    const harness = createScheduleTestApplication(snapshot, { repository: controlled.repository });
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    const { container } = render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const before = await memoryRepository.listWeeklyChanges();
    const dragEnd = runtime.dragEnd;
    if (!dragEnd) throw new Error("No se capturó onDragEnd.");
    controlled.failNextSave();

    await act(async () => { dragEnd({ active: { id: "schedule-item:extra:cambio-extra" }, over: { id: "schedule-slot:sunday:franja-01" } }); });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Falló la operación de repository: saveWeeklyChange."));

    const card = container.querySelector("[data-schedule-draggable-id='schedule-item:extra:cambio-extra']");
    expect(toast.success).not.toHaveBeenCalled();
    expect(await memoryRepository.listWeeklyChanges()).toEqual(before);
    expect(card?.closest("[role='group']")).toHaveAttribute("aria-label", "Viernes, turno mañana, módulo 5.º, de 10:35 a 11:20");
    expect(card).not.toHaveAttribute("aria-busy", "true");
    expect(card).not.toHaveAttribute("data-saving", "true");
    expect(screen.queryByText("Guardando movimiento…")).not.toBeInTheDocument();
    expect(card).toHaveAttribute("tabindex", "0");
  });

  it("ignora un segundo arrastre de la misma extraordinaria mientras se guarda", async () => {
    const snapshot = currentWeekSnapshot();
    snapshot.baseClasses = [];
    snapshot.weeklyChanges = snapshot.weeklyChanges.filter((change) => change.type === "extra");
    const memoryRepository = new MemoryScheduleRepository(snapshot);
    const deferred = createDeferred<void>();
    let saveCalls = 0;
    const repository = new Proxy<ScheduleRepository>(memoryRepository, {
      get(target, property, receiver) {
        if (property === "saveWeeklyChange") {
          return async (...args: Parameters<ScheduleRepository["saveWeeklyChange"]>) => {
            saveCalls += 1;
            await deferred.promise;
            return target.saveWeeklyChange(...args);
          };
        }
        const value = Reflect.get(target, property, receiver);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    const harness = createScheduleTestApplication(snapshot, { repository });
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    const { container } = render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const dragEnd = runtime.dragEnd;
    if (!dragEnd) throw new Error("No se capturó onDragEnd.");

    act(() => { dragEnd({ active: { id: "schedule-item:extra:cambio-extra" }, over: { id: "schedule-slot:sunday:franja-01" } }); });
    await waitFor(() => expect(saveCalls).toBe(1));
    const pending = container.querySelector("[data-schedule-draggable-id='schedule-item:extra:cambio-extra']");
    expect(pending).toHaveAttribute("aria-busy", "true");
    expect(pending).toHaveAttribute("data-saving", "true");
    act(() => { dragEnd({ active: { id: "schedule-item:extra:cambio-extra" }, over: { id: "schedule-slot:sunday:franja-02" } }); });
    expect(saveCalls).toBe(1);

    await act(async () => { deferred.resolve(); await deferred.promise; });
    await waitFor(async () => expect((await memoryRepository.findWeeklyChange("cambio-extra" as never))).toMatchObject({ type: "extra", dayOfWeek: "sunday", timeSlotId: "franja-01" }));
    expect(saveCalls).toBe(1);
    expect(toast.success).toHaveBeenCalledOnce();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
