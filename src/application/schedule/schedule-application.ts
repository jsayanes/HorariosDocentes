import type { Clock } from "@/domain/shared/clock";
import { DomainError } from "@/domain/shared/errors";
import type { IdGenerator } from "@/domain/shared/id-generator";
import { err, ok, type Result } from "@/domain/shared/result";
import type { ScheduleRepository } from "@/domain/schedule/repository";
import type {
  AcademicYear,
  BaseClass,
  BaseClassId,
  EffectiveWeek,
  GroupId,
  Institution,
  InstitutionId,
  Location,
  LocationId,
  ScheduleSnapshot,
  StudentGroup,
  Subject,
  SubjectId,
  TimeSlot,
  TimeSlotId,
  WeeklyCancellation,
  WeeklyChange,
  WeeklyChangeId,
  WeeklyExtraClass,
  WeeklyMove,
  ScheduleGridSettings,
} from "@/domain/schedule/types";
import type { WeekStart } from "@/domain/schedule/value-objects/week-start";
import { weekStartFromDate } from "@/domain/schedule/value-objects/week-start";
import { buildEffectiveWeek } from "@/domain/schedule/effective-week";
import { createDefaultTimeGrid } from "@/domain/schedule/default-time-grid";

import {
  createAcademicYear,
  createGroup,
  createInstitution,
  createLocation,
  createSubject,
  createTimeSlot,
  deleteAcademicYear,
  deleteCatalogWithReferences,
  deleteGroup,
  deleteInstitution,
  deleteLocation,
  deleteSubject,
  deleteTimeSlot,
  updateAcademicYear,
  updateGroup,
  updateInstitution,
  updateLocation,
  updateSubject,
  updateTimeSlot,
} from "./use-cases/catalogs";
import type { CatalogDeletionEntity } from "./use-cases/integrity";
import {
  createBaseClass,
  deleteBaseClass,
  updateBaseClass,
} from "./use-cases/base-classes";
import { getEffectiveWeek } from "./use-cases/get-effective-week";
import { executeRepositoryOperation } from "./use-cases/shared";
import {
  cancelClassForWeek as cancelClassForWeekUseCase,
  createExtraClassForWeek as createExtraClassForWeekUseCase,
  deleteWeeklyChange,
  moveClassForWeek as moveClassForWeekUseCase,
  restoreWeek,
  updateWeeklyChange,
} from "./use-cases/weekly-changes";

export interface FailureSimulator {
  failNextRestore(): void;
}

export type ScheduleApplicationDependencies = {
  repository: ScheduleRepository;
  clock: Clock;
  baseClassIds: IdGenerator<BaseClassId>;
  weeklyChangeIds: IdGenerator<WeeklyChangeId>;
  catalogIds: IdGenerator<string>;
  failureSimulator?: FailureSimulator;
};

export class ScheduleApplication {
  constructor(private readonly dependencies: ScheduleApplicationDependencies) {}

  getSnapshot(): Promise<Result<ScheduleSnapshot, DomainError>> {
    return executeRepositoryOperation("getSnapshot", async () =>
      ok(await this.dependencies.repository.getSnapshot()),
    );
  }

  getScheduleGridSettings(): Promise<Result<ScheduleGridSettings, DomainError>> {
    return executeRepositoryOperation("getScheduleGridSettings", async () => ok(await this.dependencies.repository.getScheduleGridSettings()));
  }

  async saveScheduleGridSettings(value: ScheduleGridSettings): Promise<Result<ScheduleGridSettings, DomainError>> {
    const canonical = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
    const activeDays = canonical.filter((day) => value.activeDays.includes(day));
    if (activeDays.length !== value.activeDays.length || activeDays.length === 0) return err(new DomainError("VALIDATION_ERROR", "Seleccioná al menos un día visible."));
    await this.dependencies.repository.saveScheduleGridSettings({ activeDays: [...activeDays] });
    return ok({ activeDays: [...activeDays] });
  }

  getEffectiveWeek(
    weekStart: WeekStart,
    academicYearId?: BaseClass["academicYearId"],
  ): Promise<Result<EffectiveWeek, DomainError>> {
    return getEffectiveWeek(
      this.dependencies.repository,
      weekStart,
      academicYearId,
    );
  }

  getBaseWeek(
    academicYearId: BaseClass["academicYearId"],
  ): Promise<Result<EffectiveWeek, DomainError>> {
    return executeRepositoryOperation("getBaseWeek", async () => {
      const snapshot = await this.dependencies.repository.getSnapshot();
      return buildEffectiveWeek(
        { ...snapshot, weeklyChanges: [] },
        weekStartFromDate(this.dependencies.clock.now()),
        academicYearId,
      );
    });
  }

  async saveAcademicYear(value: AcademicYear) {
    const exists = await this.dependencies.repository.findAcademicYear(value.id);
    return exists
      ? updateAcademicYear(this.dependencies.repository, value)
      : createAcademicYear(this.dependencies.repository, value);
  }
  deleteAcademicYear(id: AcademicYear["id"]) { return deleteAcademicYear(this.dependencies.repository, id); }

  async saveLocation(value: Location) {
    const exists = await this.dependencies.repository.findLocation(value.id);
    return exists
      ? updateLocation(this.dependencies.repository, value)
      : createLocation(this.dependencies.repository, value);
  }
  deleteLocation(id: LocationId) { return deleteLocation(this.dependencies.repository, id); }

  async saveInstitution(value: Institution) {
    const exists = await this.dependencies.repository.findInstitution(value.id);
    return exists
      ? updateInstitution(this.dependencies.repository, value)
      : createInstitution(this.dependencies.repository, value);
  }
  deleteInstitution(id: InstitutionId) { return deleteInstitution(this.dependencies.repository, id); }

  async saveSubject(value: Subject) {
    const exists = await this.dependencies.repository.findSubject(value.id);
    return exists
      ? updateSubject(this.dependencies.repository, value)
      : createSubject(this.dependencies.repository, value);
  }
  deleteSubject(id: SubjectId) { return deleteSubject(this.dependencies.repository, id); }

  async saveGroup(value: StudentGroup) {
    const exists = await this.dependencies.repository.findGroup(value.id);
    return exists
      ? updateGroup(this.dependencies.repository, value)
      : createGroup(this.dependencies.repository, value);
  }
  deleteGroup(id: GroupId) { return deleteGroup(this.dependencies.repository, id); }
  deleteCatalogWithReferences(entity: CatalogDeletionEntity, id: string) {
    return deleteCatalogWithReferences(this.dependencies.repository, entity, id);
  }

  async saveTimeSlot(value: TimeSlot) {
    const input = {
      ...value,
      startTime: String(value.startTime),
      endTime: String(value.endTime),
    };
    const exists = await this.dependencies.repository.findTimeSlot(value.id);
    return exists
      ? updateTimeSlot(this.dependencies.repository, input)
      : createTimeSlot(this.dependencies.repository, input);
  }

  ensureDefaultTimeGrid(): Promise<Result<TimeSlot[], DomainError>> {
    return executeRepositoryOperation("ensureDefaultTimeGrid", async () => {
      const snapshot = await this.dependencies.repository.getSnapshot();
      if (snapshot.timeSlots.length > 0) return ok(snapshot.timeSlots);
      const timeSlots = createDefaultTimeGrid(
        () => this.dependencies.catalogIds.generate() as TimeSlotId,
      );
      await this.dependencies.repository.reset({ ...snapshot, timeSlots });
      return ok(timeSlots);
    });
  }
  deleteTimeSlot(id: TimeSlotId) { return deleteTimeSlot(this.dependencies.repository, id); }

  async saveBaseClass(value: BaseClass) {
    const exists = await this.dependencies.repository.findBaseClass(value.id);
    if (exists) {
      return updateBaseClass(
        this.dependencies.repository,
        this.dependencies.clock,
        value,
      );
    }
    const draft = {
      academicYearId: value.academicYearId,
      groupId: value.groupId,
      subjectId: value.subjectId,
      institutionId: value.institutionId,
      dayOfWeek: value.dayOfWeek,
      timeSlotId: value.timeSlotId,
      startTime: value.startTime,
      endTime: value.endTime,
      color: value.color,
      notes: value.notes,
    };
    return createBaseClass(
      this.dependencies.repository,
      this.dependencies.clock,
      this.dependencies.baseClassIds,
      draft,
    );
  }
  deleteBaseClass(id: BaseClassId) { return deleteBaseClass(this.dependencies.repository, id); }

  async saveWeeklyChange(value: WeeklyChange) {
    const existing = await this.dependencies.repository.findWeeklyChange(value.id);
    if (existing) {
      return updateWeeklyChange(
        this.dependencies.repository,
        this.dependencies.clock,
        value,
      );
    }
    if (value.type === "move") {
      const draft = {
        type: value.type,
        weekStart: value.weekStart,
        baseClassId: value.baseClassId,
        targetDayOfWeek: value.targetDayOfWeek,
        targetTimeSlotId: value.targetTimeSlotId,
        targetStartTime: value.targetStartTime,
        targetEndTime: value.targetEndTime,
        notes: value.notes,
      } satisfies Omit<WeeklyMove, "id" | "createdAt" | "updatedAt">;
      return moveClassForWeekUseCase(
        this.dependencies.repository,
        this.dependencies.clock,
        this.dependencies.weeklyChangeIds,
        draft,
      );
    }
    if (value.type === "cancellation") {
      const draft = {
        type: value.type,
        weekStart: value.weekStart,
        baseClassId: value.baseClassId,
        notes: value.notes,
      } satisfies Omit<WeeklyCancellation, "id" | "createdAt" | "updatedAt">;
      return cancelClassForWeekUseCase(
        this.dependencies.repository,
        this.dependencies.clock,
        this.dependencies.weeklyChangeIds,
        draft,
      );
    }
    const draft = {
      type: value.type,
      weekStart: value.weekStart,
      academicYearId: value.academicYearId,
      groupId: value.groupId,
      subjectId: value.subjectId,
      institutionId: value.institutionId,
      dayOfWeek: value.dayOfWeek,
      timeSlotId: value.timeSlotId,
      startTime: value.startTime,
      endTime: value.endTime,
      color: value.color,
      notes: value.notes,
    } satisfies Omit<WeeklyExtraClass, "id" | "createdAt" | "updatedAt">;
    return createExtraClassForWeekUseCase(
      this.dependencies.repository,
      this.dependencies.clock,
      this.dependencies.weeklyChangeIds,
      draft,
    );
  }

  moveClassForWeek(
    draft: Omit<WeeklyMove, "id" | "createdAt" | "updatedAt">,
  ) {
    return moveClassForWeekUseCase(
      this.dependencies.repository,
      this.dependencies.clock,
      this.dependencies.weeklyChangeIds,
      draft,
    );
  }

  cancelClassForWeek(
    draft: Omit<WeeklyCancellation, "id" | "createdAt" | "updatedAt">,
  ) {
    return cancelClassForWeekUseCase(
      this.dependencies.repository,
      this.dependencies.clock,
      this.dependencies.weeklyChangeIds,
      draft,
    );
  }

  createExtraClassForWeek(
    draft: Omit<WeeklyExtraClass, "id" | "createdAt" | "updatedAt">,
  ) {
    return createExtraClassForWeekUseCase(
      this.dependencies.repository,
      this.dependencies.clock,
      this.dependencies.weeklyChangeIds,
      draft,
    );
  }

  updateWeeklyChange(value: WeeklyChange) {
    return updateWeeklyChange(
      this.dependencies.repository,
      this.dependencies.clock,
      value,
    );
  }

  deleteWeeklyChange(id: WeeklyChangeId) {
    return deleteWeeklyChange(this.dependencies.repository, id);
  }

  restoreWeek(weekStart: WeekStart) {
    return restoreWeek(this.dependencies.repository, weekStart);
  }

  simulateNextRestoreFailure(): Result<void, DomainError> {
    if (!this.dependencies.failureSimulator) {
      return err(new DomainError("REPOSITORY_ERROR", "No hay simulador configurado."));
    }
    this.dependencies.failureSimulator.failNextRestore();
    return ok(undefined);
  }

  generateId<TId extends string>(): TId {
    return this.dependencies.catalogIds.generate() as TId;
  }

  nowIso(): string {
    return this.dependencies.clock.now().toISOString();
  }
}
