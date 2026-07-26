import { describe, expect, it } from "vitest";

import {
  decodeScheduleDraggableId,
  decodeScheduleDroppableId,
  encodeScheduleDraggableId,
  encodeScheduleDroppableId,
} from "./schedule-dnd-ids";

describe("identidades de drag del horario", () => {
  it.each([
    { kind: "base", id: "clase-01" },
    { kind: "moved", id: "cambio-01" },
    { kind: "extra", id: "extra-01" },
  ])("codifica y decodifica una clase $kind", (source) => {
    const encoded = encodeScheduleDraggableId(source);

    expect(encoded).toBe(`schedule-item:${source.kind}:${source.id}`);
    expect(encoded && decodeScheduleDraggableId(encoded)).toEqual(source);
  });

  it.each([
    { kind: "unknown", id: "clase-01" },
    { kind: "base", id: "" },
    { kind: "base", id: "con:separador" },
  ])("rechaza identidad draggable inválida", (source) => {
    expect(encodeScheduleDraggableId(source)).toBeNull();
  });

  it.each([
    "schedule-item:base",
    "schedule-item:unknown:clase-01",
    "schedule-item:base:",
    "texto arbitrario",
  ])("rechaza formato draggable inválido: %s", (value) => {
    expect(decodeScheduleDraggableId(value)).toBeNull();
  });

  it.each([
    { dayOfWeek: "monday", timeSlotId: "franja-01" },
    { dayOfWeek: "sunday", timeSlotId: "franja-06" },
  ])("codifica y decodifica un destino $dayOfWeek", (destination) => {
    const encoded = encodeScheduleDroppableId(destination);

    expect(encoded).toBe(`schedule-slot:${destination.dayOfWeek}:${destination.timeSlotId}`);
    expect(encoded && decodeScheduleDroppableId(encoded)).toEqual(destination);
  });

  it.each([
    { dayOfWeek: "lunes", timeSlotId: "franja-01" },
    { dayOfWeek: "monday", timeSlotId: "" },
    { dayOfWeek: "monday", timeSlotId: "franja:01" },
  ])("rechaza destino droppable inválido", (destination) => {
    expect(encodeScheduleDroppableId(destination)).toBeNull();
  });

  it.each([
    "schedule-slot:monday",
    "schedule-slot:lunes:franja-01",
    "schedule-slot:monday:",
    "texto arbitrario",
  ])("rechaza formato droppable inválido: %s", (value) => {
    expect(decodeScheduleDroppableId(value)).toBeNull();
  });
});
