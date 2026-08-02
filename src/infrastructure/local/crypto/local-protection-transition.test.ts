import "fake-indexeddb/auto";

import { afterEach, describe, expect, it } from "vitest";

import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";
import { ScheduleDatabase } from "@/infrastructure/persistence/local/schedule-database";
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
} from "@/infrastructure/persistence/local/schedule-storage-mappers";
import type { PersistedLocalCredentialRecord } from "@/infrastructure/persistence/local/schedule-storage-dtos";

import { LocalCryptoService } from "./local-crypto-service";
import {
  ConcurrentLocalProtectionChangeError,
  InvalidLocalCredentialError,
  LocalProtectionStateError,
  LocalProtectionTransition,
  LocalProtectionTransitionError,
} from "./local-protection-transition";

const databases = new Set<ScheduleDatabase>();
let sequence = 0;
const crypto = new LocalCryptoService({ passwordIterations: 1_000 });
const password = "clave de transición de prueba";
const fixedNow = () => "2026-07-25T12:00:00.000Z";

function database() {
  const value = new ScheduleDatabase(`local-protection-transition-${sequence += 1}`);
  databases.add(value);
  return value;
}

async function createCredential(): Promise<{ credential: PersistedLocalCredentialRecord; key: CryptoKey }> {
  const created = await crypto.createLocalCredential(password, { createdAt: fixedNow() });
  return { credential: { id: "primary", ...created.record }, key: created.key };
}

async function writeSnapshot(db: ScheduleDatabase) {
  const snapshot = createInitialScheduleSnapshot();
  await Promise.all([
    db.academicYears.bulkPut(snapshot.academicYears.map(toAcademicYearRecord)),
    db.locations.bulkPut(snapshot.locations.map(toLocationRecord)),
    db.institutions.bulkPut(snapshot.institutions.map(toInstitutionRecord)),
    db.subjects.bulkPut(snapshot.subjects.map(toSubjectRecord)),
    db.studentGroups.bulkPut(snapshot.groups.map(toStudentGroupRecord)),
    db.timeSlots.bulkPut(snapshot.timeSlots.map(toTimeSlotRecord)),
    db.baseClasses.bulkPut(snapshot.baseClasses.map(toBaseClassRecord)),
    db.weeklyChanges.bulkPut(snapshot.weeklyChanges.map(toWeeklyChangeRecord)),
    db.scheduleGridSettings.put(toScheduleGridSettingsRecord({ activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] })),
    db.scheduleBootstrap.put({ id: "initial-snapshot", version: 1, state: "seeded" }),
  ]);
  return snapshot;
}

async function plainCounts(db: ScheduleDatabase) {
  return Promise.all([
    db.academicYears.count(), db.locations.count(), db.institutions.count(), db.subjects.count(),
    db.studentGroups.count(), db.timeSlots.count(), db.baseClasses.count(), db.weeklyChanges.count(), db.scheduleGridSettings.count(),
  ]);
}

afterEach(async () => {
  await Promise.all([...databases].map(async (db) => {
    db.close();
    await db.delete();
  }));
  databases.clear();
});

describe("LocalProtectionTransition", () => {
  it("cifra todos los DTOs, conserva bootstrap y elimina el plaintext", async () => {
    const db = database();
    const snapshot = await writeSnapshot(db);
    const { credential, key } = await createCredential();
    const transition = new LocalProtectionTransition(crypto, { now: fixedNow });

    await transition.protectExistingDatabase(db, credential, key);

    expect(await plainCounts(db)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(await db.localCredentials.get("primary")).toEqual(credential);
    expect(await db.localProtectionMetadata.get("local-protection")).toEqual({
      id: "local-protection", version: 1, state: "protected", encryptedSchemaVersion: 5, updatedAt: fixedNow(),
    });
    expect(await db.scheduleBootstrap.get("initial-snapshot")).toEqual({ id: "initial-snapshot", version: 1, state: "seeded" });
    const envelopes = await db.encryptedScheduleRecords.toArray();
    expect(envelopes).toHaveLength(
      snapshot.academicYears.length + snapshot.locations.length + snapshot.institutions.length + snapshot.subjects.length
      + snapshot.groups.length + snapshot.timeSlots.length + snapshot.baseClasses.length + snapshot.weeklyChanges.length + 1,
    );
    expect(envelopes.map((record) => [record.recordType, record.recordId])).toEqual(expect.arrayContaining([
      ["academic-year", "anio-2026"], ["schedule-grid-settings", "schedule-grid"], ["weekly-change", "cambio-extra"],
    ]));
    const stored = JSON.stringify(envelopes);
    expect(stored).not.toContain("Matemática");
    expect(stored).not.toContain("Liceo N.º 12 Dr. Luis Batlle");
    expect(stored).not.toContain("Cambio coordinado por reunión institucional.");
  });

  it("protege una base vacía inicializada sin volver a sembrar", async () => {
    const db = database();
    await db.scheduleBootstrap.put({ id: "initial-snapshot", version: 1, state: "seeded" });
    const { credential, key } = await createCredential();

    await new LocalProtectionTransition(crypto, { now: fixedNow }).protectExistingDatabase(db, credential, key);

    expect(await db.encryptedScheduleRecords.count()).toBe(0);
    expect(await db.localCredentials.count()).toBe(1);
    expect(await db.localProtectionMetadata.get("local-protection")).toMatchObject({ state: "protected" });
    expect(await db.scheduleBootstrap.get("initial-snapshot")).toMatchObject({ state: "seeded" });
  });

  it("rechaza credenciales o claves incompatibles sin alterar los datos", async () => {
    const db = database();
    await writeSnapshot(db);
    const first = await createCredential();
    const second = await createCredential();
    const before = await plainCounts(db);

    await expect(new LocalProtectionTransition(crypto, { now: fixedNow }).protectExistingDatabase(db, first.credential, second.key))
      .rejects.toBeInstanceOf(InvalidLocalCredentialError);
    expect(await plainCounts(db)).toEqual(before);
    expect(await db.localCredentials.count()).toBe(0);
    expect(await db.encryptedScheduleRecords.count()).toBe(0);
    expect(await db.localProtectionMetadata.get("local-protection")).toMatchObject({ state: "unprotected" });
  });

  it("rechaza estados protected o transitioning sin recifrar", async () => {
    const db = database();
    await writeSnapshot(db);
    const { credential, key } = await createCredential();
    await db.localProtectionMetadata.put({ id: "local-protection", version: 1, state: "transitioning", encryptedSchemaVersion: null, updatedAt: fixedNow() });

    await expect(new LocalProtectionTransition(crypto).protectExistingDatabase(db, credential, key))
      .rejects.toBeInstanceOf(LocalProtectionStateError);
    await db.localProtectionMetadata.put({ id: "local-protection", version: 1, state: "protected", encryptedSchemaVersion: 5, updatedAt: fixedNow() });
    await expect(new LocalProtectionTransition(crypto).protectExistingDatabase(db, credential, key))
      .rejects.toBeInstanceOf(LocalProtectionStateError);
  });

  it("aborta ante un record corrupto conservando plaintext y permitiendo corregir", async () => {
    const db = database();
    await writeSnapshot(db);
    await db.table("subjects").put({ id: "subject-corrupt", name: 42, createdAt: "invalid", updatedAt: "invalid" });
    const { credential, key } = await createCredential();

    await expect(new LocalProtectionTransition(crypto, { now: fixedNow }).protectExistingDatabase(db, credential, key))
      .rejects.toBeInstanceOf(LocalProtectionTransitionError);
    expect(await db.subjects.get("subject-corrupt")).toBeDefined();
    expect(await db.localCredentials.count()).toBe(0);
    expect(await db.encryptedScheduleRecords.count()).toBe(0);
    expect(await db.localProtectionMetadata.get("local-protection")).toMatchObject({ state: "unprotected" });
  });

  it("revierte completamente una falla de escritura y permite reintentar", async () => {
    const db = database();
    await writeSnapshot(db);
    const { credential, key } = await createCredential();
    const before = await plainCounts(db);
    const failing = new LocalProtectionTransition(crypto, {
      now: fixedNow,
      onStep: (step) => {
        if (step === "before-clear") throw new Error("Fallo controlado de escritura");
      },
    });

    await expect(failing.protectExistingDatabase(db, credential, key)).rejects.toBeInstanceOf(LocalProtectionTransitionError);
    expect(await plainCounts(db)).toEqual(before);
    expect(await db.localCredentials.count()).toBe(0);
    expect(await db.encryptedScheduleRecords.count()).toBe(0);
    expect(await db.localProtectionMetadata.get("local-protection")).toMatchObject({ state: "unprotected" });

    await new LocalProtectionTransition(crypto, { now: fixedNow }).protectExistingDatabase(db, credential, key);
    expect(await db.localProtectionMetadata.get("local-protection")).toMatchObject({ state: "protected" });
  });

  it("detecta cambios concurrentes mediante la huella antes de borrar plaintext", async () => {
    const db = database();
    await writeSnapshot(db);
    const { credential, key } = await createCredential();
    const transition = new LocalProtectionTransition(crypto, {
      now: fixedNow,
      onBeforeCommit: async () => {
        const subject = await db.subjects.get("matematica");
        if (!subject) throw new Error("Falta la materia de prueba.");
        await db.subjects.put({ ...subject, updatedAt: "2026-07-26T12:00:00.000Z" });
      },
    });

    await expect(transition.protectExistingDatabase(db, credential, key)).rejects.toBeInstanceOf(ConcurrentLocalProtectionChangeError);
    expect(await db.localCredentials.count()).toBe(0);
    expect(await db.encryptedScheduleRecords.count()).toBe(0);
    expect(await db.subjects.get("matematica")).toMatchObject({ updatedAt: "2026-07-26T12:00:00.000Z" });
  });

  it("persiste el estado protegido al reabrir y rechaza una segunda transición", async () => {
    const db = database();
    await writeSnapshot(db);
    const { credential, key } = await createCredential();
    const transition = new LocalProtectionTransition(crypto, { now: fixedNow });
    await transition.protectExistingDatabase(db, credential, key);
    const name = db.name;
    db.close();
    databases.delete(db);

    const reopened = new ScheduleDatabase(name);
    databases.add(reopened);
    await reopened.open();
    expect(await reopened.localProtectionMetadata.get("local-protection")).toMatchObject({ state: "protected" });
    expect(await reopened.localCredentials.get("primary")).toEqual(credential);
    expect(await reopened.encryptedScheduleRecords.count()).toBeGreaterThan(0);
    await expect(transition.protectExistingDatabase(reopened, credential, key)).rejects.toBeInstanceOf(LocalProtectionStateError);
  });
});
