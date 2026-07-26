import Dexie, { type Table } from "dexie";

import type {
  BaseClassRecord,
  AcademicYearRecord, LocationRecord, InstitutionRecord, SubjectRecord, StudentGroupRecord, ScheduleBootstrapRecord, ScheduleGridSettingsRecord,
  TimeSlotRecord,
  WeeklyChangeRecord,
} from "./schedule-storage-dtos";

export const SCHEDULE_DATABASE_VERSION = 4;
export const DEFAULT_SCHEDULE_DATABASE_NAME = "planificador-docente";

/**
 * Esquema local v1. La instancia se crea explícitamente por composición cliente;
 * importar este módulo no abre IndexedDB ni crea una base global.
 */
export class ScheduleDatabase extends Dexie {
  academicYears!: Table<AcademicYearRecord, string>;
  locations!: Table<LocationRecord, string>;
  institutions!: Table<InstitutionRecord, string>;
  subjects!: Table<SubjectRecord, string>;
  studentGroups!: Table<StudentGroupRecord, string>;
  scheduleGridSettings!: Table<ScheduleGridSettingsRecord, string>;
  scheduleBootstrap!: Table<ScheduleBootstrapRecord, string>;
  baseClasses!: Table<BaseClassRecord, string>;
  timeSlots!: Table<TimeSlotRecord, string>;
  weeklyChanges!: Table<WeeklyChangeRecord, string>;

  constructor(databaseName: string) {
    super(databaseName);
    this.version(1).stores({
      academicYears: "id, year",
      locations: "id, name",
      institutions: "id, locationId, name, [locationId+name]",
      subjects: "id, name",
      studentGroups: "id, institutionId, subjectId, active, name, [institutionId+name]",
      baseClasses: "id, dayOfWeek, timeSlotId, institutionId, groupId",
      timeSlots: "id, order, shift, startTime",
      weeklyChanges: "id, weekStart, type, baseClassId, [weekStart+type], [weekStart+baseClassId]",
    });
    this.version(2).stores({
      academicYears: "id, year",
      locations: "id, name",
      institutions: "id, locationId, name, [locationId+name]",
      subjects: "id, name",
      studentGroups: "id, institutionId, subjectId, active, name, [institutionId+name]",
      scheduleGridSettings: "id",
      baseClasses: "id, dayOfWeek, timeSlotId, institutionId, groupId",
      timeSlots: "id, order, shift, startTime",
      weeklyChanges: "id, weekStart, type, baseClassId, [weekStart+type], [weekStart+baseClassId]",
    });
    this.version(3).stores({
      academicYears: "id, year",
      locations: "id, name",
      institutions: "id, locationId, name, [locationId+name]",
      subjects: "id, name",
      studentGroups: "id, institutionId, subjectId, active, name, [institutionId+name]",
      scheduleGridSettings: "id",
      baseClasses: "id, academicYearId, dayOfWeek, timeSlotId, institutionId, groupId",
      timeSlots: "id, order, shift, startTime",
      weeklyChanges: "id, weekStart, type, baseClassId, [weekStart+type], [weekStart+baseClassId]",
    });
    this.version(SCHEDULE_DATABASE_VERSION).stores({
      academicYears: "id, year",
      locations: "id, name",
      institutions: "id, locationId, name, [locationId+name]",
      subjects: "id, name",
      studentGroups: "id, institutionId, subjectId, active, name, [institutionId+name]",
      scheduleGridSettings: "id",
      scheduleBootstrap: "id",
      baseClasses: "id, academicYearId, dayOfWeek, timeSlotId, institutionId, groupId",
      timeSlots: "id, order, shift, startTime",
      weeklyChanges: "id, weekStart, type, baseClassId, [weekStart+type], [weekStart+baseClassId]",
    });

    this.academicYears = this.table("academicYears");
    this.locations = this.table("locations");
    this.institutions = this.table("institutions");
    this.subjects = this.table("subjects");
    this.studentGroups = this.table("studentGroups");
    this.scheduleGridSettings = this.table("scheduleGridSettings");
    this.scheduleBootstrap = this.table("scheduleBootstrap");
    this.baseClasses = this.table("baseClasses");
    this.timeSlots = this.table("timeSlots");
    this.weeklyChanges = this.table("weeklyChanges");
  }
}
