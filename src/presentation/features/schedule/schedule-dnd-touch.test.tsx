// @vitest-environment jsdom

import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ScheduleApplication } from "@/application/schedule";
import { PrototypeDataProvider } from "@/presentation/providers/prototype-data-provider";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { alignWeeklyChangesWithCurrentWeek, createScheduleTestApplication } from "@/test/schedule-test-utils";
import { createUnlockedScheduleTestComposition } from "@/test-utils/create-unlocked-schedule-test-composition";
import { encodeScheduleDroppableId } from "./dnd/schedule-dnd-ids";

const runtime = vi.hoisted(() => ({ application: undefined as unknown as ScheduleApplication, compositionFactory: undefined as ReturnType<typeof createUnlockedScheduleTestComposition>["compositionFactory"] | undefined }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/config/prototype-composition", () => ({ get scheduleApplication() { return runtime.application; } }));
vi.mock("sonner", () => ({ toast }));

import { SchedulePlanner } from "./schedule-planner";

const mondayFirst = encodeScheduleDroppableId({ dayOfWeek: "monday", timeSlotId: "franja-01" });
const tuesdayFirst = encodeScheduleDroppableId({ dayOfWeek: "tuesday", timeSlotId: "franja-01" });
const fridayFifth = encodeScheduleDroppableId({ dayOfWeek: "friday", timeSlotId: "franja-05" });

if (!mondayFirst || !tuesdayFirst || !fridayFifth) throw new Error("No se pudieron codificar los destinos táctiles.");

function rect(left: number, top: number, width = 160, height = 100): ReturnType<HTMLElement["getBoundingClientRect"]> {
  return { x: left, y: top, left, top, width, height, right: left + width, bottom: top + height, toJSON: () => ({}) };
}

function touch(clientX: number, clientY: number) {
  return { identifier: 1, clientX, clientY, pageX: clientX, pageY: clientY, screenX: clientX, screenY: clientY };
}

type TouchPoint = ReturnType<typeof touch>;

class TestTouchEvent extends Event {
  readonly touches: readonly TouchPoint[];
  readonly changedTouches: readonly TouchPoint[];
  readonly targetTouches: readonly TouchPoint[];

  constructor(type: string, touches: readonly TouchPoint[], changedTouches: readonly TouchPoint[]) {
    super(type, { bubbles: true, cancelable: true });
    this.touches = touches;
    this.changedTouches = changedTouches;
    this.targetTouches = touches;
  }
}

describe("interacción táctil DnD", () => {
  const getBoundingClientRect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");
  const touchEventDescriptor = Object.getOwnPropertyDescriptor(window, "TouchEvent");

  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(window, "TouchEvent", { configurable: true, value: TestTouchEvent });
    toast.success.mockClear();
    toast.error.mockClear();
    getBoundingClientRect.mockImplementation(function rectForScheduleElement(this: HTMLElement) {
      const droppableId = this.getAttribute("data-schedule-droppable-id");
      if (droppableId === mondayFirst) return rect(100, 100);
      if (droppableId === tuesdayFirst) return rect(300, 100);
      if (droppableId === fridayFifth) return rect(500, 500);
      if (this.getAttribute("data-schedule-draggable-id") === "schedule-item:base:clase-01") return rect(100, 100);
      if (this.getAttribute("data-schedule-draggable-id") === "schedule-item:extra:cambio-extra") return rect(500, 500);
      return rect(0, 0, 0, 0);
    });
  });

  afterEach(() => {
    getBoundingClientRect.mockReset();
    if (touchEventDescriptor) Object.defineProperty(window, "TouchEvent", touchEventDescriptor);
    else Reflect.deleteProperty(window, "TouchEvent");
    vi.useRealTimers();
  });

  async function renderPlanner(kind: "base" | "extra" = "base") {
    const snapshot = alignWeeklyChangesWithCurrentWeek(createInitialScheduleSnapshot());
    if (kind === "base") {
      snapshot.weeklyChanges = [];
      snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === "clase-01");
    } else {
      snapshot.baseClasses = [];
      snapshot.weeklyChanges = snapshot.weeklyChanges.filter((change) => change.type === "extra");
    }
    const harness = createScheduleTestApplication(snapshot);
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    const rendered = render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    return { ...harness, rendered };
  }

  function getHandle(subjectName: string) {
    return screen.getByRole("button", { name: `Mover ${subjectName}` });
  }

  function startTouch(handle: HTMLElement, point = touch(180, 150)) {
    handle.dispatchEvent(new TestTouchEvent("touchstart", [point], [point]));
  }

  function moveTouch(handle: HTMLElement, point: ReturnType<typeof touch>) {
    handle.dispatchEvent(new TestTouchEvent("touchmove", [point], [point]));
  }

  function endTouch(handle: HTMLElement, point: ReturnType<typeof touch>) {
    handle.dispatchEvent(new TestTouchEvent("touchend", [], [point]));
  }

  it("respeta delay 180 ms y mueve una base al destino libre al soltar", async () => {
    const { repository, rendered } = await renderPlanner();
    const beforeBase = await repository.listBaseClasses();
    const handle = getHandle("Matemática");
    const card = handle.closest("[data-schedule-draggable-id]");
    startTouch(handle);
    await act(async () => { vi.advanceTimersByTime(179); });
    expect(card).not.toHaveAttribute("data-dragging", "true");
    expect(await repository.listWeeklyChanges()).toEqual([]);

    await act(async () => { vi.advanceTimersByTime(1); });
    expect(card).toHaveAttribute("data-dragging", "true");
    await act(async () => { moveTouch(handle, touch(380, 150)); await Promise.resolve(); });
    await act(async () => { endTouch(handle, touch(380, 150)); await Promise.resolve(); });

    await act(async () => { await vi.runAllTimersAsync(); });
    expect(await repository.listWeeklyChanges()).toMatchObject([{ type: "move", baseClassId: "clase-01", targetDayOfWeek: "tuesday", targetTimeSlotId: "franja-01" }]);
    expect(rendered.container.querySelector("[data-schedule-droppable-id='schedule-slot:monday:franja-01'] article")).toBeNull();
    const destination = rendered.container.querySelector("[data-schedule-droppable-id='schedule-slot:tuesday:franja-01'] article");
    expect(destination).toHaveAttribute("data-schedule-draggable-id", "schedule-item:moved:weekly-test-01");
    expect(screen.getByText("Movimiento")).toBeInTheDocument();
    expect(await repository.listBaseClasses()).toEqual(beforeBase);
    expect(toast.success).toHaveBeenCalledOnce();
    expect(toast.error).not.toHaveBeenCalled();
    expect(destination).not.toHaveAttribute("aria-busy", "true");
    expect(destination).not.toHaveAttribute("data-saving", "true");
    expect(destination?.querySelector("button[aria-label='Mover Matemática']")).toBeEnabled();
  });

  it("no activa ni guarda un toque que permanece dentro de la tolerancia y termina antes del delay", async () => {
    const { repository, rendered } = await renderPlanner();
    const handle = getHandle("Matemática");
    startTouch(handle);
    await act(async () => { moveTouch(handle, touch(184, 154)); await Promise.resolve(); });
    await act(async () => { endTouch(handle, touch(184, 154)); await Promise.resolve(); });
    await act(async () => { vi.advanceTimersByTime(180); });

    expect(await repository.listWeeklyChanges()).toEqual([]);
    expect(rendered.container.querySelector("[data-schedule-droppable-id='schedule-slot:monday:franja-01'] article")).toHaveAttribute("data-schedule-draggable-id", "schedule-item:base:clase-01");
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("cancela la activación cuando el toque supera 8 px antes del delay", async () => {
    const { repository, rendered } = await renderPlanner();
    const handle = getHandle("Matemática");
    startTouch(handle);
    await act(async () => { moveTouch(handle, touch(200, 150)); await Promise.resolve(); });
    await act(async () => { vi.advanceTimersByTime(180); });
    await act(async () => { endTouch(handle, touch(200, 150)); await Promise.resolve(); });

    expect(await repository.listWeeklyChanges()).toEqual([]);
    expect(rendered.container.querySelector("[data-schedule-droppable-id='schedule-slot:monday:franja-01'] article")).toHaveAttribute("data-schedule-draggable-id", "schedule-item:base:clase-01");
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("cancela un drag táctil activado sin persistir ni dejar estado residual", async () => {
    const { repository, rendered } = await renderPlanner();
    const handle = getHandle("Matemática");
    const card = handle.closest("[data-schedule-draggable-id]");
    startTouch(handle);
    await act(async () => { vi.advanceTimersByTime(180); });
    expect(card).toHaveAttribute("data-dragging", "true");
    await act(async () => { handle.dispatchEvent(new TestTouchEvent("touchcancel", [], [touch(180, 150)])); await Promise.resolve(); });
    await act(async () => { await vi.runAllTimersAsync(); });

    expect(await repository.listWeeklyChanges()).toEqual([]);
    expect(rendered.container.querySelector("[data-schedule-droppable-id='schedule-slot:monday:franja-01'] article")).toHaveAttribute("data-schedule-draggable-id", "schedule-item:base:clase-01");
    expect(screen.getByText("No hay cambios temporales en esta semana.")).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(card).not.toHaveAttribute("data-dragging", "true");
  });

  it("permite iniciar y guardar la extraordinaria por touch sin crear un movimiento", async () => {
    const { repository, rendered } = await renderPlanner("extra");
    const handle = getHandle("Programación");
    const card = handle.closest("[data-schedule-draggable-id]");
    startTouch(handle, touch(580, 550));
    await act(async () => { vi.advanceTimersByTime(180); });
    expect(card).toHaveAttribute("data-dragging", "true");
    await act(async () => { moveTouch(handle, touch(380, 150)); await Promise.resolve(); });
    await act(async () => { endTouch(handle, touch(380, 150)); await Promise.resolve(); });
    await act(async () => { await vi.runAllTimersAsync(); });

    const changes = await repository.listWeeklyChanges();
    expect(changes).toMatchObject([{ id: "cambio-extra", type: "extra", dayOfWeek: "tuesday", timeSlotId: "franja-01" }]);
    expect(changes.some((change) => change.type === "move")).toBe(false);
    expect(rendered.container.querySelector("[data-schedule-droppable-id='schedule-slot:tuesday:franja-01'] article")).toHaveAttribute("data-schedule-draggable-id", "schedule-item:extra:cambio-extra");
    expect(toast.success).toHaveBeenCalledOnce();
  });
});
