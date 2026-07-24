import type { Clock } from "@/domain/shared/clock";
import {
  ConflictError,
  NotFoundError,
  ScheduleOverlapError,
  type DomainError,
} from "@/domain/shared/errors";
import type { IdGenerator } from "@/domain/shared/id-generator";
import { err, ok, type Result } from "@/domain/shared/result";
import { buildEffectiveWeek } from "@/domain/schedule/effective-week";
import { findScheduleOverlap } from "@/domain/schedule/overlap";
import type { ScheduleRepository } from "@/domain/schedule/repository";
import type {
  BaseClass,
  BaseClassId,
} from "@/domain/schedule/types";
import { weekStartFromDate } from "@/domain/schedule/value-objects/week-start";

import { validateClassReferences } from "./integrity";
import { executeRepositoryOperation } from "./shared";

export type BaseClassDraft = Omit<
  BaseClass,
  "id" | "createdAt" | "updatedAt"
>;

export async function getBaseSchedule(
  repository: ScheduleRepository,
  academicYearId?: BaseClass["academicYearId"],
): Promise<Result<BaseClass[], DomainError>> {
  return executeRepositoryOperation("getBaseSchedule", async () =>
    ok(await repository.listBaseClasses(academicYearId)),
  );
}

async function validateBaseClassOverlap(
  repository: ScheduleRepository,
  clock: Clock,
  candidate: BaseClass,
): Promise<Result<void, DomainError>> {
  const snapshot = await repository.getSnapshot();
  const references = validateClassReferences(snapshot, candidate);
  if (!references.ok) return references;
  const timeSlot = snapshot.timeSlots.find(
    (item) => item.id === candidate.timeSlotId,
  );
  if (!timeSlot) return err(new NotFoundError("Franja horaria", candidate.timeSlotId));

  const projected = buildEffectiveWeek(
    { ...snapshot, weeklyChanges: [] },
    weekStartFromDate(clock.now()),
    candidate.academicYearId,
  );
  if (!projected.ok) return projected;
  const conflict = findScheduleOverlap(projected.value.classes, {
    baseClassId: candidate.id,
    dayOfWeek: candidate.dayOfWeek,
    timeSlot,
  });
  if (!conflict.ok) return conflict;
  return conflict.value
    ? err(new ScheduleOverlapError(conflict.value))
    : ok(undefined);
}

export function createBaseClass(
  repository: ScheduleRepository,
  clock: Clock,
  idGenerator: IdGenerator<BaseClassId>,
  draft: BaseClassDraft,
): Promise<Result<BaseClass, DomainError>> {
  return executeRepositoryOperation("createBaseClass", async () => {
    const now = clock.now().toISOString();
    const value: BaseClass = {
      ...draft,
      id: idGenerator.generate(),
      createdAt: now,
      updatedAt: now,
    };
    const validation = await validateBaseClassOverlap(repository, clock, value);
    if (!validation.ok) return validation;
    await repository.saveBaseClass(value);
    return ok(value);
  });
}

export function updateBaseClass(
  repository: ScheduleRepository,
  clock: Clock,
  value: BaseClass,
): Promise<Result<BaseClass, DomainError>> {
  return executeRepositoryOperation("updateBaseClass", async () => {
    const current = await repository.findBaseClass(value.id);
    if (!current) return err(new NotFoundError("Clase base", value.id));
    const updated = {
      ...value,
      createdAt: current.createdAt,
      updatedAt: clock.now().toISOString(),
    };
    const validation = await validateBaseClassOverlap(repository, clock, updated);
    if (!validation.ok) return validation;
    await repository.saveBaseClass(updated);
    return ok(updated);
  });
}

export function deleteBaseClass(
  repository: ScheduleRepository,
  id: BaseClassId,
): Promise<Result<void, DomainError>> {
  return executeRepositoryOperation("deleteBaseClass", async () => {
    const value = await repository.findBaseClass(id);
    if (!value) return err(new NotFoundError("Clase base", id));
    const changes = await repository.listWeeklyChanges();
    if (
      changes.some(
        (change) =>
          change.type !== "extra" && change.baseClassId === value.id,
      )
    ) {
      return err(
        new ConflictError(
          "No se puede eliminar una clase base con cambios semanales.",
          { id },
        ),
      );
    }
    await repository.deleteBaseClass(id);
    return ok(undefined);
  });
}
