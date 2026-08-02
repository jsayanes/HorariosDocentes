import { beforeEach, describe, expect, it } from "vitest";

import { brandId } from "@/domain/shared/branded-id";
import type { BaseClassId } from "@/domain/schedule/types";
import { MemoryClock } from "@/infrastructure/memory/memory-clock";
import { MemoryIdGenerator } from "@/infrastructure/memory/memory-id-generator";
import { MemoryScheduleRepository } from "@/infrastructure/memory/memory-schedule-repository";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { parseLocalTime } from "@/domain/schedule/value-objects/local-time";
import {
  createBaseClass,
  deleteBaseClass,
  getBaseSchedule,
  updateBaseClass,
} from "./base-classes";

describe("casos de uso del horario base", () => {
  let repository: MemoryScheduleRepository;
  let clock: MemoryClock;
  const newId = brandId<BaseClassId>("base-new");

  beforeEach(() => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    repository = new MemoryScheduleRepository(snapshot);
    clock = new MemoryClock(new Date("2026-07-24T12:00:00.000Z"));
  });

  it("lista, crea, actualiza y elimina una clase válida", async () => {
    const snapshot = await repository.getSnapshot();
    expect((await getBaseSchedule(repository, snapshot.academicYears[0].id)).ok).toBe(true);
    const created = await createBaseClass(
      repository,
      clock,
      new MemoryIdGenerator([newId]),
      {
        academicYearId: snapshot.academicYears[0].id,
        groupId: snapshot.groups[0].id,
        subjectId: snapshot.subjects[0].id,
        institutionId: snapshot.institutions[0].id,
        dayOfWeek: "sunday",
        timeSlotId: snapshot.timeSlots[0].id,
      },
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    clock.set(new Date("2026-07-25T12:00:00.000Z"));
    const updated = await updateBaseClass(repository, clock, {
      ...created.value,
      notes: "Actualizada",
    });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.value.createdAt).toBe(created.value.createdAt);
      expect(updated.value.updatedAt).not.toBe(created.value.updatedAt);
    }
    expect((await deleteBaseClass(repository, newId)).ok).toBe(true);
  });

  it("bloquea solapamiento y referencia inexistente", async () => {
    const snapshot = await repository.getSnapshot();
    const common = {
      academicYearId: snapshot.academicYears[0].id,
      groupId: snapshot.groups[0].id,
      subjectId: snapshot.subjects[0].id,
      institutionId: snapshot.institutions[0].id,
    };
    const overlap = await createBaseClass(
      repository,
      clock,
      new MemoryIdGenerator([newId]),
      { ...common, dayOfWeek: "monday", timeSlotId: snapshot.timeSlots[0].id },
    );
    expect(overlap.ok).toBe(false);
    if (!overlap.ok) expect(overlap.error.code).toBe("SCHEDULE_OVERLAP");

    const invalid = await createBaseClass(
      repository,
      clock,
      new MemoryIdGenerator([newId]),
      { ...common, groupId: "missing" as typeof common.groupId, dayOfWeek: "sunday", timeSlotId: snapshot.timeSlots[0].id },
    );
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.error.code).toBe("NOT_FOUND");
  });

  it("edita una clase en su misma franja sin considerarla un solapamiento", async () => {
    const original = await repository.findBaseClass(brandId<BaseClassId>("clase-01"));
    if (!original) throw new Error("No se encontró la clase base para editar.");

    const result = await updateBaseClass(repository, clock, {
      ...original,
      notes: "Actualización sin cambio horario",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.id).toBe(original.id);
    expect(result.value.notes).toBe("Actualización sin cambio horario");
    expect(await repository.listBaseClasses()).toHaveLength(15);
    expect(await repository.findBaseClass(original.id)).toMatchObject({
      id: original.id,
      dayOfWeek: original.dayOfWeek,
      timeSlotId: original.timeSlotId,
      notes: "Actualización sin cambio horario",
    });
  });

  it("bloquea la edición contra otra clase de distinta duración sin persistir cambios", async () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.timeSlots = snapshot.timeSlots.map((slot) => {
      if (slot.id === "franja-01") {
        return { ...slot, startTime: validTime("08:00"), endTime: validTime("09:00") };
      }
      if (slot.id === "franja-02") {
        return { ...slot, startTime: validTime("09:30"), endTime: validTime("11:00") };
      }
      if (slot.id === "franja-03") {
        return { ...slot, startTime: validTime("08:00"), endTime: validTime("10:00") };
      }
      return slot;
    });
    snapshot.baseClasses = snapshot.baseClasses.filter((item) => item.id === "clase-01" || item.id === "clase-02");
    repository = new MemoryScheduleRepository(snapshot);
    const original = await repository.findBaseClass(brandId<BaseClassId>("clase-01"));
    const other = await repository.findBaseClass(brandId<BaseClassId>("clase-02"));
    if (!original || !other) throw new Error("No se encontraron las clases base de la prueba.");
    const before = await repository.listBaseClasses();

    const result = await updateBaseClass(repository, clock, {
      ...original,
      timeSlotId: brandId("franja-03"),
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe("SCHEDULE_OVERLAP");
    expect(result.error).toMatchObject({
      conflict: { conflictingClassId: other.id },
    });
    expect(await repository.listBaseClasses()).toEqual(before);
    expect(await repository.findBaseClass(original.id)).toEqual(original);
    expect(await repository.findBaseClass(other.id)).toEqual(other);
    expect(await repository.listBaseClasses()).toHaveLength(2);
  });

  it("permite editar hacia una franja adyacente y conserva el id", async () => {
    const snapshot = createInitialScheduleSnapshot();
    snapshot.weeklyChanges = [];
    snapshot.timeSlots = snapshot.timeSlots.map((slot) => {
      if (slot.id === "franja-01") {
        return { ...slot, startTime: validTime("08:00"), endTime: validTime("09:00") };
      }
      if (slot.id === "franja-02") {
        return { ...slot, startTime: validTime("09:00"), endTime: validTime("10:30") };
      }
      return slot;
    });
    snapshot.baseClasses = snapshot.baseClasses
      .filter((item) => item.id === "clase-01" || item.id === "clase-02")
      .map((item) => item.id === "clase-01" ? { ...item, timeSlotId: brandId("franja-03") } : item);
    repository = new MemoryScheduleRepository(snapshot);
    const original = await repository.findBaseClass(brandId<BaseClassId>("clase-01"));
    if (!original) throw new Error("No se encontró la clase base para editar.");

    const result = await updateBaseClass(repository, clock, {
      ...original,
      timeSlotId: brandId("franja-01"),
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.id).toBe(original.id);
    expect(result.value.timeSlotId).toBe(brandId("franja-01"));
    expect(await repository.listBaseClasses()).toHaveLength(2);
  });

  it("devuelve NotFound al actualizar o eliminar ausentes", async () => {
    const snapshot = await repository.getSnapshot();
    const missing = {
      ...snapshot.baseClasses[0],
      id: brandId<BaseClassId>("missing"),
    };
    expect((await updateBaseClass(repository, clock, missing)).ok).toBe(false);
    expect((await deleteBaseClass(repository, missing.id)).ok).toBe(false);
  });

  it("elimina una clase base junto con sus cambios semanales asociados", async () => {
    repository = new MemoryScheduleRepository(createInitialScheduleSnapshot());
    const before = await repository.getSnapshot();
    const result = await deleteBaseClass(repository, brandId<BaseClassId>("clase-01"));
    expect(result.ok).toBe(true);
    const after = await repository.getSnapshot();
    expect(after.baseClasses).toEqual(before.baseClasses.filter((value) => value.id !== "clase-01"));
    expect(after.weeklyChanges.some((value) => value.type !== "extra" && value.baseClassId === "clase-01")).toBe(false);
    expect(after.weeklyChanges.filter((value) => value.type === "extra")).toEqual(before.weeklyChanges.filter((value) => value.type === "extra"));
  });

  it("conserva la clase y sus cambios si el reemplazo atómico falla", async () => {
    repository = new MemoryScheduleRepository(createInitialScheduleSnapshot());
    const before = await repository.getSnapshot();
    repository.failNext("reset");

    const result = await deleteBaseClass(repository, brandId<BaseClassId>("clase-01"));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("REPOSITORY_ERROR");
    expect(await repository.getSnapshot()).toEqual(before);
  });
});

function validTime(value: string) {
  const result = parseLocalTime(value);
  if (!result.ok) throw result.error;
  return result.value;
}
