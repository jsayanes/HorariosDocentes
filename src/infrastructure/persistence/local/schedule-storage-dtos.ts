/** Registros planos para IndexedDB; no son entidades de dominio. */
import type { EncryptedPayload, LocalCredentialRecord } from "@/infrastructure/local/crypto/local-crypto-types";

export type AcademicYearRecord = { id: string; name: string; year: number; active: boolean; createdAt: string; updatedAt: string };
export type LocationRecord = { id: string; name: string; createdAt: string; updatedAt: string };
export type InstitutionRecord = { id: string; name: string; locationId: string; abbreviation?: string; color?: string; createdAt: string; updatedAt: string };
export type SubjectRecord = { id: string; name: string; abbreviation?: string; color?: string; createdAt: string; updatedAt: string };
export type StudentGroupRecord = { id: string; name: string; institutionId: string; subjectId?: string; color?: string; active: boolean; createdAt: string; updatedAt: string };
export type ScheduleGridSettingsRecord = { id: "schedule-grid"; activeDays: string[] };
export type ScheduleBootstrapRecord = {
  id: "initial-snapshot";
  version: 1;
  state?: "seeded" | "legacy-existing";
};

export type LocalProtectionState = "unprotected" | "transitioning" | "protected";

export type PersistedLocalCredentialRecord = LocalCredentialRecord & {
  id: "primary";
};

export type LocalProtectionMetadataRecord = {
  id: "local-protection";
  version: 1;
  state: LocalProtectionState;
  encryptedSchemaVersion: number | null;
  updatedAt: string;
};

export type EncryptedScheduleRecord = {
  storageKey: string;
  recordType: string;
  recordId: string;
  payloadVersion: 1;
  encryptedPayload: EncryptedPayload;
};

export type BaseClassRecord = {
  id: string;
  academicYearId: string;
  groupId: string;
  subjectId: string;
  institutionId: string;
  dayOfWeek: string;
  timeSlotId: string;
  startTime?: string;
  endTime?: string;
  createdAt: string;
  updatedAt: string;
  color?: string;
  notes?: string;
};

export type TimeSlotRecord = {
  id: string;
  name: string;
  shift: string;
  periodLabel: string;
  startTime: string;
  endTime: string;
  order: number;
  active: boolean;
};

export type WeeklyMoveRecord = {
  id: string;
  type: "move";
  weekStart: string;
  baseClassId: string;
  targetDayOfWeek: string;
  targetTimeSlotId: string;
  targetStartTime?: string;
  targetEndTime?: string;
  createdAt: string;
  updatedAt: string;
  notes?: string;
};

export type WeeklyCancellationRecord = {
  id: string;
  type: "cancellation";
  weekStart: string;
  baseClassId: string;
  createdAt: string;
  updatedAt: string;
  notes?: string;
};

export type WeeklyExtraClassRecord = {
  id: string;
  type: "extra";
  weekStart: string;
  academicYearId: string;
  groupId: string;
  subjectId: string;
  institutionId: string;
  dayOfWeek: string;
  timeSlotId: string;
  startTime?: string;
  endTime?: string;
  createdAt: string;
  updatedAt: string;
  color?: string;
  notes?: string;
};

export type WeeklyChangeRecord =
  | WeeklyMoveRecord
  | WeeklyCancellationRecord
  | WeeklyExtraClassRecord;
