import type { Clock } from "@/domain/shared/clock";
import {
  NotFoundError,
  ScheduleOverlapError,
  type DomainError,
} from "@/domain/shared/errors";
import type { IdGenerator } from "@/domain/shared/id-generator";
import { brandId } from "@/domain/shared/branded-id";
import { err, ok, type Result } from "@/domain/shared/result";
import { buildEffectiveWeek } from "@/domain/schedule/effective-week";
import { findScheduleOverlap } from "@/domain/schedule/overlap";
import type { ScheduleRepository } from "@/domain/schedule/repository";
import type {
  EffectiveClassId,
  WeeklyCancellation,
  WeeklyChange,
  WeeklyChangeId,
  WeeklyExtraClass,
  WeeklyMove,
} from "@/domain/schedule/types";

import { validateClassReferences } from "./integrity";
import { executeRepositoryOperation } from "./shared";

type MoveDraft = Omit<
  WeeklyMove,
  "id" | "createdAt" | "updatedAt"
>;
type CancellationDraft = Omit<
  WeeklyCancellation,
  "id" | "createdAt" | "updatedAt"
>;
type ExtraDraft = Omit<
  WeeklyExtraClass,
  "id" | "createdAt" | "updatedAt"
>;

async function findExistingBaseChange(
  repository: ScheduleRepository,
  value: Pick<WeeklyMove | WeeklyCancellation, "weekStart" | "baseClassId">,
): Promise<WeeklyMove | WeeklyCancellation | undefined> {
  const changes = await repository.listWeeklyChanges(value.weekStart);
  return changes.find(
    (item): item is WeeklyMove | WeeklyCancellation =>
      item.type !== "extra" && item.baseClassId === value.baseClassId,
  );
}

async function validateMove(
  repository: ScheduleRepository,
  value: WeeklyMove,
): Promise<Result<void, DomainError>> {
  const snapshot = await repository.getSnapshot();
  const baseClass = snapshot.baseClasses.find(
    (item) => item.id === value.baseClassId,
  );
  if (!baseClass) return err(new NotFoundError("Clase base", value.baseClassId));
  const targetTimeSlot = snapshot.timeSlots.find(
    (item) => item.id === value.targetTimeSlotId,
  );
  if (!targetTimeSlot) {
    return err(new NotFoundError("Franja horaria", value.targetTimeSlotId));
  }

  const effectiveWeek = buildEffectiveWeek(
    snapshot,
    value.weekStart,
    baseClass.academicYearId,
  );
  if (!effectiveWeek.ok) return effectiveWeek;
  const conflict = findScheduleOverlap(effectiveWeek.value.classes, {
    baseClassId: value.baseClassId,
    dayOfWeek: value.targetDayOfWeek,
    timeSlot: targetTimeSlot,
    startTime: value.targetStartTime,
    endTime: value.targetEndTime,
  });
  if (!conflict.ok) return conflict;
  return conflict.value
    ? err(new ScheduleOverlapError(conflict.value))
    : ok(undefined);
}

async function validateExtra(
  repository: ScheduleRepository,
  value: WeeklyExtraClass,
): Promise<Result<void, DomainError>> {
  const snapshot = await repository.getSnapshot();
  const references = validateClassReferences(snapshot, value);
  if (!references.ok) return references;
  const timeSlot = snapshot.timeSlots.find((item) => item.id === value.timeSlotId);
  if (!timeSlot) return err(new NotFoundError("Franja horaria", value.timeSlotId));
  const effectiveWeek = buildEffectiveWeek(
    snapshot,
    value.weekStart,
    value.academicYearId,
  );
  if (!effectiveWeek.ok) return effectiveWeek;
  const conflict = findScheduleOverlap(effectiveWeek.value.classes, {
    id: brandId<EffectiveClassId>(value.id),
    dayOfWeek: value.dayOfWeek,
    timeSlot,
    startTime: value.startTime,
    endTime: value.endTime,
  });
  if (!conflict.ok) return conflict;
  return conflict.value
    ? err(new ScheduleOverlapError(conflict.value))
    : ok(undefined);
}

export function moveClassForWeek(
  repository: ScheduleRepository,
  clock: Clock,
  idGenerator: IdGenerator<WeeklyChangeId>,
  draft: MoveDraft,
): Promise<Result<WeeklyMove, DomainError>> {
  return executeRepositoryOperation("moveClassForWeek", async () => {
    const existing = await findExistingBaseChange(repository, draft);
    const now = clock.now().toISOString();
    const value: WeeklyMove = {
      ...draft,
      id: existing?.id ?? idGenerator.generate(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    const validation = await validateMove(repository, value);
    if (!validation.ok) return validation;
    await repository.saveWeeklyChange(value);
    return ok(value);
  });
}

export function cancelClassForWeek(
  repository: ScheduleRepository,
  clock: Clock,
  idGenerator: IdGenerator<WeeklyChangeId>,
  draft: CancellationDraft,
): Promise<Result<WeeklyCancellation, DomainError>> {
  return executeRepositoryOperation("cancelClassForWeek", async () => {
    const baseClass = await repository.findBaseClass(draft.baseClassId);
    if (!baseClass) return err(new NotFoundError("Clase base", draft.baseClassId));
    const existing = await findExistingBaseChange(repository, draft);
    const now = clock.now().toISOString();
    const value: WeeklyCancellation = {
      ...draft,
      id: existing?.id ?? idGenerator.generate(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await repository.saveWeeklyChange(value);
    return ok(value);
  });
}

export function createExtraClassForWeek(
  repository: ScheduleRepository,
  clock: Clock,
  idGenerator: IdGenerator<WeeklyChangeId>,
  draft: ExtraDraft,
): Promise<Result<WeeklyExtraClass, DomainError>> {
  return executeRepositoryOperation("createExtraClassForWeek", async () => {
    const now = clock.now().toISOString();
    const value: WeeklyExtraClass = {
      ...draft,
      id: idGenerator.generate(),
      createdAt: now,
      updatedAt: now,
    };
    const validation = await validateExtra(repository, value);
    if (!validation.ok) return validation;
    await repository.saveWeeklyChange(value);
    return ok(value);
  });
}

export function updateWeeklyChange(
  repository: ScheduleRepository,
  clock: Clock,
  value: WeeklyChange,
): Promise<Result<WeeklyChange, DomainError>> {
  return executeRepositoryOperation("updateWeeklyChange", async () => {
    const existing = await repository.findWeeklyChange(value.id);
    if (!existing) return err(new NotFoundError("Cambio semanal", value.id));
    const updated = {
      ...value,
      createdAt: existing.createdAt,
      updatedAt: clock.now().toISOString(),
    };
    const validation =
      updated.type === "move"
        ? await validateMove(repository, updated)
        : updated.type === "extra"
          ? await validateExtra(repository, updated)
          : (await repository.findBaseClass(updated.baseClassId))
            ? ok(undefined)
            : err(new NotFoundError("Clase base", updated.baseClassId));
    if (!validation.ok) return validation;
    await repository.saveWeeklyChange(updated);
    return ok(updated);
  });
}

export function deleteWeeklyChange(
  repository: ScheduleRepository,
  id: WeeklyChangeId,
): Promise<Result<void, DomainError>> {
  return executeRepositoryOperation("deleteWeeklyChange", async () => {
    const existing = await repository.findWeeklyChange(id);
    if (!existing) return err(new NotFoundError("Cambio semanal", id));
    await repository.deleteWeeklyChange(id);
    return ok(undefined);
  });
}

export function restoreWeek(
  repository: ScheduleRepository,
  weekStart: WeeklyChange["weekStart"],
): Promise<Result<void, DomainError>> {
  return executeRepositoryOperation("restoreWeek", async () => {
    await repository.deleteWeekChanges(weekStart);
    return ok(undefined);
  });
}
