import { beforeEach, describe, expect, it } from "vitest";

import { brandId } from "@/domain/shared/branded-id";
import type { BaseClassId, WeeklyChangeId } from "@/domain/schedule/types";
import { parseLocalTime } from "@/domain/schedule/value-objects/local-time";
import { MemoryClock } from "@/infrastructure/memory/memory-clock";
import { MemoryIdGenerator } from "@/infrastructure/memory/memory-id-generator";
import { MemoryScheduleRepository } from "@/infrastructure/memory/memory-schedule-repository";
import { DEMO_WEEK_START, createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { getEffectiveWeek } from "./get-effective-week";
import {
  cancelClassForWeek,
  createExtraClassForWeek,
  deleteWeeklyChange,
  moveClassForWeek,
  restoreWeek,
  updateWeeklyChange,
} from "./weekly-changes";

describe("casos de uso de cambios semanales", () => {
  let repository: MemoryScheduleRepository;
  let clock: MemoryClock;
  let ids: MemoryIdGenerator<WeeklyChangeId>;

  beforeEach(() => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    repository = new MemoryScheduleRepository(snapshot);
    clock = new MemoryClock(new Date("2026-07-24T12:00:00.000Z"));
    ids = new MemoryIdGenerator([
      brandId<WeeklyChangeId>("nuevo-1"),
      brandId<WeeklyChangeId>("nuevo-2"),
      brandId<WeeklyChangeId>("nuevo-3"),
    ]);
  });

  it("mueve una clase en la semana sin modificar la clase base", async () => {
    const before = await repository.findBaseClass(brandId<BaseClassId>("clase-01"));
    const result = await moveClassForWeek(repository, clock, ids, {
      type: "move",
      weekStart: DEMO_WEEK_START,
      baseClassId: brandId<BaseClassId>("clase-01"),
      targetDayOfWeek: "sunday",
      targetTimeSlotId: (await repository.listTimeSlots())[0].id,
    });
    expect(result.ok).toBe(true);
    expect(await repository.findBaseClass(brandId<BaseClassId>("clase-01"))).toEqual(before);
    const week = await getEffectiveWeek(repository, DEMO_WEEK_START);
    expect(week.ok).toBe(true);
    if (week.ok) {
      expect(week.value.classes.find((item) => item.baseClassId === "clase-01")?.dayOfWeek).toBe("sunday");
    }
  });

  it("bloquea un movimiento solapado sin persistirlo", async () => {
    const slots = await repository.listTimeSlots();
    const result = await moveClassForWeek(repository, clock, ids, {
      type: "move",
      weekStart: DEMO_WEEK_START,
      baseClassId: brandId<BaseClassId>("clase-01"),
      targetDayOfWeek: "monday",
      targetTimeSlotId: slots[1].id,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("SCHEDULE_OVERLAP");
    expect(await repository.listWeeklyChanges(DEMO_WEEK_START)).toHaveLength(0);
  });

  it("permite cancelar una clase y luego reemplazarlo por un movimiento", async () => {
    const canceled = await cancelClassForWeek(repository, clock, ids, {
      type: "cancellation",
      weekStart: DEMO_WEEK_START,
      baseClassId: brandId<BaseClassId>("clase-01"),
    });
    expect(canceled.ok).toBe(true);
    const moved = await moveClassForWeek(repository, clock, ids, {
      type: "move",
      weekStart: DEMO_WEEK_START,
      baseClassId: brandId<BaseClassId>("clase-01"),
      targetDayOfWeek: "sunday",
      targetTimeSlotId: (await repository.listTimeSlots())[0].id,
    });
    expect(moved.ok).toBe(true);
    expect(await repository.listWeeklyChanges(DEMO_WEEK_START)).toHaveLength(1);
  });

  it("crea, edita y elimina una clase extraordinaria", async () => {
    const snapshot = await repository.getSnapshot();
    const created = await createExtraClassForWeek(repository, clock, ids, {
      type: "extra",
      weekStart: DEMO_WEEK_START,
      academicYearId: snapshot.academicYears[0].id,
      groupId: snapshot.groups[0].id,
      subjectId: snapshot.subjects[0].id,
      institutionId: snapshot.institutions[0].id,
      dayOfWeek: "sunday",
      timeSlotId: snapshot.timeSlots[0].id,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    clock.set(new Date("2026-07-25T12:00:00.000Z"));
    const updated = await updateWeeklyChange(repository, clock, {
      ...created.value,
      notes: "Editada",
    });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.value.createdAt).toBe(created.value.createdAt);
      expect(updated.value.updatedAt).not.toBe(created.value.updatedAt);
    }
    expect((await deleteWeeklyChange(repository, created.value.id)).ok).toBe(true);
    expect(await repository.findWeeklyChange(created.value.id)).toBeNull();
  });

  it("crea una extraordinaria en un intervalo libre con un id determinista", async () => {
    const snapshot = await repository.getSnapshot();
    const beforeBase = await repository.listBaseClasses();
    const result = await createExtraClassForWeek(repository, clock, ids, {
      type: "extra",
      weekStart: DEMO_WEEK_START,
      academicYearId: snapshot.academicYears[0].id,
      groupId: snapshot.groups[0].id,
      subjectId: snapshot.subjects[0].id,
      institutionId: snapshot.institutions[0].id,
      dayOfWeek: "sunday",
      timeSlotId: snapshot.timeSlots[0].id,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.id).toBe(brandId<WeeklyChangeId>("nuevo-1"));
    expect(await repository.listWeeklyChanges(DEMO_WEEK_START)).toEqual([result.value]);
    const week = await getEffectiveWeek(repository, DEMO_WEEK_START);
    expect(week.ok).toBe(true);
    if (week.ok) expect(week.value.classes.filter((item) => item.status === "extra")).toMatchObject([{ sourceId: result.value.id }]);
    expect(await repository.listBaseClasses()).toEqual(beforeBase);
  });

  it("rechaza una extraordinaria que solapa parcialmente una clase base de distinta duración", async () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.timeSlots = snapshot.timeSlots.map((slot) => {
      if (slot.id === "franja-01") return { ...slot, startTime: validTime("08:00"), endTime: validTime("10:00") };
      if (slot.id === "franja-02") return { ...slot, startTime: validTime("09:30"), endTime: validTime("11:00") };
      return slot;
    });
    snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === "clase-01");
    repository = new MemoryScheduleRepository(snapshot);
    const beforeBase = await repository.listBaseClasses();
    const beforeWeek = await getEffectiveWeek(repository, DEMO_WEEK_START);
    const result = await createExtraClassForWeek(repository, clock, ids, {
      type: "extra",
      weekStart: DEMO_WEEK_START,
      academicYearId: snapshot.academicYears[0].id,
      groupId: snapshot.groups[0].id,
      subjectId: snapshot.subjects[0].id,
      institutionId: snapshot.institutions[0].id,
      dayOfWeek: "monday",
      timeSlotId: snapshot.timeSlots[1].id,
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe("SCHEDULE_OVERLAP");
    expect(result.error).toMatchObject({ conflict: { conflictingClassId: brandId("clase-01") } });
    expect(await repository.listWeeklyChanges(DEMO_WEEK_START)).toEqual([]);
    expect(await repository.listBaseClasses()).toEqual(beforeBase);
    expect(await getEffectiveWeek(repository, DEMO_WEEK_START)).toEqual(beforeWeek);
  });

  it("evalúa la posición movida y no la posición base que quedó libre", async () => {
    const snapshot = await repository.getSnapshot();
    const beforeBase = await repository.listBaseClasses();
    const moved = await moveClassForWeek(repository, clock, ids, {
      type: "move",
      weekStart: DEMO_WEEK_START,
      baseClassId: brandId<BaseClassId>("clase-01"),
      targetDayOfWeek: "sunday",
      targetTimeSlotId: snapshot.timeSlots[0].id,
    });
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;

    const inFreedBaseSlot = await createExtraClassForWeek(repository, clock, ids, {
      type: "extra",
      weekStart: DEMO_WEEK_START,
      academicYearId: snapshot.academicYears[0].id,
      groupId: snapshot.groups[0].id,
      subjectId: snapshot.subjects[0].id,
      institutionId: snapshot.institutions[0].id,
      dayOfWeek: "monday",
      timeSlotId: snapshot.timeSlots[0].id,
    });
    expect(inFreedBaseSlot.ok).toBe(true);

    const conflict = await createExtraClassForWeek(repository, clock, ids, {
      type: "extra",
      weekStart: DEMO_WEEK_START,
      academicYearId: snapshot.academicYears[0].id,
      groupId: snapshot.groups[0].id,
      subjectId: snapshot.subjects[0].id,
      institutionId: snapshot.institutions[0].id,
      dayOfWeek: "sunday",
      timeSlotId: snapshot.timeSlots[0].id,
    });
    expect(conflict.ok).toBe(false);
    if (conflict.ok) return;
    expect(conflict.error).toMatchObject({ conflict: { conflictingClassId: moved.value.id } });
    expect(await repository.listWeeklyChanges(DEMO_WEEK_START)).toHaveLength(2);
    expect(await repository.findWeeklyChange(moved.value.id)).toEqual(moved.value);
    expect(await repository.listBaseClasses()).toEqual(beforeBase);
  });

  it("rechaza una segunda extraordinaria solapada y conserva únicamente la primera", async () => {
    const snapshot = await repository.getSnapshot();
    const draft = {
      type: "extra" as const,
      weekStart: DEMO_WEEK_START,
      academicYearId: snapshot.academicYears[0].id,
      groupId: snapshot.groups[0].id,
      subjectId: snapshot.subjects[0].id,
      institutionId: snapshot.institutions[0].id,
      dayOfWeek: "sunday" as const,
      timeSlotId: snapshot.timeSlots[0].id,
    };
    const first = await createExtraClassForWeek(repository, clock, ids, draft);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const beforeWeek = await getEffectiveWeek(repository, DEMO_WEEK_START);
    const second = await createExtraClassForWeek(repository, clock, ids, draft);

    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.error.code).toBe("SCHEDULE_OVERLAP");
    expect(second.error).toMatchObject({ conflict: { conflictingClassId: first.value.id } });
    expect(await repository.listWeeklyChanges(DEMO_WEEK_START)).toEqual([first.value]);
    expect(await getEffectiveWeek(repository, DEMO_WEEK_START)).toEqual(beforeWeek);
  });

  it("permite una extraordinaria en el intervalo liberado por una cancelación", async () => {
    const snapshot = await repository.getSnapshot();
    const base = await repository.findBaseClass(brandId<BaseClassId>("clase-01"));
    if (!base) throw new Error("No se encontró la clase base que se va a cancelar.");
    const canceled = await cancelClassForWeek(repository, clock, ids, {
      type: "cancellation",
      weekStart: DEMO_WEEK_START,
      baseClassId: base.id,
    });
    expect(canceled.ok).toBe(true);
    const extra = await createExtraClassForWeek(repository, clock, ids, {
      type: "extra",
      weekStart: DEMO_WEEK_START,
      academicYearId: snapshot.academicYears[0].id,
      groupId: snapshot.groups[0].id,
      subjectId: snapshot.subjects[0].id,
      institutionId: snapshot.institutions[0].id,
      dayOfWeek: base.dayOfWeek,
      timeSlotId: base.timeSlotId,
    });

    expect(extra.ok).toBe(true);
    if (!extra.ok) return;
    const week = await getEffectiveWeek(repository, DEMO_WEEK_START);
    expect(week.ok).toBe(true);
    if (week.ok) {
      expect(week.value.classes.some((item) => item.baseClassId === base.id)).toBe(false);
      expect(week.value.classes.some((item) => item.sourceId === extra.value.id)).toBe(true);
      expect(week.value.cancellations).toMatchObject([{ baseClass: { id: base.id } }]);
    }
    expect(await repository.findBaseClass(base.id)).toEqual(base);
    expect(await repository.listWeeklyChanges(DEMO_WEEK_START)).toHaveLength(2);
  });

  it("permite una extraordinaria adyacente a una clase efectiva", async () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.timeSlots = snapshot.timeSlots.map((slot) => {
      if (slot.id === "franja-01") return { ...slot, startTime: validTime("08:00"), endTime: validTime("09:30") };
      if (slot.id === "franja-02") return { ...slot, startTime: validTime("09:30"), endTime: validTime("11:15") };
      return slot;
    });
    snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === "clase-01");
    repository = new MemoryScheduleRepository(snapshot);
    const result = await createExtraClassForWeek(repository, clock, ids, {
      type: "extra",
      weekStart: DEMO_WEEK_START,
      academicYearId: snapshot.academicYears[0].id,
      groupId: snapshot.groups[0].id,
      subjectId: snapshot.subjects[0].id,
      institutionId: snapshot.institutions[0].id,
      dayOfWeek: "monday",
      timeSlotId: snapshot.timeSlots[1].id,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const week = await getEffectiveWeek(repository, DEMO_WEEK_START);
    expect(week.ok).toBe(true);
    if (week.ok) expect(week.value.classes).toHaveLength(2);
    expect(await repository.listWeeklyChanges(DEMO_WEEK_START)).toEqual([result.value]);
  });

  it("restaura todos los tipos de cambio de una semana", async () => {
    repository = new MemoryScheduleRepository(createInitialScheduleSnapshot());
    expect((await restoreWeek(repository, DEMO_WEEK_START)).ok).toBe(true);
    expect(await repository.listWeeklyChanges(DEMO_WEEK_START)).toHaveLength(0);
    expect(await repository.listBaseClasses()).toHaveLength(15);
  });

  it("elimina de forma selectiva movimientos, cancelaciones y extraordinarias sin tocar la base", async () => {
    repository = new MemoryScheduleRepository(createInitialScheduleSnapshot());
    const beforeBaseClasses = await repository.listBaseClasses();
    const initialChanges = await repository.listWeeklyChanges(DEMO_WEEK_START);

    for (const change of initialChanges) {
      const result = await deleteWeeklyChange(repository, change.id);
      expect(result.ok).toBe(true);
      expect(await repository.findWeeklyChange(change.id)).toBeNull();
      expect(await repository.listBaseClasses()).toEqual(beforeBaseClasses);
    }

    expect(await repository.listWeeklyChanges(DEMO_WEEK_START)).toEqual([]);
  });

  it("conserva los cambios y permite reintentar si falla el borrado selectivo", async () => {
    repository = new MemoryScheduleRepository(createInitialScheduleSnapshot());
    const change = (await repository.listWeeklyChanges(DEMO_WEEK_START))[0];
    repository.failNext("delete");

    const failed = await deleteWeeklyChange(repository, change.id);
    expect(failed.ok).toBe(false);
    expect(await repository.findWeeklyChange(change.id)).toEqual(change);

    expect((await deleteWeeklyChange(repository, change.id)).ok).toBe(true);
    expect(await repository.findWeeklyChange(change.id)).toBeNull();
  });

  it("convierte un fallo inesperado del repository en RepositoryError", async () => {
    repository.failNext("read");
    const result = await getEffectiveWeek(repository, DEMO_WEEK_START);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("REPOSITORY_ERROR");
  });

  it("devuelve NotFound para cambios inexistentes", async () => {
    const result = await deleteWeeklyChange(repository, brandId<WeeklyChangeId>("ausente"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("NOT_FOUND");
  });

  it("valida clase base y franja de un movimiento", async () => {
    const slots = await repository.listTimeSlots();
    const missingBase = await moveClassForWeek(repository, clock, ids, {
      type: "move",
      weekStart: DEMO_WEEK_START,
      baseClassId: brandId<BaseClassId>("missing"),
      targetDayOfWeek: "sunday",
      targetTimeSlotId: slots[0].id,
    });
    expect(missingBase.ok).toBe(false);

    const missingSlot = await moveClassForWeek(repository, clock, ids, {
      type: "move",
      weekStart: DEMO_WEEK_START,
      baseClassId: brandId<BaseClassId>("clase-01"),
      targetDayOfWeek: "sunday",
      targetTimeSlotId: "missing" as typeof slots[number]["id"],
    });
    expect(missingSlot.ok).toBe(false);
  });

  it("valida referencia y solapamiento de una extraordinaria", async () => {
    const snapshot = await repository.getSnapshot();
    const common = {
      type: "extra" as const,
      weekStart: DEMO_WEEK_START,
      academicYearId: snapshot.academicYears[0].id,
      groupId: snapshot.groups[0].id,
      subjectId: snapshot.subjects[0].id,
      institutionId: snapshot.institutions[0].id,
      dayOfWeek: "monday" as const,
      timeSlotId: snapshot.timeSlots[0].id,
    };
    const overlap = await createExtraClassForWeek(repository, clock, ids, common);
    expect(overlap.ok).toBe(false);
    if (!overlap.ok) expect(overlap.error.code).toBe("SCHEDULE_OVERLAP");

    const missing = await createExtraClassForWeek(repository, clock, ids, {
      ...common,
      groupId: "missing" as typeof common.groupId,
      dayOfWeek: "sunday",
    });
    expect(missing.ok).toBe(false);
  });

  it("valida actualización de cada variante", async () => {
    repository = new MemoryScheduleRepository(createInitialScheduleSnapshot());
    const snapshot = await repository.getSnapshot();
    const move = snapshot.weeklyChanges.find((item) => item.type === "move")!;
    const cancellation = snapshot.weeklyChanges.find((item) => item.type === "cancellation")!;
    const extra = snapshot.weeklyChanges.find((item) => item.type === "extra")!;

    const moved = await updateWeeklyChange(repository, clock, {
      ...move,
      targetDayOfWeek: "sunday",
      targetTimeSlotId: snapshot.timeSlots[0].id,
    });
    expect(moved.ok).toBe(true);
    expect((await updateWeeklyChange(repository, clock, { ...cancellation, notes: "ok" })).ok).toBe(true);
    expect((await updateWeeklyChange(repository, clock, { ...extra, dayOfWeek: "sunday" })).ok).toBe(true);
  });

  it("actualiza una extraordinaria existente sin cambiar su identidad ni crear un movimiento", async () => {
    repository = new MemoryScheduleRepository(createInitialScheduleSnapshot());
    const snapshot = await repository.getSnapshot();
    const extra = snapshot.weeklyChanges.find((item): item is Extract<typeof item, { type: "extra" }> => item.type === "extra");
    if (!extra) throw new Error("Falta la extraordinaria del fixture.");
    const beforeBase = await repository.listBaseClasses();
    const result = await updateWeeklyChange(repository, clock, {
      ...extra,
      dayOfWeek: "sunday",
      timeSlotId: snapshot.timeSlots[0].id,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({ id: extra.id, type: "extra", dayOfWeek: "sunday", timeSlotId: "franja-01", notes: extra.notes, color: extra.color });
    expect((await repository.listWeeklyChanges()).filter((change) => change.type === "extra")).toEqual([result.value]);
    expect((await repository.listWeeklyChanges()).some((change) => change.type === "move" && change.id === extra.id)).toBe(false);
    expect(await repository.listBaseClasses()).toEqual(beforeBase);
  });

  it("rechaza y conserva una extraordinaria al actualizarla sobre una clase efectiva", async () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === "clase-01");
    snapshot.weeklyChanges = snapshot.weeklyChanges.filter((item) => item.type === "extra");
    repository = new MemoryScheduleRepository(snapshot);
    const extra = (await repository.listWeeklyChanges())[0];
    if (extra?.type !== "extra") throw new Error("Falta la extraordinaria del fixture.");
    const before = await repository.listWeeklyChanges();
    const result = await updateWeeklyChange(repository, clock, {
      ...extra,
      dayOfWeek: "monday",
      timeSlotId: "franja-01" as typeof extra.timeSlotId,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("SCHEDULE_OVERLAP");
    expect(await repository.listWeeklyChanges()).toEqual(before);
  });

  it("conserva la extraordinaria original si falla el guardado de su actualización", async () => {
    repository = new MemoryScheduleRepository(createInitialScheduleSnapshot());
    const extra = (await repository.listWeeklyChanges()).find((item): item is Extract<typeof item, { type: "extra" }> => item.type === "extra");
    if (!extra) throw new Error("Falta la extraordinaria del fixture.");
    const before = await repository.listWeeklyChanges();
    repository.failNext("save");
    const result = await updateWeeklyChange(repository, clock, { ...extra, dayOfWeek: "sunday" });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("REPOSITORY_ERROR");
    expect(await repository.listWeeklyChanges()).toEqual(before);
  });
});

function validTime(value: string) {
  const result = parseLocalTime(value);
  if (!result.ok) throw result.error;
  return result.value;
}
