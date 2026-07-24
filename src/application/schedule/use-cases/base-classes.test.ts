import { beforeEach, describe, expect, it } from "vitest";

import { brandId } from "@/domain/shared/branded-id";
import type { BaseClassId } from "@/domain/schedule/types";
import { MemoryClock } from "@/infrastructure/memory/memory-clock";
import { MemoryIdGenerator } from "@/infrastructure/memory/memory-id-generator";
import { MemoryScheduleRepository } from "@/infrastructure/memory/memory-schedule-repository";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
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

  it("devuelve NotFound al actualizar o eliminar ausentes", async () => {
    const snapshot = await repository.getSnapshot();
    const missing = {
      ...snapshot.baseClasses[0],
      id: brandId<BaseClassId>("missing"),
    };
    expect((await updateBaseClass(repository, clock, missing)).ok).toBe(false);
    expect((await deleteBaseClass(repository, missing.id)).ok).toBe(false);
  });

  it("impide eliminar una clase base con cambios semanales", async () => {
    repository = new MemoryScheduleRepository(createInitialScheduleSnapshot());
    const result = await deleteBaseClass(repository, brandId<BaseClassId>("clase-01"));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("REFERENCE_CONFLICT");
  });
});
