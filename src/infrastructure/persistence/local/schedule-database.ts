import Dexie, { type Table } from "dexie";

import type {
  BaseClassRecord,
  AcademicYearRecord, EncryptedScheduleRecord, InstitutionRecord, LocalProtectionMetadataRecord, LocationRecord, PersistedLocalCredentialRecord, SubjectRecord, StudentGroupRecord, ScheduleBootstrapRecord, ScheduleGridSettingsRecord,
  TimeSlotRecord,
  WeeklyChangeRecord,
} from "./schedule-storage-dtos";

export const SCHEDULE_DATABASE_VERSION = 5;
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
  localCredentials!: Table<PersistedLocalCredentialRecord, string>;
  localProtectionMetadata!: Table<LocalProtectionMetadataRecord, string>;
  encryptedScheduleRecords!: Table<EncryptedScheduleRecord, string>;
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
    this.version(4).stores({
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
    this.version(SCHEDULE_DATABASE_VERSION).stores({
      academicYears: "id, year",
      locations: "id, name",
      institutions: "id, locationId, name, [locationId+name]",
      subjects: "id, name",
      studentGroups: "id, institutionId, subjectId, active, name, [institutionId+name]",
      scheduleGridSettings: "id",
      scheduleBootstrap: "id",
      localCredentials: "id",
      localProtectionMetadata: "id, state",
      encryptedScheduleRecords: "storageKey, recordType, recordId, [recordType+recordId]",
      baseClasses: "id, academicYearId, dayOfWeek, timeSlotId, institutionId, groupId",
      timeSlots: "id, order, shift, startTime",
      weeklyChanges: "id, weekStart, type, baseClassId, [weekStart+type], [weekStart+baseClassId]",
    }).upgrade(async (transaction) => {
      const metadata = transaction.table("localProtectionMetadata");
      if (!await metadata.get("local-protection")) {
        await metadata.put({
          id: "local-protection",
          version: 1,
          state: "unprotected",
          encryptedSchemaVersion: null,
          updatedAt: "1970-01-01T00:00:00.000Z",
        } satisfies LocalProtectionMetadataRecord);
      }
    });

    this.academicYears = this.table("academicYears");
    this.locations = this.table("locations");
    this.institutions = this.table("institutions");
    this.subjects = this.table("subjects");
    this.studentGroups = this.table("studentGroups");
    this.scheduleGridSettings = this.table("scheduleGridSettings");
    this.scheduleBootstrap = this.table("scheduleBootstrap");
    this.localCredentials = this.table("localCredentials");
    this.localProtectionMetadata = this.table("localProtectionMetadata");
    this.encryptedScheduleRecords = this.table("encryptedScheduleRecords");
    this.baseClasses = this.table("baseClasses");
    this.timeSlots = this.table("timeSlots");
    this.weeklyChanges = this.table("weeklyChanges");
  }

  override open() {
    return super.open().then(async () => {
      if (!await this.localProtectionMetadata.get("local-protection")) {
        await this.localProtectionMetadata.put({
          id: "local-protection",
          version: 1,
          state: "unprotected",
          encryptedSchemaVersion: null,
          updatedAt: "1970-01-01T00:00:00.000Z",
        });
      }
      return this;
    });
  }
}
