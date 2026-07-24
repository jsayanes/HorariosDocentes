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
