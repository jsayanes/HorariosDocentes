import { beforeEach, describe, expect, it } from "vitest";

import { brandId } from "@/domain/shared/branded-id";
import type { BaseClassId, WeeklyChangeId } from "@/domain/schedule/types";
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

  it("restaura todos los tipos de cambio de una semana", async () => {
    repository = new MemoryScheduleRepository(createInitialScheduleSnapshot());
    expect((await restoreWeek(repository, DEMO_WEEK_START)).ok).toBe(true);
    expect(await repository.listWeeklyChanges(DEMO_WEEK_START)).toHaveLength(0);
    expect(await repository.listBaseClasses()).toHaveLength(15);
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
});
