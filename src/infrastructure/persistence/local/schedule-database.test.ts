import "fake-indexeddb/auto";

import { afterEach, describe, expect, it } from "vitest";

import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";

import { ScheduleDatabase, SCHEDULE_DATABASE_VERSION } from "./schedule-database";
import {
  toBaseClassRecord,
  toTimeSlotRecord,
  toWeeklyChangeRecord,
} from "./schedule-storage-mappers";

const databases = new Set<ScheduleDatabase>();

function database(name: string) {
  const value = new ScheduleDatabase(name);
  databases.add(value);
  return value;
}

afterEach(async () => {
  await Promise.all([...databases].map(async (value) => {
    value.close();
    await value.delete();
  }));
  databases.clear();
});

describe("ScheduleDatabase", () => {
  it("abre una base versionada con las tablas esperadas", async () => {
    const db = database("schedule-database-open");

    await db.open();

    expect(db.verno).toBe(SCHEDULE_DATABASE_VERSION);
    expect(db.tables.map((table) => table.name)).toEqual([
      "academicYears",
      "locations",
      "institutions",
      "subjects",
      "studentGroups",
      "baseClasses",
      "timeSlots",
      "weeklyChanges",
      "scheduleGridSettings",
      "scheduleBootstrap",
      "localCredentials",
      "localProtectionMetadata",
      "encryptedScheduleRecords",
    ]);
    expect(await db.localProtectionMetadata.get("local-protection")).toEqual({
      id: "local-protection",
      version: 1,
      state: "unprotected",
      encryptedSchemaVersion: null,
      updatedAt: "1970-01-01T00:00:00.000Z",
    });
  });

  it("guarda y recupera DTOs de clase, franja y las tres variantes semanales", async () => {
    const snapshot = createInitialScheduleSnapshot();
    const db = database("schedule-database-records");
    const base = toBaseClassRecord(snapshot.baseClasses[0]);
    const timeSlot = toTimeSlotRecord(snapshot.timeSlots[0]);
    const changes = snapshot.weeklyChanges.map(toWeeklyChangeRecord);

    await db.baseClasses.put(base);
    await db.timeSlots.put(timeSlot);
    await db.weeklyChanges.bulkPut(changes);

    expect(await db.baseClasses.get(base.id)).toEqual(base);
    expect(await db.timeSlots.get(timeSlot.id)).toEqual(timeSlot);
    expect(await db.weeklyChanges.toArray()).toEqual(expect.arrayContaining(changes));
  });

  it("guarda y consulta el catálogo relacionado mediante sus índices", async () => {
    const snapshot = createInitialScheduleSnapshot();
    const db = database("schedule-database-catalogs");
    const year = snapshot.academicYears[0]; const location = snapshot.locations[0]; const institution = snapshot.institutions[0]; const subject = snapshot.subjects[0]; const group = snapshot.groups[0];
    await db.academicYears.put(year); await db.locations.put(location); await db.institutions.put(institution); await db.subjects.put(subject); await db.studentGroups.put(group);
    expect(await db.academicYears.where("year").equals(year.year).first()).toEqual(year);
    expect((await db.academicYears.toArray()).filter((item) => item.active)).toEqual([year]);
    expect(await db.locations.where("name").equals(location.name).first()).toEqual(location);
    expect(await db.institutions.where("[locationId+name]").equals([institution.locationId, institution.name]).first()).toEqual(institution);
    expect(await db.subjects.where("name").equals(subject.name).first()).toEqual(subject);
    expect(await db.studentGroups.where("[institutionId+name]").equals([group.institutionId, group.name]).first()).toEqual(group);
  });

  it("consulta los índices usados por semana, tipo, clase base y grupo", async () => {
    const snapshot = createInitialScheduleSnapshot();
    const db = database("schedule-database-indexes");
    const base = toBaseClassRecord(snapshot.baseClasses[0]);
    const changes = snapshot.weeklyChanges.map(toWeeklyChangeRecord);

    await db.baseClasses.put(base);
    await db.weeklyChanges.bulkPut(changes);

    expect(await db.baseClasses.where("groupId").equals(base.groupId).toArray()).toEqual([base]);
    expect(await db.weeklyChanges.where("weekStart").equals(changes[0].weekStart).count()).toBe(3);
    expect(await db.weeklyChanges.where("type").equals("move").count()).toBe(1);
    expect(await db.weeklyChanges.where("[weekStart+baseClassId]").equals([changes[0].weekStart, "clase-01"]).count()).toBe(1);
  });

  it("aísla dos bases con nombres diferentes", async () => {
    const snapshot = createInitialScheduleSnapshot();
    const first = database("schedule-database-first");
    const second = database("schedule-database-second");
    const base = toBaseClassRecord(snapshot.baseClasses[0]);

    await first.baseClasses.put(base);

    expect(await first.baseClasses.count()).toBe(1);
    expect(await second.baseClasses.count()).toBe(0);
  });

  it("persiste datos tras cerrar y reinstanciar con el mismo nombre", async () => {
    const snapshot = createInitialScheduleSnapshot();
    const name = "schedule-database-reopen";
    const first = database(name);
    const base = toBaseClassRecord(snapshot.baseClasses[0]);

    await first.baseClasses.put(base);
    first.close();
    databases.delete(first);

    const second = database(name);
    expect(await second.baseClasses.get(base.id)).toEqual(base);
  });

  it("elimina la base y una nueva instancia queda vacía", async () => {
    const snapshot = createInitialScheduleSnapshot();
    const name = "schedule-database-delete";
    const first = database(name);
    await first.baseClasses.put(toBaseClassRecord(snapshot.baseClasses[0]));
    first.close();
    await first.delete();
    databases.delete(first);

    const second = database(name);
    expect(await second.baseClasses.count()).toBe(0);
  });
});
