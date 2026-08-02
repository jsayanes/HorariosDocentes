import {
  ConflictError,
  NotFoundError,
  type DomainError,
} from "@/domain/shared/errors";
import { err, ok, type Result } from "@/domain/shared/result";
import type {
  BaseClass,
  Institution,
  ScheduleSnapshot,
  StudentGroup,
  WeeklyExtraClass,
} from "@/domain/schedule/types";

function exists<T extends { id: string }>(
  values: ReadonlyArray<T>,
  id: string,
  entity: string,
): Result<void, NotFoundError> {
  return values.some((item) => item.id === id)
    ? ok(undefined)
    : err(new NotFoundError(entity, id));
}

export function validateInstitutionReferences(
  snapshot: ScheduleSnapshot,
  value: Institution,
): Result<void, DomainError> {
  return exists(snapshot.locations, value.locationId, "Localidad");
}

export function validateGroupReferences(
  snapshot: ScheduleSnapshot,
  value: StudentGroup,
): Result<void, DomainError> {
  const institution = exists(
    snapshot.institutions,
    value.institutionId,
    "Institución",
  );
  if (!institution.ok) return institution;
  return value.subjectId
    ? exists(snapshot.subjects, value.subjectId, "Materia")
    : ok(undefined);
}

export function validateClassReferences(
  snapshot: ScheduleSnapshot,
  value: BaseClass | WeeklyExtraClass,
): Result<void, DomainError> {
  const checks = [
    exists(snapshot.academicYears, value.academicYearId, "Año lectivo"),
    exists(snapshot.groups, value.groupId, "Grupo"),
    exists(snapshot.subjects, value.subjectId, "Materia"),
    exists(snapshot.institutions, value.institutionId, "Institución"),
    exists(snapshot.timeSlots, value.timeSlotId, "Franja horaria"),
  ];
  return checks.find((check) => !check.ok) ?? ok(undefined);
}

export function validateDeletion(
  snapshot: ScheduleSnapshot,
  entity: "academicYear" | "location" | "institution" | "subject" | "group" | "timeSlot",
  id: string,
): Result<void, ConflictError> {
  const extras = snapshot.weeklyChanges.filter(
    (change): change is WeeklyExtraClass => change.type === "extra",
  );
  const referenced =
    entity === "academicYear"
      ? snapshot.baseClasses.some((item) => item.academicYearId === id) ||
        extras.some((item) => item.academicYearId === id)
      : entity === "location"
        ? snapshot.institutions.some((item) => item.locationId === id)
        : entity === "institution"
          ? snapshot.groups.some((item) => item.institutionId === id) ||
            snapshot.baseClasses.some((item) => item.institutionId === id) ||
            extras.some((item) => item.institutionId === id)
          : entity === "subject"
            ? snapshot.groups.some((item) => item.subjectId === id) ||
              snapshot.baseClasses.some((item) => item.subjectId === id) ||
              extras.some((item) => item.subjectId === id)
            : entity === "group"
              ? snapshot.baseClasses.some((item) => item.groupId === id) ||
                extras.some((item) => item.groupId === id)
              : snapshot.baseClasses.some((item) => item.timeSlotId === id) ||
                extras.some((item) => item.timeSlotId === id) ||
                snapshot.weeklyChanges.some(
                  (item) =>
                    item.type === "move" && item.targetTimeSlotId === id,
                );

  return referenced
    ? err(
        new ConflictError("No se puede eliminar una entidad referenciada.", {
          entity,
          id,
        }),
      )
    : ok(undefined);
}

export type CatalogDeletionEntity =
  | "academicYear"
  | "location"
  | "institution"
  | "subject"
  | "group"
  | "timeSlot";

export type CatalogDeletionImpact = {
  academicYears: number;
  locations: number;
  institutions: number;
  subjects: number;
  groups: number;
  timeSlots: number;
  baseClasses: number;
  weeklyChanges: number;
};

export function buildCatalogCascadeDeletion(
  snapshot: ScheduleSnapshot,
  entity: CatalogDeletionEntity,
  id: string,
): { snapshot: ScheduleSnapshot; impact: CatalogDeletionImpact } {
  const academicYearIds = new Set(entity === "academicYear" ? [id] : []);
  const locationIds = new Set(entity === "location" ? [id] : []);
  const institutionIds = new Set(
    snapshot.institutions
      .filter(
        (item) =>
          (entity === "institution" && item.id === id) ||
          locationIds.has(item.locationId),
      )
      .map((item) => item.id),
  );
  const subjectIds = new Set(entity === "subject" ? [id] : []);
  const groupIds = new Set(
    snapshot.groups
      .filter(
        (item) =>
          (entity === "group" && item.id === id) ||
          institutionIds.has(item.institutionId) ||
          (item.subjectId ? subjectIds.has(item.subjectId) : false),
      )
      .map((item) => item.id),
  );
  const timeSlotIds = new Set(entity === "timeSlot" ? [id] : []);
  const baseClassIds = new Set(
    snapshot.baseClasses
      .filter(
        (item) =>
          academicYearIds.has(item.academicYearId) ||
          institutionIds.has(item.institutionId) ||
          subjectIds.has(item.subjectId) ||
          groupIds.has(item.groupId) ||
          timeSlotIds.has(item.timeSlotId),
      )
      .map((item) => item.id),
  );
  const weeklyChangeIds = new Set(
    snapshot.weeklyChanges
      .filter((item) =>
        item.type === "extra"
          ? academicYearIds.has(item.academicYearId) ||
            institutionIds.has(item.institutionId) ||
            subjectIds.has(item.subjectId) ||
            groupIds.has(item.groupId) ||
            timeSlotIds.has(item.timeSlotId)
          : baseClassIds.has(item.baseClassId) ||
            (item.type === "move" && timeSlotIds.has(item.targetTimeSlotId)),
      )
      .map((item) => item.id),
  );

  const nextSnapshot: ScheduleSnapshot = {
    academicYears: snapshot.academicYears.filter(
      (item) => !academicYearIds.has(item.id),
    ),
    locations: snapshot.locations.filter((item) => !locationIds.has(item.id)),
    institutions: snapshot.institutions.filter(
      (item) => !institutionIds.has(item.id),
    ),
    subjects: snapshot.subjects.filter((item) => !subjectIds.has(item.id)),
    groups: snapshot.groups.filter((item) => !groupIds.has(item.id)),
    timeSlots: snapshot.timeSlots.filter((item) => !timeSlotIds.has(item.id)),
    baseClasses: snapshot.baseClasses.filter(
      (item) => !baseClassIds.has(item.id),
    ),
    weeklyChanges: snapshot.weeklyChanges.filter(
      (item) => !weeklyChangeIds.has(item.id),
    ),
  };

  return {
    snapshot: nextSnapshot,
    impact: {
      academicYears:
        snapshot.academicYears.length - nextSnapshot.academicYears.length,
      locations: snapshot.locations.length - nextSnapshot.locations.length,
      institutions:
        snapshot.institutions.length - nextSnapshot.institutions.length,
      subjects: snapshot.subjects.length - nextSnapshot.subjects.length,
      groups: snapshot.groups.length - nextSnapshot.groups.length,
      timeSlots: snapshot.timeSlots.length - nextSnapshot.timeSlots.length,
      baseClasses:
        snapshot.baseClasses.length - nextSnapshot.baseClasses.length,
      weeklyChanges:
        snapshot.weeklyChanges.length - nextSnapshot.weeklyChanges.length,
    },
  };
}
