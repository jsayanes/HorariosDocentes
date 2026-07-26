import { RepositoryError } from "@/domain/shared/errors";
import type { ScheduleRepository } from "@/domain/schedule/repository";
import type {
  AcademicYear,
  AcademicYearId,
  BaseClass,
  BaseClassId,
  CatalogSnapshot,
  GroupId,
  Institution,
  InstitutionId,
  Location,
  LocationId,
  ScheduleGridSettings,
  ScheduleSnapshot,
  StudentGroup,
  Subject,
  SubjectId,
  TimeSlot,
  TimeSlotId,
  WeeklyChange,
  WeeklyChangeId,
} from "@/domain/schedule/types";
import type { WeekStart } from "@/domain/schedule/value-objects/week-start";

import { ScheduleDatabase } from "./schedule-database";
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
} from "./schedule-storage-mappers";

const DEFAULT_GRID_SETTINGS: ScheduleGridSettings = {
  activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
};

function compareText(left: string, right: string): number {
  return left.localeCompare(right, "es", { sensitivity: "base" });
}

function sortByName<T extends { id: string; name: string }>(values: T[]): T[] {
  return values.sort((left, right) => compareText(left.name, right.name) || compareText(left.id, right.id));
}

/** Adaptador local: todos los registros cruzan el límite mediante DTOs y mapeadores. */
export class DexieScheduleRepository implements ScheduleRepository {
  constructor(private readonly database: ScheduleDatabase) {}

  private async operation<T>(name: string, action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      if (error instanceof RepositoryError) throw error;
      throw new RepositoryError(name, error);
    }
  }

  async getScheduleGridSettings(): Promise<ScheduleGridSettings> {
    return this.operation("getScheduleGridSettings", () => this.getScheduleGridSettingsUnsafe());
  }

  private async getScheduleGridSettingsUnsafe(): Promise<ScheduleGridSettings> {
    const record = await this.database.scheduleGridSettings.get("schedule-grid");
    return record ? fromScheduleGridSettingsRecord(record) : structuredClone(DEFAULT_GRID_SETTINGS);
  }

  async saveScheduleGridSettings(value: ScheduleGridSettings): Promise<void> {
    return this.operation("saveScheduleGridSettings", async () => {
      await this.database.scheduleGridSettings.put(toScheduleGridSettingsRecord(value));
    });
  }

  /**
   * Inicializa una instalación únicamente una vez. La marca evita resembrar
   * incluso si la persona docente luego elimina todos sus registros.
   */
  async bootstrap(snapshot: ScheduleSnapshot): Promise<void> {
    return this.operation("bootstrap", async () => {
      await this.database.transaction(
        "rw",
        [
          this.database.academicYears,
          this.database.locations,
          this.database.institutions,
          this.database.subjects,
          this.database.studentGroups,
          this.database.timeSlots,
          this.database.baseClasses,
          this.database.weeklyChanges,
          this.database.scheduleGridSettings,
          this.database.scheduleBootstrap,
        ],
        async () => {
          if (await this.database.scheduleBootstrap.get("initial-snapshot")) return;

          const records = await Promise.all([
            this.database.academicYears.count(),
            this.database.locations.count(),
            this.database.institutions.count(),
            this.database.subjects.count(),
            this.database.studentGroups.count(),
            this.database.timeSlots.count(),
            this.database.baseClasses.count(),
            this.database.weeklyChanges.count(),
            this.database.scheduleGridSettings.count(),
          ]);
          if (records.every((count) => count === 0)) {
            await Promise.all([
              this.database.academicYears.bulkPut(snapshot.academicYears.map(toAcademicYearRecord)),
              this.database.locations.bulkPut(snapshot.locations.map(toLocationRecord)),
              this.database.institutions.bulkPut(snapshot.institutions.map(toInstitutionRecord)),
              this.database.subjects.bulkPut(snapshot.subjects.map(toSubjectRecord)),
              this.database.studentGroups.bulkPut(snapshot.groups.map(toStudentGroupRecord)),
              this.database.timeSlots.bulkPut(snapshot.timeSlots.map(toTimeSlotRecord)),
              this.database.baseClasses.bulkPut(snapshot.baseClasses.map(toBaseClassRecord)),
              this.database.weeklyChanges.bulkPut(snapshot.weeklyChanges.map(toWeeklyChangeRecord)),
              this.database.scheduleGridSettings.put(toScheduleGridSettingsRecord(DEFAULT_GRID_SETTINGS)),
            ]);
            await this.database.scheduleBootstrap.put({ id: "initial-snapshot", version: 1, state: "seeded" });
            return;
          }
          // Una base anterior con registros no permite inferir que esté completa.
          // Se conserva intacta y se distingue explícitamente de una semilla nueva.
          await this.database.scheduleBootstrap.put({ id: "initial-snapshot", version: 1, state: "legacy-existing" });
        },
      );
    });
  }

  async getSnapshot(): Promise<ScheduleSnapshot> {
    return this.operation("getSnapshot", async () => {
      const [catalogs, baseClasses, weeklyChanges] = await Promise.all([
        this.getCatalogsUnsafe(),
        this.listBaseClassesUnsafe(),
        this.listWeeklyChangesUnsafe(),
        this.getScheduleGridSettingsUnsafe(),
      ]);
      return { ...catalogs, baseClasses, weeklyChanges };
    });
  }

  async reset(snapshot: ScheduleSnapshot): Promise<void> {
    return this.operation("reset", async () => {
      await this.database.transaction(
        "rw",
        [
          this.database.academicYears,
          this.database.locations,
          this.database.institutions,
          this.database.subjects,
          this.database.studentGroups,
          this.database.timeSlots,
          this.database.baseClasses,
          this.database.weeklyChanges,
        ],
        async () => {
          await Promise.all([
            this.database.academicYears.clear(),
            this.database.locations.clear(),
            this.database.institutions.clear(),
            this.database.subjects.clear(),
            this.database.studentGroups.clear(),
            this.database.timeSlots.clear(),
            this.database.baseClasses.clear(),
            this.database.weeklyChanges.clear(),
          ]);
          await Promise.all([
            this.database.academicYears.bulkPut(snapshot.academicYears.map(toAcademicYearRecord)),
            this.database.locations.bulkPut(snapshot.locations.map(toLocationRecord)),
            this.database.institutions.bulkPut(snapshot.institutions.map(toInstitutionRecord)),
            this.database.subjects.bulkPut(snapshot.subjects.map(toSubjectRecord)),
            this.database.studentGroups.bulkPut(snapshot.groups.map(toStudentGroupRecord)),
            this.database.timeSlots.bulkPut(snapshot.timeSlots.map(toTimeSlotRecord)),
            this.database.baseClasses.bulkPut(snapshot.baseClasses.map(toBaseClassRecord)),
            this.database.weeklyChanges.bulkPut(snapshot.weeklyChanges.map(toWeeklyChangeRecord)),
          ]);
        },
      );
    });
  }

  async getCatalogs(): Promise<CatalogSnapshot> {
    return this.operation("getCatalogs", () => this.getCatalogsUnsafe());
  }

  private async getCatalogsUnsafe(): Promise<CatalogSnapshot> {
    const [academicYears, locations, institutions, subjects, groups, timeSlots] = await Promise.all([
      this.listAcademicYearsUnsafe(), this.listLocationsUnsafe(), this.listInstitutionsUnsafe(),
      this.listSubjectsUnsafe(), this.listGroupsUnsafe(), this.listTimeSlotsUnsafe(),
    ]);
    return { academicYears, locations, institutions, subjects, groups, timeSlots };
  }

  async listAcademicYears(): Promise<AcademicYear[]> { return this.operation("listAcademicYears", () => this.listAcademicYearsUnsafe()); }
  private async listAcademicYearsUnsafe(): Promise<AcademicYear[]> {
    return (await this.database.academicYears.toArray()).map(fromAcademicYearRecord)
      .sort((left, right) => right.year - left.year || compareText(left.name, right.name) || compareText(left.id, right.id));
  }
  async findAcademicYear(id: AcademicYearId): Promise<AcademicYear | null> { return this.operation("findAcademicYear", async () => this.mapOrNull(await this.database.academicYears.get(id), fromAcademicYearRecord)); }
  async saveAcademicYear(value: AcademicYear): Promise<void> { return this.save("saveAcademicYear", () => this.database.academicYears.put(toAcademicYearRecord(value))); }
  async deleteAcademicYear(id: AcademicYearId): Promise<void> { return this.delete("deleteAcademicYear", () => this.database.academicYears.delete(id)); }

  async listLocations(): Promise<Location[]> { return this.operation("listLocations", () => this.listLocationsUnsafe()); }
  private async listLocationsUnsafe(): Promise<Location[]> { return sortByName((await this.database.locations.toArray()).map(fromLocationRecord)); }
  async findLocation(id: LocationId): Promise<Location | null> { return this.operation("findLocation", async () => this.mapOrNull(await this.database.locations.get(id), fromLocationRecord)); }
  async saveLocation(value: Location): Promise<void> { return this.save("saveLocation", () => this.database.locations.put(toLocationRecord(value))); }
  async deleteLocation(id: LocationId): Promise<void> { return this.delete("deleteLocation", () => this.database.locations.delete(id)); }

  async listInstitutions(): Promise<Institution[]> { return this.operation("listInstitutions", () => this.listInstitutionsUnsafe()); }
  private async listInstitutionsUnsafe(): Promise<Institution[]> { return sortByName((await this.database.institutions.toArray()).map(fromInstitutionRecord)); }
  async findInstitution(id: InstitutionId): Promise<Institution | null> { return this.operation("findInstitution", async () => this.mapOrNull(await this.database.institutions.get(id), fromInstitutionRecord)); }
  async saveInstitution(value: Institution): Promise<void> { return this.save("saveInstitution", () => this.database.institutions.put(toInstitutionRecord(value))); }
  async deleteInstitution(id: InstitutionId): Promise<void> { return this.delete("deleteInstitution", () => this.database.institutions.delete(id)); }

  async listSubjects(): Promise<Subject[]> { return this.operation("listSubjects", () => this.listSubjectsUnsafe()); }
  private async listSubjectsUnsafe(): Promise<Subject[]> { return sortByName((await this.database.subjects.toArray()).map(fromSubjectRecord)); }
  async findSubject(id: SubjectId): Promise<Subject | null> { return this.operation("findSubject", async () => this.mapOrNull(await this.database.subjects.get(id), fromSubjectRecord)); }
  async saveSubject(value: Subject): Promise<void> { return this.save("saveSubject", () => this.database.subjects.put(toSubjectRecord(value))); }
  async deleteSubject(id: SubjectId): Promise<void> { return this.delete("deleteSubject", () => this.database.subjects.delete(id)); }

  async listGroups(): Promise<StudentGroup[]> { return this.operation("listGroups", () => this.listGroupsUnsafe()); }
  private async listGroupsUnsafe(): Promise<StudentGroup[]> {
    return sortByName((await this.database.studentGroups.toArray()).map(fromStudentGroupRecord));
  }
  async findGroup(id: GroupId): Promise<StudentGroup | null> { return this.operation("findGroup", async () => this.mapOrNull(await this.database.studentGroups.get(id), fromStudentGroupRecord)); }
  async saveGroup(value: StudentGroup): Promise<void> { return this.save("saveGroup", () => this.database.studentGroups.put(toStudentGroupRecord(value))); }
  async deleteGroup(id: GroupId): Promise<void> { return this.delete("deleteGroup", () => this.database.studentGroups.delete(id)); }

  async listTimeSlots(): Promise<TimeSlot[]> { return this.operation("listTimeSlots", () => this.listTimeSlotsUnsafe()); }
  private async listTimeSlotsUnsafe(): Promise<TimeSlot[]> {
    return (await this.database.timeSlots.toArray()).map(fromTimeSlotRecord)
      .sort((left, right) => left.order - right.order || compareText(left.id, right.id));
  }
  async findTimeSlot(id: TimeSlotId): Promise<TimeSlot | null> { return this.operation("findTimeSlot", async () => this.mapOrNull(await this.database.timeSlots.get(id), fromTimeSlotRecord)); }
  async saveTimeSlot(value: TimeSlot): Promise<void> { return this.save("saveTimeSlot", () => this.database.timeSlots.put(toTimeSlotRecord(value))); }
  async deleteTimeSlot(id: TimeSlotId): Promise<void> { return this.delete("deleteTimeSlot", () => this.database.timeSlots.delete(id)); }

  /** Operación de infraestructura para sustituir el catálogo completo sin estados intermedios. */
  async replaceTimeSlots(values: TimeSlot[]): Promise<void> {
    return this.operation("replaceTimeSlots", async () => {
      await this.database.transaction("rw", this.database.timeSlots, async () => {
        await this.database.timeSlots.clear();
        await this.database.timeSlots.bulkPut(values.map(toTimeSlotRecord));
      });
    });
  }

  async listBaseClasses(academicYearId?: AcademicYearId): Promise<BaseClass[]> {
    return this.operation("listBaseClasses", () => this.listBaseClassesUnsafe(academicYearId));
  }
  private async listBaseClassesUnsafe(academicYearId?: AcademicYearId): Promise<BaseClass[]> {
    const records = academicYearId
      ? await this.database.baseClasses.where("academicYearId").equals(academicYearId).toArray()
      : await this.database.baseClasses.toArray();
    return records.map(fromBaseClassRecord).sort((left, right) => compareText(left.dayOfWeek, right.dayOfWeek) || compareText(left.timeSlotId, right.timeSlotId) || compareText(left.id, right.id));
  }
  async findBaseClass(id: BaseClassId): Promise<BaseClass | null> { return this.operation("findBaseClass", async () => this.mapOrNull(await this.database.baseClasses.get(id), fromBaseClassRecord)); }
  async saveBaseClass(value: BaseClass): Promise<void> { return this.save("saveBaseClass", () => this.database.baseClasses.put(toBaseClassRecord(value))); }
  async deleteBaseClass(id: BaseClassId): Promise<void> { return this.delete("deleteBaseClass", () => this.database.baseClasses.delete(id)); }

  async listWeeklyChanges(weekStart?: WeekStart): Promise<WeeklyChange[]> { return this.operation("listWeeklyChanges", () => this.listWeeklyChangesUnsafe(weekStart)); }
  private async listWeeklyChangesUnsafe(weekStart?: WeekStart): Promise<WeeklyChange[]> {
    const records = weekStart
      ? await this.database.weeklyChanges.where("weekStart").equals(weekStart).toArray()
      : await this.database.weeklyChanges.toArray();
    return records.map(fromWeeklyChangeRecord).sort((left, right) => compareText(left.weekStart, right.weekStart) || compareText(left.createdAt, right.createdAt) || compareText(left.id, right.id));
  }
  async findWeeklyChange(id: WeeklyChangeId): Promise<WeeklyChange | null> { return this.operation("findWeeklyChange", async () => this.mapOrNull(await this.database.weeklyChanges.get(id), fromWeeklyChangeRecord)); }
  async saveWeeklyChange(value: WeeklyChange): Promise<void> {
    return this.operation("saveWeeklyChange", async () => {
      await this.database.transaction("rw", this.database.weeklyChanges, async () => {
        if (value.type !== "extra") {
          const related = await this.database.weeklyChanges.where("[weekStart+baseClassId]").equals([value.weekStart, value.baseClassId]).toArray();
          await this.database.weeklyChanges.bulkDelete(related.filter((item) => item.id !== value.id && item.type !== "extra").map((item) => item.id));
        }
        await this.database.weeklyChanges.put(toWeeklyChangeRecord(value));
      });
    });
  }
  async deleteWeeklyChange(id: WeeklyChangeId): Promise<void> { return this.delete("deleteWeeklyChange", () => this.database.weeklyChanges.delete(id)); }
  async deleteWeekChanges(weekStart: WeekStart): Promise<void> {
    return this.operation("deleteWeekChanges", async () => {
      await this.database.transaction("rw", this.database.weeklyChanges, async () => {
        await this.database.weeklyChanges.where("weekStart").equals(weekStart).delete();
      });
    });
  }

  private async save(name: string, action: () => Promise<unknown>): Promise<void> { await this.operation(name, action); }
  private async delete(name: string, action: () => Promise<unknown>): Promise<void> { await this.operation(name, action); }
  private mapOrNull<TRecord, T>(record: TRecord | undefined, mapper: (value: TRecord) => T): T | null { return record === undefined ? null : mapper(record); }
}
