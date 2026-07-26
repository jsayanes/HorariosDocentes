// @vitest-environment jsdom

import type { ClientRect, KeyboardCoordinateGetter, UniqueIdentifier } from "@dnd-kit/core";
import type { DroppableContainer } from "@dnd-kit/core/dist/store";
import { describe, expect, it } from "vitest";

import { encodeScheduleDroppableId } from "./schedule-dnd-ids";
import { createScheduleKeyboardCoordinateGetter } from "./schedule-keyboard-coordinate-getter";

const timeSlotIds = ["franja-manana", "franja-media", "franja-tarde"] as const;
const realTimeSlotIds = Array.from({ length: 15 }, (_, index) => `franja-${String(index + 1).padStart(2, "0")}`);
const currentCoordinates = { x: 11, y: 17 };
const variableSlotCases: ReadonlyArray<{ slotIds: readonly string[]; currentSlotId: string }> = [
  { slotIds: ["franja-manana"], currentSlotId: "franja-manana" },
  { slotIds: ["franja-manana", "franja-tarde"], currentSlotId: "franja-tarde" },
  { slotIds: timeSlotIds, currentSlotId: "franja-media" },
];

type GetterArgs = Parameters<KeyboardCoordinateGetter>[1];

class TestDroppableContainers extends Map<UniqueIdentifier, DroppableContainer> {
  get(id: UniqueIdentifier | null | undefined) {
    return id === null || id === undefined ? undefined : super.get(id);
  }

  toArray() {
    return [...this.values()];
  }

  getEnabled() {
    return this.toArray().filter((container) => !container.disabled);
  }

  getNodeFor(id: UniqueIdentifier | null | undefined) {
    return this.get(id)?.node.current ?? undefined;
  }
}

function rect(left: number, top: number, width = 40, height = 20): ClientRect {
  return { left, top, width, height, right: left + width, bottom: top + height };
}

function slotId(dayOfWeek: "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday", timeSlotId: string) {
  const id = encodeScheduleDroppableId({ dayOfWeek, timeSlotId });
  if (!id) throw new Error("No se pudo codificar el destino de prueba.");
  return id;
}

function createRects(slotIds: readonly string[]) {
  const rects = new Map<string, ClientRect>();
  const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
  days.forEach((day, dayIndex) => {
    slotIds.forEach((timeSlotId, slotIndex) => {
      rects.set(slotId(day, timeSlotId), rect(dayIndex * 100, slotIndex * 50));
    });
  });
  return rects;
}

function args(overId: string | null, droppableRects: Map<string, ClientRect>, active = "schedule-item:base:active"): GetterArgs {
  return {
    active,
    currentCoordinates,
    context: {
      activatorEvent: null,
      active: null,
      activeNode: null,
      collisionRect: null,
      collisions: null,
      draggableNodes: new Map(),
      draggingNode: null,
      draggingNodeRect: null,
      droppableRects,
      droppableContainers: new TestDroppableContainers(),
      over: overId ? { id: overId, rect: rect(0, 0), disabled: false, data: { current: undefined } } : null,
      scrollableAncestors: [],
      scrollAdjustedTranslate: null,
    },
  };
}

function invoke(
  code: string,
  overId: string | null,
  droppableRects = createRects(timeSlotIds),
  slotIds: readonly string[] = timeSlotIds,
  activeId = "schedule-item:base:active",
) {
  return createScheduleKeyboardCoordinateGetter(slotIds)(
    new KeyboardEvent("keydown", { code }),
    args(overId, droppableRects, activeId),
  );
}

describe("coordinate getter de teclado del horario", () => {
  it("mueve ArrowRight de lunes a martes en la misma franja y devuelve el centro del rect", () => {
    const rects = createRects(timeSlotIds);
    rects.set(slotId("tuesday", "franja-manana"), rect(100, 50, 200, 80));

    expect(invoke("ArrowRight", slotId("monday", "franja-manana"), rects)).toEqual({ x: 200, y: 90 });
  });

  it("mueve ArrowLeft de martes a lunes en la misma franja", () => {
    expect(invoke("ArrowLeft", slotId("tuesday", "franja-media"))).toEqual({ x: 20, y: 60 });
  });

  it("mueve ArrowDown siguiendo el orden recibido y no el nombre del ID", () => {
    expect(invoke("ArrowDown", slotId("monday", "franja-manana"))).toEqual({ x: 20, y: 60 });
  });

  it("mueve ArrowUp a la franja anterior del mismo día", () => {
    expect(invoke("ArrowUp", slotId("wednesday", "franja-media"))).toEqual({ x: 220, y: 10 });
  });

  it("recorre las 15 franjas reales por el orden explícito, incluidos los cambios de turno", () => {
    const rects = createRects(realTimeSlotIds);
    const centerAt = (index: number) => ({ x: 20, y: index * 50 + 10 });

    expect(invoke("ArrowDown", slotId("monday", "franja-06"), rects, realTimeSlotIds)).toEqual(centerAt(6));
    expect(invoke("ArrowDown", slotId("monday", "franja-07"), rects, realTimeSlotIds)).toEqual(centerAt(7));
    expect(invoke("ArrowDown", slotId("monday", "franja-13"), rects, realTimeSlotIds)).toEqual(centerAt(13));
    expect(invoke("ArrowDown", slotId("monday", "franja-15"), rects, realTimeSlotIds)).toEqual(centerAt(14));
    expect(invoke("ArrowUp", slotId("monday", "franja-08"), rects, realTimeSlotIds)).toEqual(centerAt(6));
    expect(invoke("ArrowUp", slotId("monday", "franja-14"), rects, realTimeSlotIds)).toEqual(centerAt(12));
  });

  it.each([
    ["ArrowLeft", slotId("monday", "franja-manana")],
    ["ArrowRight", slotId("sunday", "franja-manana")],
    ["ArrowUp", slotId("monday", "franja-manana")],
    ["ArrowDown", slotId("monday", "franja-tarde")],
  ])("no hace wrap-around en el límite %s", (code, overId) => {
    expect(invoke(code, overId)).toEqual({ x: overId.includes("sunday") ? 620 : 20, y: overId.includes("franja-tarde") ? 110 : 10 });
  });

  it.each(variableSlotCases)("funciona con $slotIds.length franjas", ({ slotIds, currentSlotId }) => {
    const rects = createRects(slotIds);
    expect(invoke("ArrowRight", slotId("monday", currentSlotId), rects, slotIds)).toEqual({
      x: 120,
      y: slotIds.indexOf(currentSlotId) * 50 + 10,
    });
  });

  it("no selecciona un destino arbitrario si falta la celda lógica siguiente", () => {
    const rects = createRects(timeSlotIds);
    rects.delete(slotId("tuesday", "franja-manana"));

    expect(invoke("ArrowRight", slotId("monday", "franja-manana"), rects)).toEqual(currentCoordinates);
  });

  it("no lanza si el ID activo no está registrado", () => {
    expect(() => invoke(
      "ArrowRight",
      slotId("monday", "franja-manana"),
      createRects(timeSlotIds),
      timeSlotIds,
      "schedule-item:base:ausente",
    )).not.toThrow();
  });

  it.each([
    ["ID de destino inválido", "schedule-slot:invalid:franja-manana", "ArrowRight"],
    ["franja desconocida", "schedule-slot:monday:franja-ausente", "ArrowRight"],
    ["sin destino actual", null, "ArrowRight"],
    ["tecla no soportada", slotId("monday", "franja-manana"), "KeyA"],
    ["código vacío", slotId("monday", "franja-manana"), ""],
  ])("devuelve una respuesta segura ante %s", (_scenario, overId, code) => {
    expect(() => invoke(code, overId)).not.toThrow();
    expect(invoke(code, overId)).toEqual(currentCoordinates);
  });

  it("devuelve una respuesta segura si el rect de la celda actual no está registrado", () => {
    const rects = createRects(timeSlotIds);
    rects.delete(slotId("monday", "franja-manana"));

    expect(invoke("ArrowLeft", slotId("monday", "franja-manana"), rects)).toEqual(currentCoordinates);
  });
});
