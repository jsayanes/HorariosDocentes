import { describe, expect, it } from "vitest";

import { buildEffectiveWeek } from "./effective-week";
import { findScheduleOverlap } from "./overlap";
import { DEMO_WEEK_START, createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";

function effectiveClasses() {
  const snapshot = createInitialScheduleSnapshot();
  const week = buildEffectiveWeek(snapshot, DEMO_WEEK_START);
  if (!week.ok) throw week.error;
  return { snapshot, classes: week.value.classes };
}

describe("findScheduleOverlap", () => {
  it("informa la clase conflictiva del mismo día", () => {
    const { snapshot, classes } = effectiveClasses();
    const result = findScheduleOverlap(classes, {
      dayOfWeek: "monday",
      timeSlot: snapshot.timeSlots[1],
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value?.conflictingClassId).toBe("clase-02");
  });

  it("permite la misma hora en otro día", () => {
    const { snapshot, classes } = effectiveClasses();
    const result = findScheduleOverlap(classes, {
      dayOfWeek: "sunday",
      timeSlot: snapshot.timeSlots[0],
    });
    expect(result).toEqual({ ok: true, value: null });
  });

  it("excluye la propia clase base durante un movimiento", () => {
    const { snapshot, classes } = effectiveClasses();
    const moved = classes.find((item) => item.baseClassId === "clase-01");
    expect(moved).toBeDefined();
    const result = findScheduleOverlap(classes, {
      baseClassId: moved?.baseClassId,
      dayOfWeek: moved!.dayOfWeek,
      timeSlot: snapshot.timeSlots[4],
    });
    expect(result).toEqual({ ok: true, value: null });
  });

  it("detecta un conflicto contra una clase ya movida", () => {
    const { snapshot, classes } = effectiveClasses();
    const result = findScheduleOverlap(classes, {
      dayOfWeek: "wednesday",
      timeSlot: snapshot.timeSlots[4],
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value?.conflictingClassId).toBe("cambio-movido");
  });

  it("acepta una colección vacía", () => {
    const snapshot = createInitialScheduleSnapshot();
    expect(findScheduleOverlap([], { dayOfWeek: "monday", timeSlot: snapshot.timeSlots[0] }))
      .toEqual({ ok: true, value: null });
  });

  it("valida intervalos exactos aunque difieran cinco minutos de la franja", () => {
    const { snapshot, classes } = effectiveClasses();
    const result = findScheduleOverlap(classes, {
      dayOfWeek: "monday",
      timeSlot: snapshot.timeSlots[0],
      startTime: "08:05" as typeof classes[number]["startTime"],
      endTime: "08:15" as typeof classes[number]["endTime"],
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value?.conflictingClassId).toBe("clase-02");
  });
});
