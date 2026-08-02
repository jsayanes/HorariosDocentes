import { RepositoryError } from "@/domain/shared/errors";
import type { ScheduleRepository } from "@/domain/schedule/repository";
import type { AcademicYear, AcademicYearId, BaseClass, BaseClassId, CatalogSnapshot, GroupId, Institution, InstitutionId, Location, LocationId, ScheduleGridSettings, ScheduleSnapshot, StudentGroup, Subject, SubjectId, TimeSlot, TimeSlotId, WeeklyChange, WeeklyChangeId } from "@/domain/schedule/types";
import type { WeekStart } from "@/domain/schedule/value-objects/week-start";
import { LocalSessionLockedError } from "@/application/local-session/local-session-errors";
import type { LocalSessionKeyStore } from "@/application/local-session/local-session-ports";
import { LocalCryptoService } from "@/infrastructure/local/crypto/local-crypto-service";

import { ScheduleDatabase } from "./schedule-database";
import type { EncryptedScheduleRecord } from "./schedule-storage-dtos";
import { fromAcademicYearRecord, fromBaseClassRecord, fromInstitutionRecord, fromLocationRecord, fromScheduleGridSettingsRecord, fromStudentGroupRecord, fromSubjectRecord, fromTimeSlotRecord, fromWeeklyChangeRecord, toAcademicYearRecord, toBaseClassRecord, toInstitutionRecord, toLocationRecord, toScheduleGridSettingsRecord, toStudentGroupRecord, toSubjectRecord, toTimeSlotRecord, toWeeklyChangeRecord } from "./schedule-storage-mappers";

const SCHEMA_VERSION = 5;
const SETTINGS_ID = "schedule-grid";
const DEFAULT_GRID_SETTINGS: ScheduleGridSettings = { activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"] };

const RECORD_TYPES = {
  academicYear: "academic-year",
  location: "location",
  institution: "institution",
  subject: "subject",
  group: "student-group",
  timeSlot: "time-slot",
  baseClass: "base-class",
  weeklyChange: "weekly-change",
  settings: "schedule-grid-settings",
} as const;
const KNOWN_RECORD_TYPES = new Set<string>(Object.values(RECORD_TYPES));

type RecordType = (typeof RECORD_TYPES)[keyof typeof RECORD_TYPES];
type Mapper<T, R> = { to(value: T): R; from(value: R): T };
type LocalEncryptionKeyProvider = Pick<LocalSessionKeyStore, "get"> | { getKeyOrThrow(): CryptoKey };
export type EncryptedRepositoryTestHooks = { beforeCommit?: () => Promise<void> };
type ValidatedEnvelopeIndex = Map<RecordType, EncryptedScheduleRecord[]>;

function keyFor(type: RecordType, id: string): string {
  if (!type || !id) throw new Error("Envelope sin identidad válida.");
  return `${type}:${id}`;
}
function isBase64(value: string): boolean { return value.length > 0 && value.length % 4 === 0 && /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value); }
function validateEncryptedEnvelopeSet(values: EncryptedScheduleRecord[]): ValidatedEnvelopeIndex {
  const index: ValidatedEnvelopeIndex = new Map(); const identities = new Set<string>(); const keys = new Set<string>();
  for (const value of values) {
    if (!KNOWN_RECORD_TYPES.has(value.recordType) || !value.recordId.trim() || value.recordId.trim() !== value.recordId || value.payloadVersion !== 1 || value.encryptedPayload.version !== 1 || value.encryptedPayload.algorithm !== "AES-GCM" || !isBase64(value.encryptedPayload.iv) || !isBase64(value.encryptedPayload.ciphertext)) throw new Error("Envelope cifrado inválido.");
    const type = value.recordType as RecordType; const canonical = keyFor(type, value.recordId); const identity = `${type}\u0000${value.recordId}`;
    if (value.storageKey !== canonical || keys.has(value.storageKey) || identities.has(identity)) throw new Error("Envelope cifrado inválido.");
    keys.add(value.storageKey); identities.add(identity); const collection = index.get(type) ?? []; collection.push(value); index.set(type, collection);
  }
  return index;
}

function compareText(left: string, right: string): number { return left.localeCompare(right, "es", { sensitivity: "base" }); }
function byName<T extends { id: string; name: string }>(values: T[]): T[] { return values.sort((a, b) => compareText(a.name, b.name) || compareText(a.id, b.id)); }

/** Repository de instalaciones protegidas: no consulta ni modifica tablas funcionales en claro. */
export class EncryptedDexieScheduleRepository implements ScheduleRepository {
  constructor(
    private readonly database: ScheduleDatabase,
    private readonly keys: LocalEncryptionKeyProvider,
    private readonly crypto: LocalCryptoService,
    private readonly hooks: EncryptedRepositoryTestHooks = {},
  ) {}

  private async operation<T>(name: string, action: () => Promise<T>): Promise<T> {
    try { return await action(); } catch (error) { if (error instanceof RepositoryError) throw error; throw new RepositoryError(name, error); }
  }

  private async key(): Promise<CryptoKey> {
    const metadata = await this.database.localProtectionMetadata.get("local-protection");
    if (!metadata || metadata.state !== "protected") throw new Error("La base local no está protegida.");
    if (await this.database.localCredentials.count() !== 1) throw new Error("La credencial local no está disponible.");
    if ("getKeyOrThrow" in this.keys) return this.keys.getKeyOrThrow();
    const value = this.keys.get();
    if (!value) throw new LocalSessionLockedError();
    return value;
  }

  private context(type: RecordType, id: string) { return { scope: "schedule-data", recordType: type, recordId: id, schemaVersion: SCHEMA_VERSION }; }

  private async read<T, R>(type: RecordType, id: string, mapper: Mapper<T, R>): Promise<T | null> {
    await this.key(); const envelope = (validateEncryptedEnvelopeSet(await this.database.encryptedScheduleRecords.toArray()).get(type) ?? []).find((value) => value.recordId === id);
    if (!envelope) return null;
    return this.decrypt(envelope, type, id, mapper);
  }

  private async readAll<T, R>(type: RecordType, mapper: Mapper<T, R>): Promise<T[]> {
    await this.key(); const records = validateEncryptedEnvelopeSet(await this.database.encryptedScheduleRecords.toArray()).get(type) ?? [];
    return Promise.all(records.map((record) => this.decrypt(record, type, record.recordId, mapper)));
  }

  private async validatedIndex(): Promise<ValidatedEnvelopeIndex> { await this.key(); return validateEncryptedEnvelopeSet(await this.database.encryptedScheduleRecords.toArray()); }
  private async decryptIndex<T, R>(index: ValidatedEnvelopeIndex, type: RecordType, mapper: Mapper<T, R>): Promise<T[]> { return Promise.all((index.get(type) ?? []).map((value) => this.decrypt(value, type, value.recordId, mapper))); }

  private async decrypt<T, R>(envelope: EncryptedScheduleRecord, type: RecordType, id: string, mapper: Mapper<T, R>): Promise<T> {
    if (envelope.recordType !== type || envelope.recordId !== id || envelope.storageKey !== keyFor(type, id) || envelope.payloadVersion !== 1) {
      throw new Error("Envelope cifrado inválido.");
    }
    const plain = await this.crypto.decryptJson<R>(await this.key(), envelope.encryptedPayload, this.context(type, id));
    return mapper.from(plain);
  }

  private async encrypt<T, R>(type: RecordType, value: T & { id: string }, mapper: Mapper<T, R>): Promise<EncryptedScheduleRecord> {
    const key = await this.key();
    const plain = mapper.to(value);
    const encryptedPayload = await this.crypto.encryptJson(key, plain, this.context(type, value.id));
    await this.hooks.beforeCommit?.();
    if ((await this.key()) !== key) throw new LocalSessionLockedError();
    return { storageKey: keyFor(type, value.id), recordType: type, recordId: value.id, payloadVersion: 1, encryptedPayload };
  }

  private async save<T extends { id: string }, R>(name: string, type: RecordType, value: T, mapper: Mapper<T, R>): Promise<void> {
    return this.operation(name, async () => { await this.database.encryptedScheduleRecords.put(await this.encrypt(type, value, mapper)); });
  }
  private async remove(name: string, type: RecordType, id: string): Promise<void> {
    return this.operation(name, async () => { await this.key(); await this.database.encryptedScheduleRecords.delete(keyFor(type, id)); });
  }

  async getScheduleGridSettings(): Promise<ScheduleGridSettings> { return this.operation("getScheduleGridSettings", async () => (await this.read(RECORD_TYPES.settings, SETTINGS_ID, { to: toScheduleGridSettingsRecord, from: fromScheduleGridSettingsRecord })) ?? structuredClone(DEFAULT_GRID_SETTINGS)); }
  async saveScheduleGridSettings(value: ScheduleGridSettings): Promise<void> { return this.operation("saveScheduleGridSettings", async () => {
    const key = await this.key();
    const encryptedPayload = await this.crypto.encryptJson(key, toScheduleGridSettingsRecord(value), this.context(RECORD_TYPES.settings, SETTINGS_ID));
    if ((await this.key()) !== key) throw new LocalSessionLockedError();
    await this.database.encryptedScheduleRecords.put({ storageKey: keyFor(RECORD_TYPES.settings, SETTINGS_ID), recordType: RECORD_TYPES.settings, recordId: SETTINGS_ID, payloadVersion: 1, encryptedPayload });
  }); }

  async bootstrap(snapshot: ScheduleSnapshot): Promise<void> { return this.operation("bootstrap", async () => {
    await this.key();
    if (await this.database.scheduleBootstrap.get("initial-snapshot")) return;
    if (await this.database.encryptedScheduleRecords.count() === 0) {
      await this.reset(snapshot);
      await this.saveScheduleGridSettings(DEFAULT_GRID_SETTINGS);
      await this.database.scheduleBootstrap.put({ id: "initial-snapshot", version: 1, state: "seeded" });
      return;
    }
    await this.database.scheduleBootstrap.put({ id: "initial-snapshot", version: 1, state: "legacy-existing" });
  }); }

  async getSnapshot(): Promise<ScheduleSnapshot> { return this.operation("getSnapshot", async () => {
    const index = await this.validatedIndex();
    const [academicYears, locations, institutions, subjects, groups, timeSlots, baseClasses, weeklyChanges] = await Promise.all([
      this.decryptIndex(index, RECORD_TYPES.academicYear, { to: toAcademicYearRecord, from: fromAcademicYearRecord }), this.decryptIndex(index, RECORD_TYPES.location, { to: toLocationRecord, from: fromLocationRecord }), this.decryptIndex(index, RECORD_TYPES.institution, { to: toInstitutionRecord, from: fromInstitutionRecord }), this.decryptIndex(index, RECORD_TYPES.subject, { to: toSubjectRecord, from: fromSubjectRecord }), this.decryptIndex(index, RECORD_TYPES.group, { to: toStudentGroupRecord, from: fromStudentGroupRecord }), this.decryptIndex(index, RECORD_TYPES.timeSlot, { to: toTimeSlotRecord, from: fromTimeSlotRecord }), this.decryptIndex(index, RECORD_TYPES.baseClass, { to: toBaseClassRecord, from: fromBaseClassRecord }), this.decryptIndex(index, RECORD_TYPES.weeklyChange, { to: toWeeklyChangeRecord, from: fromWeeklyChangeRecord }),
    ]);
    return { academicYears: academicYears.sort((a,b)=>b.year-a.year||compareText(a.name,b.name)||compareText(a.id,b.id)), locations: byName(locations), institutions: byName(institutions), subjects: byName(subjects), groups: byName(groups), timeSlots: timeSlots.sort((a,b)=>a.order-b.order||compareText(a.id,b.id)), baseClasses: baseClasses.sort((a,b)=>compareText(a.dayOfWeek,b.dayOfWeek)||compareText(a.timeSlotId,b.timeSlotId)||compareText(a.id,b.id)), weeklyChanges: weeklyChanges.sort((a,b)=>compareText(a.weekStart,b.weekStart)||compareText(a.createdAt,b.createdAt)||compareText(a.id,b.id)) };
  }); }
  async reset(snapshot: ScheduleSnapshot): Promise<void> { return this.operation("reset", async () => {
    const values = await this.snapshotEnvelopes(snapshot);
    await this.database.transaction("rw", this.database.encryptedScheduleRecords, async () => {
      const current = await this.database.encryptedScheduleRecords.toArray();
      await this.database.encryptedScheduleRecords.bulkDelete(current.filter((value) => value.recordType !== RECORD_TYPES.settings).map((value) => value.storageKey));
      await this.database.encryptedScheduleRecords.bulkPut(values);
    });
  }); }

  async getCatalogs(): Promise<CatalogSnapshot> { return this.operation("getCatalogs", () => this.getCatalogsUnsafe()); }
  private async getCatalogsUnsafe(): Promise<CatalogSnapshot> { return { academicYears: await this.listAcademicYearsUnsafe(), locations: await this.listLocationsUnsafe(), institutions: await this.listInstitutionsUnsafe(), subjects: await this.listSubjectsUnsafe(), groups: await this.listGroupsUnsafe(), timeSlots: await this.listTimeSlotsUnsafe() }; }

  async listAcademicYears(): Promise<AcademicYear[]> { return this.operation("listAcademicYears", () => this.listAcademicYearsUnsafe()); }
  private async listAcademicYearsUnsafe() { return (await this.readAll(RECORD_TYPES.academicYear, { to: toAcademicYearRecord, from: fromAcademicYearRecord })).sort((a, b) => b.year - a.year || compareText(a.name, b.name) || compareText(a.id, b.id)); }
  async findAcademicYear(id: AcademicYearId) { return this.operation("findAcademicYear", () => this.read(RECORD_TYPES.academicYear, id, { to: toAcademicYearRecord, from: fromAcademicYearRecord })); }
  async saveAcademicYear(value: AcademicYear) { return this.save("saveAcademicYear", RECORD_TYPES.academicYear, value, { to: toAcademicYearRecord, from: fromAcademicYearRecord }); }
  async deleteAcademicYear(id: AcademicYearId) { return this.remove("deleteAcademicYear", RECORD_TYPES.academicYear, id); }

  async listLocations(): Promise<Location[]> { return this.operation("listLocations", () => this.listLocationsUnsafe()); }
  private async listLocationsUnsafe() { return byName(await this.readAll(RECORD_TYPES.location, { to: toLocationRecord, from: fromLocationRecord })); }
  async findLocation(id: LocationId) { return this.operation("findLocation", () => this.read(RECORD_TYPES.location, id, { to: toLocationRecord, from: fromLocationRecord })); }
  async saveLocation(value: Location) { return this.save("saveLocation", RECORD_TYPES.location, value, { to: toLocationRecord, from: fromLocationRecord }); }
  async deleteLocation(id: LocationId) { return this.remove("deleteLocation", RECORD_TYPES.location, id); }

  async listInstitutions(): Promise<Institution[]> { return this.operation("listInstitutions", () => this.listInstitutionsUnsafe()); }
  private async listInstitutionsUnsafe() { return byName(await this.readAll(RECORD_TYPES.institution, { to: toInstitutionRecord, from: fromInstitutionRecord })); }
  async findInstitution(id: InstitutionId) { return this.operation("findInstitution", () => this.read(RECORD_TYPES.institution, id, { to: toInstitutionRecord, from: fromInstitutionRecord })); }
  async saveInstitution(value: Institution) { return this.save("saveInstitution", RECORD_TYPES.institution, value, { to: toInstitutionRecord, from: fromInstitutionRecord }); }
  async deleteInstitution(id: InstitutionId) { return this.remove("deleteInstitution", RECORD_TYPES.institution, id); }

  async listSubjects(): Promise<Subject[]> { return this.operation("listSubjects", () => this.listSubjectsUnsafe()); }
  private async listSubjectsUnsafe() { return byName(await this.readAll(RECORD_TYPES.subject, { to: toSubjectRecord, from: fromSubjectRecord })); }
  async findSubject(id: SubjectId) { return this.operation("findSubject", () => this.read(RECORD_TYPES.subject, id, { to: toSubjectRecord, from: fromSubjectRecord })); }
  async saveSubject(value: Subject) { return this.save("saveSubject", RECORD_TYPES.subject, value, { to: toSubjectRecord, from: fromSubjectRecord }); }
  async deleteSubject(id: SubjectId) { return this.remove("deleteSubject", RECORD_TYPES.subject, id); }

  async listGroups(): Promise<StudentGroup[]> { return this.operation("listGroups", () => this.listGroupsUnsafe()); }
  private async listGroupsUnsafe() { return byName(await this.readAll(RECORD_TYPES.group, { to: toStudentGroupRecord, from: fromStudentGroupRecord })); }
  async findGroup(id: GroupId) { return this.operation("findGroup", () => this.read(RECORD_TYPES.group, id, { to: toStudentGroupRecord, from: fromStudentGroupRecord })); }
  async saveGroup(value: StudentGroup) { return this.save("saveGroup", RECORD_TYPES.group, value, { to: toStudentGroupRecord, from: fromStudentGroupRecord }); }
  async deleteGroup(id: GroupId) { return this.remove("deleteGroup", RECORD_TYPES.group, id); }

  async listTimeSlots(): Promise<TimeSlot[]> { return this.operation("listTimeSlots", () => this.listTimeSlotsUnsafe()); }
  private async listTimeSlotsUnsafe() { return (await this.readAll(RECORD_TYPES.timeSlot, { to: toTimeSlotRecord, from: fromTimeSlotRecord })).sort((a, b) => a.order - b.order || compareText(a.id, b.id)); }
  async findTimeSlot(id: TimeSlotId) { return this.operation("findTimeSlot", () => this.read(RECORD_TYPES.timeSlot, id, { to: toTimeSlotRecord, from: fromTimeSlotRecord })); }
  async saveTimeSlot(value: TimeSlot) { return this.save("saveTimeSlot", RECORD_TYPES.timeSlot, value, { to: toTimeSlotRecord, from: fromTimeSlotRecord }); }
  async deleteTimeSlot(id: TimeSlotId) { return this.remove("deleteTimeSlot", RECORD_TYPES.timeSlot, id); }
  async replaceTimeSlots(values: TimeSlot[]): Promise<void> { return this.operation("replaceTimeSlots", async () => {
    await this.key();
    const encrypted = await Promise.all(values.map((value) => this.encrypt(RECORD_TYPES.timeSlot, value, { to: toTimeSlotRecord, from: fromTimeSlotRecord })));
    await this.database.transaction("rw", this.database.encryptedScheduleRecords, async () => {
      const old = (await this.database.encryptedScheduleRecords.toArray()).filter((item) => item.recordType === RECORD_TYPES.timeSlot).map((item) => item.storageKey);
      await this.database.encryptedScheduleRecords.bulkDelete(old); await this.database.encryptedScheduleRecords.bulkPut(encrypted);
    });
  }); }

  async listBaseClasses(academicYearId?: AcademicYearId): Promise<BaseClass[]> { return this.operation("listBaseClasses", () => this.listBaseClassesUnsafe(academicYearId)); }
  private async listBaseClassesUnsafe(academicYearId?: AcademicYearId) { return (await this.readAll(RECORD_TYPES.baseClass, { to: toBaseClassRecord, from: fromBaseClassRecord })).filter((value) => !academicYearId || value.academicYearId === academicYearId).sort((a, b) => compareText(a.dayOfWeek, b.dayOfWeek) || compareText(a.timeSlotId, b.timeSlotId) || compareText(a.id, b.id)); }
  async findBaseClass(id: BaseClassId) { return this.operation("findBaseClass", () => this.read(RECORD_TYPES.baseClass, id, { to: toBaseClassRecord, from: fromBaseClassRecord })); }
  async saveBaseClass(value: BaseClass) { return this.save("saveBaseClass", RECORD_TYPES.baseClass, value, { to: toBaseClassRecord, from: fromBaseClassRecord }); }
  async deleteBaseClass(id: BaseClassId) { return this.remove("deleteBaseClass", RECORD_TYPES.baseClass, id); }

  async listWeeklyChanges(weekStart?: WeekStart): Promise<WeeklyChange[]> { return this.operation("listWeeklyChanges", () => this.listWeeklyChangesUnsafe(weekStart)); }
  private async listWeeklyChangesUnsafe(weekStart?: WeekStart) { return (await this.readAll(RECORD_TYPES.weeklyChange, { to: toWeeklyChangeRecord, from: fromWeeklyChangeRecord })).filter((value) => !weekStart || value.weekStart === weekStart).sort((a, b) => compareText(a.weekStart, b.weekStart) || compareText(a.createdAt, b.createdAt) || compareText(a.id, b.id)); }
  async findWeeklyChange(id: WeeklyChangeId) { return this.operation("findWeeklyChange", () => this.read(RECORD_TYPES.weeklyChange, id, { to: toWeeklyChangeRecord, from: fromWeeklyChangeRecord })); }
  async saveWeeklyChange(value: WeeklyChange) { return this.operation("saveWeeklyChange", async () => {
    const encrypted = await this.encrypt(RECORD_TYPES.weeklyChange, value, { to: toWeeklyChangeRecord, from: fromWeeklyChangeRecord });
    const related = value.type === "extra" ? [] : (await this.listWeeklyChangesUnsafe(value.weekStart)).filter((item) => item.type !== "extra" && item.baseClassId === value.baseClassId && item.id !== value.id);
    await this.database.transaction("rw", this.database.encryptedScheduleRecords, async () => {
      await this.database.encryptedScheduleRecords.bulkDelete(related.map((item) => keyFor(RECORD_TYPES.weeklyChange, item.id)));
      await this.database.encryptedScheduleRecords.put(encrypted);
    });
  }); }
  async deleteWeeklyChange(id: WeeklyChangeId) { return this.remove("deleteWeeklyChange", RECORD_TYPES.weeklyChange, id); }
  async deleteWeekChanges(weekStart: WeekStart) { return this.operation("deleteWeekChanges", async () => { await this.key(); const values = await this.listWeeklyChangesUnsafe(weekStart); await this.database.transaction("rw", this.database.encryptedScheduleRecords, () => this.database.encryptedScheduleRecords.bulkDelete(values.map((value) => keyFor(RECORD_TYPES.weeklyChange, value.id)))); }); }

  private async snapshotEnvelopes(snapshot: ScheduleSnapshot): Promise<EncryptedScheduleRecord[]> {
    return (await Promise.all([
      ...snapshot.academicYears.map((value) => this.encrypt(RECORD_TYPES.academicYear, value, { to: toAcademicYearRecord, from: fromAcademicYearRecord })),
      ...snapshot.locations.map((value) => this.encrypt(RECORD_TYPES.location, value, { to: toLocationRecord, from: fromLocationRecord })),
      ...snapshot.institutions.map((value) => this.encrypt(RECORD_TYPES.institution, value, { to: toInstitutionRecord, from: fromInstitutionRecord })),
      ...snapshot.subjects.map((value) => this.encrypt(RECORD_TYPES.subject, value, { to: toSubjectRecord, from: fromSubjectRecord })),
      ...snapshot.groups.map((value) => this.encrypt(RECORD_TYPES.group, value, { to: toStudentGroupRecord, from: fromStudentGroupRecord })),
      ...snapshot.timeSlots.map((value) => this.encrypt(RECORD_TYPES.timeSlot, value, { to: toTimeSlotRecord, from: fromTimeSlotRecord })),
      ...snapshot.baseClasses.map((value) => this.encrypt(RECORD_TYPES.baseClass, value, { to: toBaseClassRecord, from: fromBaseClassRecord })),
      ...snapshot.weeklyChanges.map((value) => this.encrypt(RECORD_TYPES.weeklyChange, value, { to: toWeeklyChangeRecord, from: fromWeeklyChangeRecord })),
    ]));
  }
}

export { RECORD_TYPES as ENCRYPTED_SCHEDULE_RECORD_TYPES, keyFor as encryptedScheduleStorageKey };
