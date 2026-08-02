import "fake-indexeddb/auto";

import Dexie from "dexie";
import { afterEach, describe, expect, it } from "vitest";

import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";

import { DexieScheduleRepository } from "./dexie-schedule-repository";
import { ScheduleDatabase, SCHEDULE_DATABASE_VERSION } from "./schedule-database";
import {
  toAcademicYearRecord,
  toBaseClassRecord,
  toInstitutionRecord,
  toLocationRecord,
  toScheduleGridSettingsRecord,
  toStudentGroupRecord,
  toSubjectRecord,
  toTimeSlotRecord,
  toWeeklyChangeRecord,
} from "./schedule-storage-mappers";

const databases = new Set<Dexie>();
let sequence = 0;

const versionOneSchema = {
  academicYears: "id, year",
  locations: "id, name",
  institutions: "id, locationId, name, [locationId+name]",
  subjects: "id, name",
  studentGroups: "id, institutionId, subjectId, active, name, [institutionId+name]",
  baseClasses: "id, dayOfWeek, timeSlotId, institutionId, groupId",
  timeSlots: "id, order, shift, startTime",
  weeklyChanges: "id, weekStart, type, baseClassId, [weekStart+type], [weekStart+baseClassId]",
};

const versionTwoSchema = { ...versionOneSchema, scheduleGridSettings: "id" };
const versionThreeSchema = { ...versionTwoSchema, baseClasses: "id, academicYearId, dayOfWeek, timeSlotId, institutionId, groupId" };
const versionFourSchema = { ...versionThreeSchema, scheduleBootstrap: "id" };

function createLegacyDatabase(version: 1 | 2 | 3 | 4) {
  const database = new Dexie(`schedule-migration-${version}-${sequence += 1}`);
  database.version(version).stores(version === 1 ? versionOneSchema : version === 2 ? versionTwoSchema : version === 3 ? versionThreeSchema : versionFourSchema);
  databases.add(database);
  return database;
}

async function writeLegacySnapshot(database: Dexie, version: 1 | 2 | 3 | 4) {
  const snapshot = createInitialScheduleSnapshot();
  await Promise.all([
    database.table("academicYears").bulkPut(snapshot.academicYears.map(toAcademicYearRecord)),
    database.table("locations").bulkPut(snapshot.locations.map(toLocationRecord)),
    database.table("institutions").bulkPut(snapshot.institutions.map(toInstitutionRecord)),
    database.table("subjects").bulkPut(snapshot.subjects.map(toSubjectRecord)),
    database.table("studentGroups").bulkPut(snapshot.groups.map(toStudentGroupRecord)),
    database.table("baseClasses").bulkPut(snapshot.baseClasses.map(toBaseClassRecord)),
    database.table("timeSlots").bulkPut(snapshot.timeSlots.map(toTimeSlotRecord)),
    database.table("weeklyChanges").bulkPut(snapshot.weeklyChanges.map(toWeeklyChangeRecord)),
  ]);
  if (version >= 2) {
    await database.table("scheduleGridSettings").put(toScheduleGridSettingsRecord({ activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] }));
  }
  if (version >= 4) {
    await database.table("scheduleBootstrap").put({ id: "initial-snapshot", version: 1, state: "seeded" });
  }
  return snapshot;
}

afterEach(async () => {
  await Promise.all([...databases].map(async (database) => {
    database.close();
    await database.delete();
  }));
  databases.clear();
});

describe("migraciones históricas de ScheduleDatabase", () => {
  it.each([1, 2, 3, 4] as const)("migra v%s a v5 sin alterar registros utilizables", async (version) => {
    const legacy = createLegacyDatabase(version);
    const expected = await writeLegacySnapshot(legacy, version);
    const name = legacy.name;
    legacy.close();

    const upgraded = new ScheduleDatabase(name);
    databases.add(upgraded);
    await upgraded.open();
    const repository = new DexieScheduleRepository(upgraded);

    expect(upgraded.verno).toBe(SCHEDULE_DATABASE_VERSION);
    expect(await repository.getSnapshot()).toMatchObject({
      academicYears: expect.arrayContaining(expected.academicYears),
      locations: expect.arrayContaining(expected.locations),
      institutions: expect.arrayContaining(expected.institutions),
      subjects: expect.arrayContaining(expected.subjects),
      groups: expect.arrayContaining(expected.groups),
      timeSlots: expect.arrayContaining(expected.timeSlots),
      baseClasses: expect.arrayContaining(expected.baseClasses),
      weeklyChanges: expect.arrayContaining(expected.weeklyChanges),
    });
    expect(await repository.getScheduleGridSettings()).toEqual(
      version === 1
        ? { activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"] }
        : { activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] },
    );
    expect(await upgraded.scheduleBootstrap.get("initial-snapshot")).toEqual(
      version === 4 ? { id: "initial-snapshot", version: 1, state: "seeded" } : undefined,
    );
    expect(await upgraded.localCredentials.count()).toBe(0);
    expect(await upgraded.encryptedScheduleRecords.count()).toBe(0);
    expect(await upgraded.localProtectionMetadata.get("local-protection")).toMatchObject({ state: "unprotected", encryptedSchemaVersion: null });

    await repository.bootstrap(expected);
    expect(await upgraded.scheduleBootstrap.get("initial-snapshot")).toEqual(
      version === 4 ? { id: "initial-snapshot", version: 1, state: "seeded" } : { id: "initial-snapshot", version: 1, state: "legacy-existing" },
    );
    expect((await repository.getSnapshot()).baseClasses).toEqual(expect.arrayContaining(expected.baseClasses));
  });

  it("abre directamente una base nueva en v5", async () => {
    const database = new ScheduleDatabase(`schedule-migration-v5-${sequence += 1}`);
    databases.add(database);
    await database.open();
    const repository = new DexieScheduleRepository(database);

    expect(database.verno).toBe(5);
    expect(await repository.getSnapshot()).toEqual({
      academicYears: [], locations: [], institutions: [], subjects: [], groups: [], timeSlots: [], baseClasses: [], weeklyChanges: [],
    });
    expect(await database.scheduleBootstrap.get("initial-snapshot")).toBeUndefined();
    expect(await database.localProtectionMetadata.get("local-protection")).toMatchObject({ state: "unprotected", encryptedSchemaVersion: null });
    expect(await database.localCredentials.count()).toBe(0);
  });
});
