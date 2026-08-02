import { brandId } from "@/domain/shared/branded-id";
import type {
  BaseClass,
  BaseClassId,
  WeeklyCancellation,
  WeeklyChange,
  WeeklyExtraClass,
  WeeklyMove,
  ScheduleShift,
  AcademicYear,
  Location,
  Institution,
  Subject,
  StudentGroup,
  ScheduleGridSettings,
} from "@/domain/schedule/types";
import { isDayOfWeek } from "@/domain/schedule/value-objects/day-of-week";
import { parseLocalTime } from "@/domain/schedule/value-objects/local-time";
import { createTimeRange } from "@/domain/schedule/value-objects/time-range";
import { normalizeWeekStart } from "@/domain/schedule/value-objects/week-start";
import type { TimeSlot } from "@/domain/schedule/types";

import type {
  BaseClassRecord,
  TimeSlotRecord,
  WeeklyChangeRecord,
  AcademicYearRecord, LocationRecord, InstitutionRecord, SubjectRecord, StudentGroupRecord, ScheduleGridSettingsRecord,
} from "./schedule-storage-dtos";

export class PersistedScheduleDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PersistedScheduleDataError";
  }
}

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown, label: string): UnknownRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new PersistedScheduleDataError(`${label} debe ser un registro.`);
  }
  return value as UnknownRecord;
}

function requiredString(record: UnknownRecord, key: string, label: string): string {
  const value = record[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new PersistedScheduleDataError(`${label}.${key} es obligatorio.`);
  }
  return value;
}

function optionalString(record: UnknownRecord, key: string, label: string): string | undefined {
  const value = record[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw new PersistedScheduleDataError(`${label}.${key} debe ser texto.`);
  }
  return value;
}

function requiredBoolean(record: UnknownRecord, key: string, label: string): boolean {
  const value = record[key];
  if (typeof value !== "boolean") {
    throw new PersistedScheduleDataError(`${label}.${key} debe ser booleano.`);
  }
  return value;
}

function requiredNumber(record: UnknownRecord, key: string, label: string): number {
  const value = record[key];
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new PersistedScheduleDataError(`${label}.${key} debe ser un entero.`);
  }
  return value;
}

function requiredIsoDate(record: UnknownRecord, key: string, label: string): string {
  const value = requiredString(record, key, label);
  if (Number.isNaN(Date.parse(value))) throw new PersistedScheduleDataError(`${label}.${key} debe ser una fecha ISO válida.`);
  return value;
}

function catalogOptionalFields(value: { abbreviation?: string; color?: string; subjectId?: string }) {
  return Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined));
}

export function toAcademicYearRecord(value: AcademicYear): AcademicYearRecord { return { ...value }; }
export function fromAcademicYearRecord(value: unknown): AcademicYear {
  const record = asRecord(value, "AcademicYear");
  return { id: brandId(requiredString(record, "id", "AcademicYear")), name: requiredString(record, "name", "AcademicYear"), year: requiredNumber(record, "year", "AcademicYear"), active: requiredBoolean(record, "active", "AcademicYear"), createdAt: requiredIsoDate(record, "createdAt", "AcademicYear"), updatedAt: requiredIsoDate(record, "updatedAt", "AcademicYear") };
}
export function toLocationRecord(value: Location): LocationRecord { return { ...value }; }
export function fromLocationRecord(value: unknown): Location {
  const record = asRecord(value, "Location");
  return { id: brandId(requiredString(record, "id", "Location")), name: requiredString(record, "name", "Location"), createdAt: requiredIsoDate(record, "createdAt", "Location"), updatedAt: requiredIsoDate(record, "updatedAt", "Location") };
}
export function toInstitutionRecord(value: Institution): InstitutionRecord { const { abbreviation, color, ...required } = value; return { ...required, ...catalogOptionalFields({ abbreviation, color }) }; }
export function fromInstitutionRecord(value: unknown): Institution {
  const record = asRecord(value, "Institution"); const abbreviation = optionalString(record, "abbreviation", "Institution"); const color = optionalString(record, "color", "Institution");
  return { id: brandId(requiredString(record, "id", "Institution")), name: requiredString(record, "name", "Institution"), locationId: brandId(requiredString(record, "locationId", "Institution")), createdAt: requiredIsoDate(record, "createdAt", "Institution"), updatedAt: requiredIsoDate(record, "updatedAt", "Institution"), ...catalogOptionalFields({ abbreviation, color }) };
}
export function toSubjectRecord(value: Subject): SubjectRecord { const { abbreviation, color, ...required } = value; return { ...required, ...catalogOptionalFields({ abbreviation, color }) }; }
export function fromSubjectRecord(value: unknown): Subject {
  const record = asRecord(value, "Subject"); const abbreviation = optionalString(record, "abbreviation", "Subject"); const color = optionalString(record, "color", "Subject");
  return { id: brandId(requiredString(record, "id", "Subject")), name: requiredString(record, "name", "Subject"), createdAt: requiredIsoDate(record, "createdAt", "Subject"), updatedAt: requiredIsoDate(record, "updatedAt", "Subject"), ...catalogOptionalFields({ abbreviation, color }) };
}
export function toStudentGroupRecord(value: StudentGroup): StudentGroupRecord { const { subjectId, color, ...required } = value; return { ...required, ...catalogOptionalFields({ subjectId, color }) }; }
export function fromStudentGroupRecord(value: unknown): StudentGroup {
  const record = asRecord(value, "StudentGroup"); const subjectId = optionalString(record, "subjectId", "StudentGroup"); const color = optionalString(record, "color", "StudentGroup");
  return { id: brandId(requiredString(record, "id", "StudentGroup")), name: requiredString(record, "name", "StudentGroup"), institutionId: brandId(requiredString(record, "institutionId", "StudentGroup")), active: requiredBoolean(record, "active", "StudentGroup"), createdAt: requiredIsoDate(record, "createdAt", "StudentGroup"), updatedAt: requiredIsoDate(record, "updatedAt", "StudentGroup"), ...catalogOptionalFields({ subjectId, color }) };
}

export function toScheduleGridSettingsRecord(value: ScheduleGridSettings): ScheduleGridSettingsRecord {
  return { id: "schedule-grid", activeDays: [...value.activeDays] };
}

export function fromScheduleGridSettingsRecord(value: unknown): ScheduleGridSettings {
  const record = asRecord(value, "ScheduleGridSettings");
  if (!Array.isArray(record.activeDays) || !record.activeDays.every(isDayOfWeek)) {
    throw new PersistedScheduleDataError("ScheduleGridSettings.activeDays debe contener días válidos.");
  }
  return { activeDays: [...record.activeDays] };
}

function requiredDay(record: UnknownRecord, key: string, label: string) {
  const value = requiredString(record, key, label);
  if (!isDayOfWeek(value)) {
    throw new PersistedScheduleDataError(`${label}.${key} no es un día válido.`);
  }
  return value;
}

function requiredShift(record: UnknownRecord, label: string): ScheduleShift {
  const value = requiredString(record, "shift", label);
  if (value !== "morning" && value !== "intershift" && value !== "afternoon" && value !== "evening") {
    throw new PersistedScheduleDataError(`${label}.shift no es un turno válido.`);
  }
  return value;
}

function requiredWeekStart(record: UnknownRecord, label: string) {
  const value = requiredString(record, "weekStart", label);
  const normalized = normalizeWeekStart(value);
  if (!normalized.ok || normalized.value !== value) {
    throw new PersistedScheduleDataError(`${label}.weekStart debe ser un lunes YYYY-MM-DD válido.`);
  }
  return normalized.value;
}

function requiredTime(value: string, label: string) {
  const parsed = parseLocalTime(value);
  if (!parsed.ok) throw new PersistedScheduleDataError(`${label} no es una hora válida.`);
  return parsed.value;
}

function optionalFields(value: { color?: string; notes?: string }) {
  return {
    ...(value.color === undefined ? {} : { color: value.color }),
    ...(value.notes === undefined ? {} : { notes: value.notes }),
  };
}

function optionalTimeRange(
  record: UnknownRecord,
  startKey: string,
  endKey: string,
  label: string,
) {
  const start = optionalString(record, startKey, label);
  const end = optionalString(record, endKey, label);
  if (start === undefined && end === undefined) return {};
  if (start === undefined || end === undefined) {
    throw new PersistedScheduleDataError(
      `${label}.${startKey} y ${label}.${endKey} deben guardarse juntos.`,
    );
  }
  const range = createTimeRange(start, end);
  if (!range.ok) {
    throw new PersistedScheduleDataError(`${label} contiene un rango horario inválido.`);
  }
  return { [startKey]: range.value.start, [endKey]: range.value.end };
}

export function toBaseClassRecord(value: BaseClass): BaseClassRecord {
  const { color, notes, ...required } = value;
  return { ...required, ...optionalFields({ color, notes }) };
}

export function fromBaseClassRecord(value: unknown): BaseClass {
  const record = asRecord(value, "ClaseBase");
  return {
    id: brandId<BaseClassId>(requiredString(record, "id", "ClaseBase")),
    academicYearId: brandId(requiredString(record, "academicYearId", "ClaseBase")),
    groupId: brandId(requiredString(record, "groupId", "ClaseBase")),
    subjectId: brandId(requiredString(record, "subjectId", "ClaseBase")),
    institutionId: brandId(requiredString(record, "institutionId", "ClaseBase")),
    dayOfWeek: requiredDay(record, "dayOfWeek", "ClaseBase"),
    timeSlotId: brandId(requiredString(record, "timeSlotId", "ClaseBase")),
    ...optionalTimeRange(record, "startTime", "endTime", "ClaseBase"),
    createdAt: requiredString(record, "createdAt", "ClaseBase"),
    updatedAt: requiredString(record, "updatedAt", "ClaseBase"),
    ...optionalFields({
      color: optionalString(record, "color", "ClaseBase"),
      notes: optionalString(record, "notes", "ClaseBase"),
    }),
  };
}

export function toTimeSlotRecord(value: TimeSlot): TimeSlotRecord {
  return { ...value };
}

export function fromTimeSlotRecord(value: unknown): TimeSlot {
  const record = asRecord(value, "FranjaHoraria");
  return {
    id: brandId(requiredString(record, "id", "FranjaHoraria")),
    name: requiredString(record, "name", "FranjaHoraria"),
    shift: requiredShift(record, "FranjaHoraria"),
    periodLabel: requiredString(record, "periodLabel", "FranjaHoraria"),
    startTime: requiredTime(requiredString(record, "startTime", "FranjaHoraria"), "FranjaHoraria.startTime"),
    endTime: requiredTime(requiredString(record, "endTime", "FranjaHoraria"), "FranjaHoraria.endTime"),
    order: requiredNumber(record, "order", "FranjaHoraria"),
    active: requiredBoolean(record, "active", "FranjaHoraria"),
  };
}

export function toWeeklyChangeRecord(value: WeeklyChange): WeeklyChangeRecord {
  switch (value.type) {
    case "move": {
      const { notes, ...required } = value;
      return { ...required, ...(notes === undefined ? {} : { notes }) };
    }
    case "cancellation": {
      const { notes, ...required } = value;
      return { ...required, ...(notes === undefined ? {} : { notes }) };
    }
    case "extra": {
      const { color, notes, ...required } = value;
      return { ...required, ...optionalFields({ color, notes }) };
    }
    default: return assertNever(value);
  }
}

export function fromWeeklyChangeRecord(value: unknown): WeeklyChange {
  const record = asRecord(value, "CambioSemanal");
  const type = requiredString(record, "type", "CambioSemanal");
  switch (type) {
    case "move": return fromWeeklyMoveRecord(record);
    case "cancellation": return fromWeeklyCancellationRecord(record);
    case "extra": return fromWeeklyExtraClassRecord(record);
    default: throw new PersistedScheduleDataError("CambioSemanal.type es desconocido.");
  }
}

function fromWeeklyMoveRecord(record: UnknownRecord): WeeklyMove {
  return {
    id: brandId(requiredString(record, "id", "MovimientoSemanal")),
    type: "move",
    weekStart: requiredWeekStart(record, "MovimientoSemanal"),
    baseClassId: brandId(requiredString(record, "baseClassId", "MovimientoSemanal")),
    targetDayOfWeek: requiredDay(record, "targetDayOfWeek", "MovimientoSemanal"),
    targetTimeSlotId: brandId(requiredString(record, "targetTimeSlotId", "MovimientoSemanal")),
    ...optionalTimeRange(record, "targetStartTime", "targetEndTime", "MovimientoSemanal"),
    createdAt: requiredString(record, "createdAt", "MovimientoSemanal"),
    updatedAt: requiredString(record, "updatedAt", "MovimientoSemanal"),
    ...(optionalString(record, "notes", "MovimientoSemanal") === undefined ? {} : { notes: optionalString(record, "notes", "MovimientoSemanal") }),
  };
}

function fromWeeklyCancellationRecord(record: UnknownRecord): WeeklyCancellation {
  return {
    id: brandId(requiredString(record, "id", "CancelacionSemanal")),
    type: "cancellation",
    weekStart: requiredWeekStart(record, "CancelacionSemanal"),
    baseClassId: brandId(requiredString(record, "baseClassId", "CancelacionSemanal")),
    createdAt: requiredString(record, "createdAt", "CancelacionSemanal"),
    updatedAt: requiredString(record, "updatedAt", "CancelacionSemanal"),
    ...(optionalString(record, "notes", "CancelacionSemanal") === undefined ? {} : { notes: optionalString(record, "notes", "CancelacionSemanal") }),
  };
}

function fromWeeklyExtraClassRecord(record: UnknownRecord): WeeklyExtraClass {
  return {
    id: brandId(requiredString(record, "id", "ClaseExtraordinaria")),
    type: "extra",
    weekStart: requiredWeekStart(record, "ClaseExtraordinaria"),
    academicYearId: brandId(requiredString(record, "academicYearId", "ClaseExtraordinaria")),
    groupId: brandId(requiredString(record, "groupId", "ClaseExtraordinaria")),
    subjectId: brandId(requiredString(record, "subjectId", "ClaseExtraordinaria")),
    institutionId: brandId(requiredString(record, "institutionId", "ClaseExtraordinaria")),
    dayOfWeek: requiredDay(record, "dayOfWeek", "ClaseExtraordinaria"),
    timeSlotId: brandId(requiredString(record, "timeSlotId", "ClaseExtraordinaria")),
    ...optionalTimeRange(record, "startTime", "endTime", "ClaseExtraordinaria"),
    createdAt: requiredString(record, "createdAt", "ClaseExtraordinaria"),
    updatedAt: requiredString(record, "updatedAt", "ClaseExtraordinaria"),
    ...optionalFields({
      color: optionalString(record, "color", "ClaseExtraordinaria"),
      notes: optionalString(record, "notes", "ClaseExtraordinaria"),
    }),
  };
}

function assertNever(value: never): never {
  throw new PersistedScheduleDataError(`Cambio semanal no soportado: ${String(value)}.`);
}
