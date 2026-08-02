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

const monday = encodeScheduleDroppableId({ dayOfWeek: "monday", timeSlotId: "franja-01" });
const tuesday = encodeScheduleDroppableId({ dayOfWeek: "tuesday", timeSlotId: "franja-01" });

if (!monday || !tuesday) throw new Error("No se pudieron crear los destinos DnD de prueba.");

function rect(left: number, top: number): ReturnType<HTMLElement["getBoundingClientRect"]> {
  return { x: left, y: top, left, top, width: 160, height: 100, right: left + 160, bottom: top + 100, toJSON: () => ({}) };
}

describe("anuncios accesibles DnD", () => {
  const getBoundingClientRect = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");

  beforeEach(() => {
    toast.success.mockClear();
    toast.error.mockClear();
    getBoundingClientRect.mockImplementation(function scheduleRect(this: HTMLElement) {
      if (this.getAttribute("data-schedule-droppable-id") === monday) return rect(100, 100);
      if (this.getAttribute("data-schedule-droppable-id") === tuesday) return rect(300, 100);
      if (this.getAttribute("data-schedule-draggable-id") === "schedule-item:base:clase-01") return rect(100, 100);
      return rect(0, 0);
    });
  });

  afterEach(() => getBoundingClientRect.mockReset());

  it("anuncia inicio, destino y cancelación de un drag real por teclado sin persistir", async () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === "clase-01");
    const harness = createScheduleTestApplication(snapshot);
    runtime.application = harness.application;
    runtime.compositionFactory = createUnlockedScheduleTestComposition({ application: harness.application, repository: harness.repository }).compositionFactory;
    const user = userEvent.setup();
    render(<PrototypeDataProvider compositionFactory={runtime.compositionFactory}><SchedulePlanner /></PrototypeDataProvider>);
    const handle = await screen.findByRole("button", { name: "Mover Matemática" });

    await act(async () => handle.focus());
    await user.keyboard("[Space]");
    await waitFor(() => expect(document.querySelector("[data-schedule-dnd-announcement]")).toHaveTextContent("Comenzaste a mover Matemática, grupo 1.º BD, desde lunes, turno mañana, módulo 1.º, de 07:20 a 08:10"));
    await user.keyboard("[ArrowRight]");
    await waitFor(() => expect(document.querySelector("[data-schedule-dnd-announcement]")).toHaveTextContent("Destino martes, turno mañana, módulo 1.º, de 07:20 a 08:10."));
    await user.keyboard("[Escape]");
    await waitFor(() => expect(document.querySelector("[data-schedule-dnd-announcement]")).toHaveTextContent("Movimiento cancelado. Matemática permanece en lunes, turno mañana, módulo 1.º, de 07:20 a 08:10."));
    expect(await harness.repository.listWeeklyChanges()).toEqual([]);
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
