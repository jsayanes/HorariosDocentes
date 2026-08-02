// @vitest-environment jsdom

import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ScheduleApplication } from "@/application/schedule";
import { encodeScheduleDroppableId } from "./dnd/schedule-dnd-ids";
import { PrototypeDataProvider } from "@/presentation/providers/prototype-data-provider";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { createScheduleTestApplication } from "@/test/schedule-test-utils";
import { createUnlockedScheduleTestComposition } from "@/test-utils/create-unlocked-schedule-test-composition";

const runtime = vi.hoisted(() => ({ application: undefined as unknown as ScheduleApplication, compositionFactory: undefined as ReturnType<typeof createUnlockedScheduleTestComposition>["compositionFactory"] | undefined }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/config/prototype-composition", () => ({ get scheduleApplication() { return runtime.application; } }));
vi.mock("sonner", () => ({ toast }));

import { SchedulePlanner } from "./schedule-planner";

const mondayFirst = encodeScheduleDroppableId({ dayOfWeek: "monday", timeSlotId: "franja-01" });
const tuesdayFirst = encodeScheduleDroppableId({ dayOfWeek: "tuesday", timeSlotId: "franja-01" });

if (!mondayFirst || !tuesdayFirst) throw new Error("No se pudieron crear los destinos DnD de prueba.");

function createRect(left: number, top: number, width = 160, height = 100): ReturnType<HTMLElement["getBoundingClientRect"]> {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  };
}

describe("movimiento DnD real por teclado", () => {
  const getBoundingClientRect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");

  beforeEach(() => {
    toast.success.mockClear();
    toast.error.mockClear();
    getBoundingClientRect.mockImplementation(function rectForScheduleElement(this: HTMLElement) {
      const droppableId = this.getAttribute("data-schedule-droppable-id");
      if (droppableId === mondayFirst) return createRect(100, 100);
      if (droppableId === tuesdayFirst) return createRect(300, 100);
      if (this.getAttribute("data-schedule-draggable-id") === "schedule-item:base:clase-01") return createRect(100, 100);
      return createRect(0, 0, 0, 0);
    });
  });

  afterEach(() => {
    getBoundingClientRect.mockReset();
  });

  async function renderKeyboardPlanner() {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === "clase-01");
    const harness = createScheduleTestApplication(snapshot);
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    const user = userEvent.setup();
    const rendered = render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    const handle = await screen.findByRole("button", { name: "Mover Matemática" });
    return { ...harness, handle, rendered, user };
  }

  it("mueve una clase base con Space, ArrowRight y Space sin tocar el horario base", async () => {
    const { handle, repository, user, rendered } = await renderKeyboardPlanner();
    const beforeBase = await repository.listBaseClasses();
    expect(handle).toBeEnabled();
    expect(handle).toHaveAttribute("type", "button");
    expect(handle.closest("[data-schedule-draggable-id]")).not.toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("Guardando movimiento…")).not.toBeInTheDocument();

    await act(async () => { handle.focus(); });
    expect(handle).toHaveFocus();
    let startCode = "";
    handle.addEventListener("keydown", (event) => { startCode = event.code; }, { once: true });
    await user.keyboard("[Space]");
    expect(startCode).toBe("Space");
    await waitFor(() => expect(handle.closest("[data-schedule-draggable-id]")).toHaveAttribute("data-dragging", "true"));
    expect(toast.success).not.toHaveBeenCalled();
    expect(await repository.listWeeklyChanges()).toEqual([]);

    await user.keyboard("[ArrowRight]");
    expect(rendered.container.querySelector(`[data-schedule-droppable-id='${tuesdayFirst}']`)).toBeInTheDocument();
    await user.keyboard("[Space]");

    await waitFor(async () => expect(await repository.listWeeklyChanges()).toMatchObject([
      { type: "move", baseClassId: "clase-01", targetDayOfWeek: "tuesday", targetTimeSlotId: "franja-01" },
    ]));
    const origin = rendered.container.querySelector("[data-schedule-droppable-id='schedule-slot:monday:franja-01'] article");
    const destination = rendered.container.querySelector("[data-schedule-droppable-id='schedule-slot:tuesday:franja-01'] article");
    expect(origin).toBeNull();
    expect(destination).toHaveAttribute("data-schedule-draggable-id", "schedule-item:moved:weekly-test-01");
    expect(rendered.container.querySelectorAll("[data-schedule-draggable-id]")).toHaveLength(1);
    expect(await repository.listBaseClasses()).toEqual(beforeBase);
    expect(screen.getByText("Movimiento")).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledOnce();
    expect(toast.error).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(destination).not.toHaveAttribute("aria-busy", "true");
    expect(destination).not.toHaveAttribute("data-saving", "true");
    expect(screen.queryByText("Guardando movimiento…")).not.toBeInTheDocument();
    expect(destination?.querySelector("button[aria-label='Mover Matemática']")).toBeEnabled();
  });

  it("cancela con Escape un drag iniciado por teclado sin persistir cambios", async () => {
    const { handle, repository, user, rendered } = await renderKeyboardPlanner();
    await act(async () => { handle.focus(); });
    await user.keyboard("[Space]");
    await waitFor(() => expect(handle.closest("[data-schedule-draggable-id]")).toHaveAttribute("data-dragging", "true"));
    await user.keyboard("[ArrowRight]");
    await user.keyboard("[Escape]");

    await waitFor(async () => expect(await repository.listWeeklyChanges()).toEqual([]));
    const origin = rendered.container.querySelector("[data-schedule-droppable-id='schedule-slot:monday:franja-01'] article");
    const destination = rendered.container.querySelector("[data-schedule-droppable-id='schedule-slot:tuesday:franja-01'] article");
    expect(origin).toHaveAttribute("data-schedule-draggable-id", "schedule-item:base:clase-01");
    expect(destination).toBeNull();
    expect(screen.getByText("No hay cambios temporales en esta semana.")).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(origin).not.toHaveAttribute("data-dragging", "true");
    expect(origin).not.toHaveAttribute("aria-busy", "true");
    expect(origin).not.toHaveAttribute("data-saving", "true");
    expect(origin?.querySelector("button[aria-label='Mover Matemática']")).toBeEnabled();
  });
});
