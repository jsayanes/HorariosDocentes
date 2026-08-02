import { LocalCryptoService } from "./local-crypto-service";
import { InvalidPasswordError, LocalCryptoError } from "./local-crypto-errors";
import type { LocalCredentialRecord } from "./local-crypto-types";
import { ScheduleDatabase } from "@/infrastructure/persistence/local/schedule-database";
import type {
  EncryptedScheduleRecord,
  LocalProtectionMetadataRecord,
  PersistedLocalCredentialRecord,
} from "@/infrastructure/persistence/local/schedule-storage-dtos";
import {
  fromAcademicYearRecord,
  fromBaseClassRecord,
  fromInstitutionRecord,
  fromLocationRecord,
  fromScheduleGridSettingsRecord,
  fromStudentGroupRecord,
  fromSubjectRecord,
  fromTimeSlotRecord,
  fromWeeklyChangeRecord,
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

const ENCRYPTED_SCHEMA_VERSION = 5;

type TransitionStep = "before-encrypt" | "before-write" | "before-clear" | "before-protect";

export class LocalProtectionStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class LocalProtectionTransitionError extends Error {
  constructor() {
    super("No fue posible activar la protección local.");
    this.name = new.target.name;
  }
}

export class InvalidLocalCredentialError extends Error {
  constructor() {
    super("La credencial local no es válida para esta transición.");
    this.name = new.target.name;
  }
}

export class ConcurrentLocalProtectionChangeError extends Error {
  constructor() {
    super("Los datos locales cambiaron durante la preparación de protección.");
    this.name = new.target.name;
  }
}

export type LocalProtectionTransitionOptions = {
  now?: () => string;
  onStep?: (step: TransitionStep) => void;
  /** Punto de inyección determinista para probar cambios externos antes del commit. */
  onBeforeCommit?: () => Promise<void>;
};

type PlainScheduleRecord = {
  recordType: string;
  recordId: string;
  value: unknown;
};

function storageKey(recordType: string, recordId: string): string {
  return `${recordType}:${recordId}`;
}

function fingerprint(records: PlainScheduleRecord[]): string {
  return JSON.stringify(records
    .map((record) => [record.recordType, record.recordId, record.value])
    .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right))));
}

function assertCredential(value: LocalCredentialRecord & { id?: string }): asserts value is PersistedLocalCredentialRecord {
  if (value.id !== "primary") throw new InvalidLocalCredentialError();
}

function assertUnprotected(metadata: LocalProtectionMetadataRecord | undefined): asserts metadata is LocalProtectionMetadataRecord {
  if (!metadata) throw new LocalProtectionStateError("No existe metadata de protección local.");
  if (metadata.state === "transitioning") throw new LocalProtectionStateError("La protección local requiere recuperación antes de continuar.");
  if (metadata.state !== "unprotected") throw new LocalProtectionStateError("La base local ya está protegida.");
}

async function readPlainScheduleRecords(database: ScheduleDatabase): Promise<PlainScheduleRecord[]> {
  const [academicYears, locations, institutions, subjects, groups, timeSlots, baseClasses, weeklyChanges, gridSettings] = await Promise.all([
    database.academicYears.toArray(),
    database.locations.toArray(),
    database.institutions.toArray(),
    database.subjects.toArray(),
    database.studentGroups.toArray(),
    database.timeSlots.toArray(),
    database.baseClasses.toArray(),
    database.weeklyChanges.toArray(),
    database.scheduleGridSettings.toArray(),
  ]);

  return [
    ...academicYears.map((record) => ({ recordType: "academic-year", recordId: record.id, value: toAcademicYearRecord(fromAcademicYearRecord(record)) })),
    ...locations.map((record) => ({ recordType: "location", recordId: record.id, value: toLocationRecord(fromLocationRecord(record)) })),
    ...institutions.map((record) => ({ recordType: "institution", recordId: record.id, value: toInstitutionRecord(fromInstitutionRecord(record)) })),
    ...subjects.map((record) => ({ recordType: "subject", recordId: record.id, value: toSubjectRecord(fromSubjectRecord(record)) })),
    ...groups.map((record) => ({ recordType: "student-group", recordId: record.id, value: toStudentGroupRecord(fromStudentGroupRecord(record)) })),
    ...timeSlots.map((record) => ({ recordType: "time-slot", recordId: record.id, value: toTimeSlotRecord(fromTimeSlotRecord(record)) })),
    ...baseClasses.map((record) => ({ recordType: "base-class", recordId: record.id, value: toBaseClassRecord(fromBaseClassRecord(record)) })),
    ...weeklyChanges.map((record) => ({ recordType: "weekly-change", recordId: record.id, value: toWeeklyChangeRecord(fromWeeklyChangeRecord(record)) })),
    ...gridSettings.map((record) => ({ recordType: "schedule-grid-settings", recordId: record.id, value: toScheduleGridSettingsRecord(fromScheduleGridSettingsRecord(record)) })),
  ];
}

export class LocalProtectionTransition {
  constructor(
    private readonly crypto: LocalCryptoService,
    private readonly options: LocalProtectionTransitionOptions = {},
  ) {}

  async protectExistingDatabase(
    database: ScheduleDatabase,
    credential: LocalCredentialRecord & { id?: string },
    key: CryptoKey,
  ): Promise<void> {
    assertCredential(credential);
    try {
      await this.crypto.verifyLocalCredentialKey(key, credential);
    } catch (error) {
      if (error instanceof InvalidPasswordError || error instanceof LocalCryptoError) {
        throw new InvalidLocalCredentialError();
      }
      throw error;
    }

    const metadata = await database.localProtectionMetadata.get("local-protection");
    assertUnprotected(metadata);
    if (await database.localCredentials.count() !== 0) throw new LocalProtectionStateError("Ya existe una credencial local.");

    let plainRecords: PlainScheduleRecord[];
    try {
      plainRecords = await readPlainScheduleRecords(database);
    } catch {
      throw new LocalProtectionTransitionError();
    }
    const expectedFingerprint = fingerprint(plainRecords);
    const encryptedRecords: EncryptedScheduleRecord[] = [];
    try {
      for (const record of plainRecords) {
        this.options.onStep?.("before-encrypt");
        encryptedRecords.push({
          storageKey: storageKey(record.recordType, record.recordId),
          recordType: record.recordType,
          recordId: record.recordId,
          payloadVersion: 1,
          encryptedPayload: await this.crypto.encryptJson(key, record.value, {
            scope: "schedule-data",
            recordType: record.recordType,
            recordId: record.recordId,
            schemaVersion: ENCRYPTED_SCHEMA_VERSION,
          }),
        });
      }
    } catch (error) {
      if (error instanceof LocalProtectionTransitionError) throw error;
      throw new LocalProtectionTransitionError();
    }

    await this.options.onBeforeCommit?.();
    const now = this.options.now?.() ?? new Date().toISOString();
    try {
      await database.transaction(
        "rw",
        [
          database.academicYears,
          database.locations,
          database.institutions,
          database.subjects,
          database.studentGroups,
          database.timeSlots,
          database.baseClasses,
          database.weeklyChanges,
          database.scheduleGridSettings,
          database.encryptedScheduleRecords,
          database.localCredentials,
          database.localProtectionMetadata,
        ],
        async () => {
          const currentMetadata = await database.localProtectionMetadata.get("local-protection");
          assertUnprotected(currentMetadata);
          if (await database.localCredentials.count() !== 0) throw new LocalProtectionStateError("Ya existe una credencial local.");
          if (fingerprint(await readPlainScheduleRecords(database)) !== expectedFingerprint) {
            throw new ConcurrentLocalProtectionChangeError();
          }

          this.options.onStep?.("before-write");
          await database.localCredentials.add(credential);
          await database.encryptedScheduleRecords.bulkAdd(encryptedRecords);
          this.options.onStep?.("before-clear");
          await Promise.all([
            database.academicYears.clear(),
            database.locations.clear(),
            database.institutions.clear(),
            database.subjects.clear(),
            database.studentGroups.clear(),
            database.timeSlots.clear(),
            database.baseClasses.clear(),
            database.weeklyChanges.clear(),
            database.scheduleGridSettings.clear(),
          ]);
          this.options.onStep?.("before-protect");
          await database.localProtectionMetadata.put({
            id: "local-protection",
            version: 1,
            state: "protected",
            encryptedSchemaVersion: ENCRYPTED_SCHEMA_VERSION,
            updatedAt: now,
          });
        },
      );
    } catch (error) {
      if (error instanceof LocalProtectionStateError
        || error instanceof ConcurrentLocalProtectionChangeError
        || error instanceof InvalidLocalCredentialError) {
        throw error;
      }
      throw new LocalProtectionTransitionError();
    }
  }
}
