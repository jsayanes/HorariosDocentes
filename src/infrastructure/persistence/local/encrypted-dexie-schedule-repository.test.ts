import "fake-indexeddb/auto";

import { afterEach, describe, expect, it } from "vitest";

import { LocalSessionService } from "@/application/local-session/local-session-service";
import { LocalSessionCryptoAdapter } from "@/infrastructure/local/crypto/local-session-crypto-adapter";
import { LocalCryptoService } from "@/infrastructure/local/crypto/local-crypto-service";
import { LocalProtectionTransition } from "@/infrastructure/local/crypto/local-protection-transition";
import { DexieLocalProtectionTransitionAdapter, DexieLocalSessionStorageAdapter } from "@/infrastructure/persistence/local/dexie-local-session-adapters";
import { ScheduleDatabase } from "@/infrastructure/persistence/local/schedule-database";
import { toAcademicYearRecord, toBaseClassRecord, toInstitutionRecord, toLocationRecord, toScheduleGridSettingsRecord, toStudentGroupRecord, toSubjectRecord, toTimeSlotRecord, toWeeklyChangeRecord } from "@/infrastructure/persistence/local/schedule-storage-mappers";
import { createInitialScheduleSnapshot } from "@/test/fixtures/schedule-fixtures";

import { EncryptedDexieScheduleRepository } from "./encrypted-dexie-schedule-repository";

const databases = new Set<ScheduleDatabase>();
let sequence = 0;
const password = "contraseña cifrada de prueba";
const fixedNow = () => "2026-07-25T12:00:00.000Z";

function database() { const value = new ScheduleDatabase(`encrypted-repository-${sequence += 1}`); databases.add(value); return value; }

async function sessionFor(db: ScheduleDatabase) {
  await db.open();
  const storage = new DexieLocalSessionStorageAdapter(db);
  const primitives = new LocalCryptoService({ passwordIterations: 1_000 });
  const session = new LocalSessionService({
    metadata: storage,
    credentials: storage,
    crypto: new LocalSessionCryptoAdapter(primitives, { now: fixedNow }),
    transition: new DexieLocalProtectionTransitionAdapter(db, new LocalProtectionTransition(primitives, { now: fixedNow })),
  });
  await session.initialize();
  return { session, primitives };
}

async function seedPlain(db: ScheduleDatabase) {
  const snapshot = createInitialScheduleSnapshot();
  await Promise.all([
    db.academicYears.bulkPut(snapshot.academicYears.map(toAcademicYearRecord)), db.locations.bulkPut(snapshot.locations.map(toLocationRecord)),
    db.institutions.bulkPut(snapshot.institutions.map(toInstitutionRecord)), db.subjects.bulkPut(snapshot.subjects.map(toSubjectRecord)),
    db.studentGroups.bulkPut(snapshot.groups.map(toStudentGroupRecord)), db.timeSlots.bulkPut(snapshot.timeSlots.map(toTimeSlotRecord)),
    db.baseClasses.bulkPut(snapshot.baseClasses.map(toBaseClassRecord)), db.weeklyChanges.bulkPut(snapshot.weeklyChanges.map(toWeeklyChangeRecord)),
    db.scheduleGridSettings.put(toScheduleGridSettingsRecord({ activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] })),
  ]);
  return snapshot;
}

afterEach(async () => { await Promise.all([...databases].map(async (db) => { db.close(); await db.delete(); })); databases.clear(); });

describe("EncryptedDexieScheduleRepository", () => {
  it("ejecuta CRUD cifrado independiente para años, localidades, instituciones, materias, grupos, franjas y clases base", async () => {
    const db = database();
    const initial = await seedPlain(db);
    const current = await sessionFor(db);
    await current.session.createProtection(password, password);
    const repository = new EncryptedDexieScheduleRepository(db, current.session, current.primitives);
    const year = initial.academicYears[0]; const location = initial.locations[0]; const institution = initial.institutions[0]; const subject = initial.subjects[0]; const group = initial.groups[0]; const slot = initial.timeSlots[0]; const base = initial.baseClasses[0];
    if (!year || !location || !institution || !subject || !group || !slot || !base) throw new Error("Fixture incompleto.");
    await repository.saveAcademicYear({ ...year, name: "Año cifrado" }); expect((await repository.findAcademicYear(year.id))?.name).toBe("Año cifrado"); await repository.deleteAcademicYear(year.id); expect(await repository.findAcademicYear(year.id)).toBeNull();
    await repository.saveLocation({ ...location, name: "Localidad cifrada" }); expect((await repository.findLocation(location.id))?.name).toBe("Localidad cifrada"); await repository.deleteLocation(location.id); expect(await repository.findLocation(location.id)).toBeNull();
    await repository.saveInstitution({ ...institution, name: "Institución cifrada" }); expect((await repository.findInstitution(institution.id))?.name).toBe("Institución cifrada"); await repository.deleteInstitution(institution.id); expect(await repository.findInstitution(institution.id)).toBeNull();
    await repository.saveSubject({ ...subject, name: "Materia cifrada" }); expect((await repository.findSubject(subject.id))?.name).toBe("Materia cifrada"); await repository.deleteSubject(subject.id); expect(await repository.findSubject(subject.id)).toBeNull();
    await repository.saveGroup({ ...group, name: "Grupo cifrado" }); expect((await repository.findGroup(group.id))?.name).toBe("Grupo cifrado"); await repository.deleteGroup(group.id); expect(await repository.findGroup(group.id)).toBeNull();
    await repository.saveTimeSlot({ ...slot, name: "Franja cifrada" }); expect((await repository.findTimeSlot(slot.id))?.name).toBe("Franja cifrada"); await repository.deleteTimeSlot(slot.id); expect(await repository.findTimeSlot(slot.id)).toBeNull();
    await repository.saveBaseClass({ ...base, dayOfWeek: "sunday" }); expect((await repository.findBaseClass(base.id))?.dayOfWeek).toBe("sunday"); await repository.deleteBaseClass(base.id); expect(await repository.findBaseClass(base.id)).toBeNull();
    expect(await Promise.all([db.academicYears.count(), db.locations.count(), db.institutions.count(), db.subjects.count(), db.studentGroups.count(), db.timeSlots.count(), db.baseClasses.count(), db.weeklyChanges.count(), db.scheduleGridSettings.count()])).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("reemplaza franjas, conserva otros envelopes y elimina cambios semanales de una sola semana", async () => {
    const db = database(); const initial = await seedPlain(db); const current = await sessionFor(db); await current.session.createProtection(password, password); const repository = new EncryptedDexieScheduleRepository(db, current.session, current.primitives);
    const replacement = initial.timeSlots.slice(0, 2).map((value, index) => ({ ...value, order: index }));
    await repository.replaceTimeSlots(replacement); expect((await repository.listTimeSlots()).map((value) => value.id)).toEqual(replacement.map((value) => value.id)); expect((await repository.listSubjects()).length).toBeGreaterThan(0);
    const week = initial.weeklyChanges[0]; if (!week) throw new Error("Falta cambio semanal."); await repository.deleteWeekChanges(week.weekStart); expect(await repository.listWeeklyChanges(week.weekStart)).toEqual([]); expect((await repository.listBaseClasses()).length).toBeGreaterThan(0);
  });

  it("aborta un save si la sesión cambia después del cifrado y conserva el envelope anterior", async () => {
    const db = database(); const initial = await seedPlain(db); const current = await sessionFor(db); await current.session.createProtection(password, password);
    const subject = initial.subjects[0]; if (!subject) throw new Error("Falta materia."); const before = await db.encryptedScheduleRecords.get(`subject:${subject.id}`);
    const repository = new EncryptedDexieScheduleRepository(db, current.session, current.primitives, { beforeCommit: async () => { current.session.lock(); } });
    await expect(repository.saveSubject({ ...subject, name: "No debe persistir" })).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
    expect(await db.encryptedScheduleRecords.get(`subject:${subject.id}`)).toEqual(before);
  });

  it("rechaza operaciones bloqueadas sin modificar el almacenamiento cifrado", async () => {
    const db = database(); const initial = await seedPlain(db); const current = await sessionFor(db); await current.session.createProtection(password, password); current.session.lock();
    const repository = new EncryptedDexieScheduleRepository(db, current.session, current.primitives); const before = await db.encryptedScheduleRecords.toArray(); const subject = initial.subjects[0]; const week = initial.weeklyChanges[0]; if (!subject || !week) throw new Error("Fixture incompleto.");
    await expect(repository.getSnapshot()).rejects.toMatchObject({ code: "REPOSITORY_ERROR" }); await expect(repository.listSubjects()).rejects.toMatchObject({ code: "REPOSITORY_ERROR" }); await expect(repository.saveSubject(subject)).rejects.toMatchObject({ code: "REPOSITORY_ERROR" }); await expect(repository.deleteSubject(subject.id)).rejects.toMatchObject({ code: "REPOSITORY_ERROR" }); await expect(repository.replaceTimeSlots([])).rejects.toMatchObject({ code: "REPOSITORY_ERROR" }); await expect(repository.deleteWeekChanges(week.weekStart)).rejects.toMatchObject({ code: "REPOSITORY_ERROR" }); await expect(repository.reset(initial)).rejects.toMatchObject({ code: "REPOSITORY_ERROR" }); expect(await db.encryptedScheduleRecords.toArray()).toEqual(before);
  });
  it("lee el snapshot completo cifrado por la transición y conserva las tablas en claro vacías", async () => {
    const db = database();
    const original = await seedPlain(db);
    const first = await sessionFor(db);
    await first.session.createProtection(password, password);
    const repository = new EncryptedDexieScheduleRepository(db, first.session, first.primitives);

    const snapshot = await repository.getSnapshot();

    expect(snapshot.academicYears).toEqual(original.academicYears);
    expect(snapshot.baseClasses.map((value) => value.id).sort()).toEqual(original.baseClasses.map((value) => value.id).sort());
    expect(snapshot.weeklyChanges.map((value) => value.id).sort()).toEqual(original.weeklyChanges.map((value) => value.id).sort());
    expect((await repository.getScheduleGridSettings()).activeDays).toContain("saturday");
    expect(await Promise.all([db.academicYears.count(), db.subjects.count(), db.timeSlots.count(), db.baseClasses.count(), db.weeklyChanges.count(), db.scheduleGridSettings.count()])).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("permite CRUD cifrado, settings y persistencia tras reapertura", async () => {
    const db = database();
    await seedPlain(db);
    const first = await sessionFor(db);
    await first.session.createProtection(password, password);
    const repository = new EncryptedDexieScheduleRepository(db, first.session, first.primitives);
    const subject = (await repository.listSubjects())[0];
    await repository.saveSubject({ ...subject, name: "Matemática protegida" });
    await repository.saveScheduleGridSettings({ activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] });
    expect((await repository.findSubject(subject.id))?.name).toBe("Matemática protegida");
    first.session.lock();
    await expect(repository.listSubjects()).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });

    const second = await sessionFor(db);
    await second.session.unlock(password);
    const reopened = new EncryptedDexieScheduleRepository(db, second.session, second.primitives);
    expect((await reopened.findSubject(subject.id))?.name).toBe("Matemática protegida");
    expect((await reopened.getScheduleGridSettings()).activeDays).toContain("saturday");
  });

  it("no permite leer ni escribir con sesión bloqueada y no modifica envelopes", async () => {
    const db = database();
    await seedPlain(db);
    const first = await sessionFor(db);
    await first.session.createProtection(password, password);
    first.session.lock();
    const repository = new EncryptedDexieScheduleRepository(db, first.session, first.primitives);
    const weeklyChange = createInitialScheduleSnapshot().weeklyChanges[0];
    if (!weeklyChange) throw new Error("Falta cambio semanal de prueba.");
    const before = await db.encryptedScheduleRecords.toArray();

    await expect(repository.getSnapshot()).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
    await expect(repository.saveScheduleGridSettings({ activeDays: ["monday"] })).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
    await expect(repository.deleteWeeklyChange(weeklyChange.id)).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
    expect(await db.encryptedScheduleRecords.toArray()).toEqual(before);
  });

  it("normaliza una clave incorrecta y envelopes manipulados sin borrar información", async () => {
    const db = database();
    await seedPlain(db);
    const first = await sessionFor(db);
    await first.session.createProtection(password, password);
    const wrong = new LocalCryptoService({ passwordIterations: 1_000 });
    const credential = await db.localCredentials.get("primary");
    if (!credential) throw new Error("Falta credencial de prueba.");
    const wrongKey = await wrong.createLocalCredential("otra contraseña", { createdAt: fixedNow() });
    const wrongRepository = new EncryptedDexieScheduleRepository(db, { getKeyOrThrow: () => wrongKey.key }, first.primitives);
    await expect(wrongRepository.getSnapshot()).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
    const envelope = await db.encryptedScheduleRecords.toArray().then((values) => values[0]);
    if (!envelope) throw new Error("Falta envelope de prueba.");
    await db.encryptedScheduleRecords.put({ ...envelope, recordId: "id-manipulado" });
    const repository = new EncryptedDexieScheduleRepository(db, first.session, first.primitives);
    await expect(repository.getSnapshot()).rejects.toMatchObject({ code: "REPOSITORY_ERROR" });
    expect(await db.encryptedScheduleRecords.get(envelope.storageKey)).toBeDefined();
  });
});
