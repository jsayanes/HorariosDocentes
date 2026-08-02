// @vitest-environment jsdom

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { buildEffectiveWeek } from "@/domain/schedule/effective-week";
import { MemoryScheduleRepository } from "@/infrastructure/memory/memory-schedule-repository";
import { DEMO_WEEK_START, createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { ScheduleGrid } from "./components/schedule-grid";
import { ScheduleDndContext, getScheduleMoveRequest } from "./dnd/schedule-dnd-context";
import { encodeScheduleDraggableId, encodeScheduleDroppableId } from "./dnd/schedule-dnd-ids";

function createWeek() {
  const snapshot = createInitialScheduleSnapshot();
  const week = buildEffectiveWeek(snapshot, DEMO_WEEK_START);
  if (!week.ok) throw week.error;
  return { snapshot, week: week.value };
}

describe("infraestructura dnd del horario", () => {
  it("monta un contexto único con tarjetas draggable y destinos por día y franja", () => {
    const { snapshot, week } = createWeek();
    const { container } = render(
      <ScheduleDndContext classes={week.classes} timeSlotIds={snapshot.timeSlots.map((slot) => slot.id)}>
        <ScheduleGrid classes={week.classes} cancellations={week.cancellations} timeSlots={snapshot.timeSlots} />
      </ScheduleDndContext>,
    );

    expect(container.querySelectorAll("[data-schedule-dnd-context]")).toHaveLength(1);
    expect(container.querySelector("[data-schedule-dnd-context]")).toHaveAttribute(
      "data-schedule-dnd-sensors",
      "pointer,touch,keyboard",
    );
    const moved = week.classes.find((item) => item.baseClassId === "clase-01");
    if (!moved) throw new Error("Falta la clase movida de fixture.");
    const movedId = encodeScheduleDraggableId({ kind: moved.status, id: moved.id });
    if (!movedId) throw new Error("No se pudo crear la identidad draggable.");
    const movedCard = container.querySelector(`[data-schedule-draggable-id='${movedId}']`);
    expect(movedCard).toHaveAttribute("data-schedule-draggable-id", movedId);
    expect(movedCard).toHaveAttribute("tabindex", "0");
    const extra = week.classes.find((item) => item.status === "extra");
    if (!extra) throw new Error("Falta la clase extraordinaria del fixture.");
    const extraId = encodeScheduleDraggableId({ kind: extra.status, id: extra.id });
    if (!extraId) throw new Error("No se pudo crear la identidad draggable extraordinaria.");
    const extraCard = container.querySelector(`[data-schedule-draggable-id='${extraId}']`);
    const extraHandle = extraCard?.querySelector("button[aria-label='Mover Programación']");
    expect(extraHandle).toHaveAttribute("type", "button");
    expect(extraHandle).toHaveAttribute("title", "Arrastrar Programación a otro día u horario");
    expect(extraCard).toHaveTextContent("Extra");
    expect(container.querySelectorAll("[data-schedule-droppable-id]")).toHaveLength(75);
    expect(container.querySelector("[data-schedule-droppable-id='schedule-slot:monday:franja-01']")).toBeInTheDocument();
  });

  it("decodifica una solicitud sin persistir y descarta destinos inválidos o iguales", async () => {
    const { snapshot, week } = createWeek();
    const repository = new MemoryScheduleRepository(snapshot);
    const before = await repository.listWeeklyChanges();
    const base = week.classes.find((item) => item.status === "base");
    const extra = week.classes.find((item) => item.status === "extra");
    if (!base || !extra) throw new Error("Faltan clases de fixture para probar dnd.");
    const baseId = encodeScheduleDraggableId({ kind: base.status, id: base.id });
    const destinationId = encodeScheduleDroppableId({ dayOfWeek: "sunday", timeSlotId: "franja-01" });
    const extraId = encodeScheduleDraggableId({ kind: extra.status, id: extra.id });
    if (!baseId || !destinationId || !extraId) throw new Error("No se pudieron crear identidades dnd.");

    expect(getScheduleMoveRequest(week.classes, baseId, destinationId)).toEqual({
      source: base,
      destination: { dayOfWeek: "sunday", timeSlotId: "franja-01" },
    });
    expect(getScheduleMoveRequest(week.classes, baseId, "texto inválido")).toBeNull();
    expect(getScheduleMoveRequest(week.classes, baseId, encodeScheduleDroppableId({ dayOfWeek: base.dayOfWeek, timeSlotId: base.timeSlot.id }))).toBeNull();
    expect(getScheduleMoveRequest(week.classes, extraId, destinationId)).toEqual({
      source: extra,
      destination: { dayOfWeek: "sunday", timeSlotId: "franja-01" },
    });
    expect(await repository.listWeeklyChanges()).toEqual(before);
  });
});
