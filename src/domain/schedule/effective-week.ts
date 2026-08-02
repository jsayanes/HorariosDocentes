import { brandId } from "@/domain/shared/branded-id";
import { NotFoundError, type DomainError } from "@/domain/shared/errors";
import { err, ok, type Result } from "@/domain/shared/result";

import { getReadableTextColor, resolveClassColor } from "./colors";
import type {
  AcademicYearId,
  BaseClass,
  CanceledClass,
  CatalogSnapshot,
  EffectiveClass,
  EffectiveClassId,
  EffectiveWeek,
  ScheduleSnapshot,
  WeeklyCancellation,
  WeeklyChange,
  WeeklyMove,
} from "./types";
import type { DayOfWeek } from "./value-objects/day-of-week";
import type { WeekStart } from "./value-objects/week-start";

function findEntity<T extends { id: string }>(
  values: ReadonlyArray<T>,
  id: string,
  entityName: string,
): Result<T, NotFoundError> {
  const value = values.find((item) => item.id === id);
  return value ? ok(value) : err(new NotFoundError(entityName, id));
}

function projectBaseClass(
  baseClass: BaseClass,
  catalogs: CatalogSnapshot,
  options?: {
    origin?: EffectiveClass["origin"];
    dayOfWeek?: DayOfWeek;
    timeSlotId?: BaseClass["timeSlotId"];
    startTime?: BaseClass["startTime"];
    endTime?: BaseClass["endTime"];
    notes?: string;
  },
): Result<EffectiveClass, DomainError> {
  const group = findEntity(catalogs.groups, baseClass.groupId, "Grupo");
  if (!group.ok) return group;
  const subject = findEntity(catalogs.subjects, baseClass.subjectId, "Materia");
  if (!subject.ok) return subject;
  const institution = findEntity(
    catalogs.institutions,
    baseClass.institutionId,
    "Institución",
  );
  if (!institution.ok) return institution;
  const location = findEntity(
    catalogs.locations,
    institution.value.locationId,
    "Localidad",
  );
  if (!location.ok) return location;
  const timeSlot = findEntity(
    catalogs.timeSlots,
    options?.timeSlotId ?? baseClass.timeSlotId,
    "Franja horaria",
  );
  if (!timeSlot.ok) return timeSlot;

  const origin = options?.origin ?? {
    type: "base" as const,
    baseClassId: baseClass.id,
  };
  const sourceId =
    origin.type === "base" ? origin.baseClassId : origin.weeklyChangeId;
  const color = resolveClassColor({
    classColor: baseClass.color,
    group: group.value,
    subject: subject.value,
    institution: institution.value,
  });

  return ok({
    id: brandId<EffectiveClassId>(String(sourceId)),
    origin,
    sourceId,
    baseClassId: baseClass.id,
    status: origin.type,
    academicYearId: baseClass.academicYearId,
    group: group.value,
    subject: subject.value,
    institution: institution.value,
    location: location.value,
    dayOfWeek: options?.dayOfWeek ?? baseClass.dayOfWeek,
    timeSlot: timeSlot.value,
    startTime: options?.startTime ?? baseClass.startTime ?? timeSlot.value.startTime,
    endTime: options?.endTime ?? baseClass.endTime ?? timeSlot.value.endTime,
    color,
    textColor: getReadableTextColor(color),
    notes: options?.notes ?? baseClass.notes,
  });
}

function projectExtraClass(
  change: Extract<WeeklyChange, { type: "extra" }>,
  catalogs: CatalogSnapshot,
): Result<EffectiveClass, DomainError> {
  const group = findEntity(catalogs.groups, change.groupId, "Grupo");
  if (!group.ok) return group;
  const subject = findEntity(catalogs.subjects, change.subjectId, "Materia");
  if (!subject.ok) return subject;
  const institution = findEntity(
    catalogs.institutions,
    change.institutionId,
    "Institución",
  );
  if (!institution.ok) return institution;
  const location = findEntity(
    catalogs.locations,
    institution.value.locationId,
    "Localidad",
  );
  if (!location.ok) return location;
  const timeSlot = findEntity(catalogs.timeSlots, change.timeSlotId, "Franja horaria");
  if (!timeSlot.ok) return timeSlot;
  const color = resolveClassColor({
    classColor: change.color,
    group: group.value,
    subject: subject.value,
    institution: institution.value,
  });

  return ok({
    id: brandId<EffectiveClassId>(String(change.id)),
    origin: { type: "extra", weeklyChangeId: change.id },
    sourceId: change.id,
    status: "extra",
    academicYearId: change.academicYearId,
    group: group.value,
    subject: subject.value,
    institution: institution.value,
    location: location.value,
    dayOfWeek: change.dayOfWeek,
    timeSlot: timeSlot.value,
    startTime: change.startTime ?? timeSlot.value.startTime,
    endTime: change.endTime ?? timeSlot.value.endTime,
    color,
    textColor: getReadableTextColor(color),
    notes: change.notes,
  });
}

function projectCancellation(
  change: WeeklyCancellation,
  baseClass: BaseClass,
  catalogs: CatalogSnapshot,
): Result<CanceledClass, DomainError> {
  const group = findEntity(catalogs.groups, baseClass.groupId, "Grupo");
  if (!group.ok) return group;
  const subject = findEntity(catalogs.subjects, baseClass.subjectId, "Materia");
  if (!subject.ok) return subject;
  const institution = findEntity(
    catalogs.institutions,
    baseClass.institutionId,
    "Institución",
  );
  if (!institution.ok) return institution;
  const location = findEntity(
    catalogs.locations,
    institution.value.locationId,
    "Localidad",
  );
  if (!location.ok) return location;
  const timeSlot = findEntity(catalogs.timeSlots, baseClass.timeSlotId, "Franja horaria");
  if (!timeSlot.ok) return timeSlot;

  return ok({
    id: brandId<EffectiveClassId>(String(change.id)),
    changeId: change.id,
    baseClass,
    group: group.value,
    subject: subject.value,
    institution: institution.value,
    location: location.value,
    timeSlot: timeSlot.value,
    notes: change.notes,
  });
}

export function buildEffectiveWeek(
  snapshot: ScheduleSnapshot,
  weekStart: WeekStart,
  academicYearId?: AcademicYearId,
): Result<EffectiveWeek, DomainError> {
  const changes = snapshot.weeklyChanges.filter(
    (change) => change.weekStart === weekStart,
  );
  const changesByBaseClass = new Map<
    string,
    WeeklyMove | WeeklyCancellation
  >();

  for (const change of changes) {
    if (change.type !== "extra") changesByBaseClass.set(change.baseClassId, change);
  }

  const classes: EffectiveClass[] = [];
  const cancellations: CanceledClass[] = [];
  const baseClasses = academicYearId
    ? snapshot.baseClasses.filter((item) => item.academicYearId === academicYearId)
    : snapshot.baseClasses;

  for (const baseClass of baseClasses) {
    const change = changesByBaseClass.get(baseClass.id);
    if (change?.type === "cancellation") {
      const canceled = projectCancellation(change, baseClass, snapshot);
      if (!canceled.ok) return canceled;
      cancellations.push(canceled.value);
      continue;
    }

    const projected = projectBaseClass(baseClass, snapshot, {
      origin:
        change?.type === "move"
          ? {
              type: "moved",
              baseClassId: baseClass.id,
              weeklyChangeId: change.id,
            }
          : undefined,
      dayOfWeek:
        change?.type === "move" ? change.targetDayOfWeek : undefined,
      timeSlotId:
        change?.type === "move" ? change.targetTimeSlotId : undefined,
      startTime:
        change?.type === "move" ? change.targetStartTime : undefined,
      endTime:
        change?.type === "move" ? change.targetEndTime : undefined,
      notes: change?.notes,
    });
    if (!projected.ok) return projected;
    classes.push(projected.value);
  }

  for (const change of changes) {
    if (
      change.type === "extra" &&
      (!academicYearId || change.academicYearId === academicYearId)
    ) {
      const projected = projectExtraClass(change, snapshot);
      if (!projected.ok) return projected;
      classes.push(projected.value);
    }
  }

  return ok({
    weekStart,
    classes,
    cancellations,
    changes: [...changes],
  });
}
