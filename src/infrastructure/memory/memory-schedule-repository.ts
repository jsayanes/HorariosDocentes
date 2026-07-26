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
  ScheduleSnapshot,
  ScheduleGridSettings,
  StudentGroup,
  Subject,
  SubjectId,
  TimeSlot,
  TimeSlotId,
  WeeklyChange,
  WeeklyChangeId,
} from "@/domain/schedule/types";
import type { WeekStart } from "@/domain/schedule/value-objects/week-start";

export type MemoryRepositoryOperation =
  | "read"
  | "save"
  | "delete"
  | "restore"
  | "reset";

function clone<T>(value: T): T {
  return structuredClone(value);
}

function upsert<T extends { id: string }>(values: T[], value: T): T[] {
  return values.some((item) => item.id === value.id)
    ? values.map((item) => (item.id === value.id ? clone(value) : item))
    : [...values, clone(value)];
}

export class MemoryScheduleRepository implements ScheduleRepository {
  private state: ScheduleSnapshot;
  private gridSettings: ScheduleGridSettings = { activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"] };
  private readonly pendingFailures = new Set<MemoryRepositoryOperation>();

  constructor(initialState: ScheduleSnapshot) {
    this.state = clone(initialState);
  }

  failNext(operation: MemoryRepositoryOperation): void {
    this.pendingFailures.add(operation);
  }

  simulateNextRestoreFailure(): void {
    this.failNext("restore");
  }

  private assertOperation(operation: MemoryRepositoryOperation): void {
    if (this.pendingFailures.delete(operation)) {
      throw new RepositoryError(operation, new Error("Fallo simulado"));
    }
  }

  async reset(snapshot: ScheduleSnapshot): Promise<void> {
    this.assertOperation("reset");
    this.state = clone(snapshot);
  }

  async getScheduleGridSettings(): Promise<ScheduleGridSettings> { this.assertOperation("read"); return clone(this.gridSettings); }
  async saveScheduleGridSettings(value: ScheduleGridSettings): Promise<void> { this.assertOperation("save"); this.gridSettings = clone(value); }

  async getSnapshot(): Promise<ScheduleSnapshot> {
    this.assertOperation("read");
    return clone(this.state);
  }

  async getCatalogs(): Promise<CatalogSnapshot> {
    this.assertOperation("read");
    return clone({
      academicYears: this.state.academicYears,
      locations: this.state.locations,
      institutions: this.state.institutions,
      subjects: this.state.subjects,
      groups: this.state.groups,
      timeSlots: this.state.timeSlots,
    });
  }

  async listAcademicYears() { this.assertOperation("read"); return clone(this.state.academicYears); }
  async findAcademicYear(id: AcademicYearId) { this.assertOperation("read"); return clone(this.state.academicYears.find((item) => item.id === id) ?? null); }
  async saveAcademicYear(value: AcademicYear) { this.assertOperation("save"); this.state.academicYears = upsert(this.state.academicYears, value); }
  async deleteAcademicYear(id: AcademicYearId) { this.assertOperation("delete"); this.state.academicYears = this.state.academicYears.filter((item) => item.id !== id); }

  async listLocations() { this.assertOperation("read"); return clone(this.state.locations); }
  async findLocation(id: LocationId) { this.assertOperation("read"); return clone(this.state.locations.find((item) => item.id === id) ?? null); }
  async saveLocation(value: Location) { this.assertOperation("save"); this.state.locations = upsert(this.state.locations, value); }
  async deleteLocation(id: LocationId) { this.assertOperation("delete"); this.state.locations = this.state.locations.filter((item) => item.id !== id); }

  async listInstitutions() { this.assertOperation("read"); return clone(this.state.institutions); }
  async findInstitution(id: InstitutionId) { this.assertOperation("read"); return clone(this.state.institutions.find((item) => item.id === id) ?? null); }
  async saveInstitution(value: Institution) { this.assertOperation("save"); this.state.institutions = upsert(this.state.institutions, value); }
  async deleteInstitution(id: InstitutionId) { this.assertOperation("delete"); this.state.institutions = this.state.institutions.filter((item) => item.id !== id); }

  async listSubjects() { this.assertOperation("read"); return clone(this.state.subjects); }
  async findSubject(id: SubjectId) { this.assertOperation("read"); return clone(this.state.subjects.find((item) => item.id === id) ?? null); }
  async saveSubject(value: Subject) { this.assertOperation("save"); this.state.subjects = upsert(this.state.subjects, value); }
  async deleteSubject(id: SubjectId) { this.assertOperation("delete"); this.state.subjects = this.state.subjects.filter((item) => item.id !== id); }

  async listGroups() { this.assertOperation("read"); return clone(this.state.groups); }
  async findGroup(id: GroupId) { this.assertOperation("read"); return clone(this.state.groups.find((item) => item.id === id) ?? null); }
  async saveGroup(value: StudentGroup) { this.assertOperation("save"); this.state.groups = upsert(this.state.groups, value); }
  async deleteGroup(id: GroupId) { this.assertOperation("delete"); this.state.groups = this.state.groups.filter((item) => item.id !== id); }

  async listTimeSlots() { this.assertOperation("read"); return clone(this.state.timeSlots); }
  async findTimeSlot(id: TimeSlotId) { this.assertOperation("read"); return clone(this.state.timeSlots.find((item) => item.id === id) ?? null); }
  async saveTimeSlot(value: TimeSlot) { this.assertOperation("save"); this.state.timeSlots = upsert(this.state.timeSlots, value); }
  async deleteTimeSlot(id: TimeSlotId) { this.assertOperation("delete"); this.state.timeSlots = this.state.timeSlots.filter((item) => item.id !== id); }

  async listBaseClasses(academicYearId?: AcademicYearId): Promise<BaseClass[]> {
    this.assertOperation("read");
    return clone(
      academicYearId
        ? this.state.baseClasses.filter((item) => item.academicYearId === academicYearId)
        : this.state.baseClasses,
    );
  }
  async findBaseClass(id: BaseClassId) { this.assertOperation("read"); return clone(this.state.baseClasses.find((item) => item.id === id) ?? null); }
  async saveBaseClass(value: BaseClass) { this.assertOperation("save"); this.state.baseClasses = upsert(this.state.baseClasses, value); }
  async deleteBaseClass(id: BaseClassId) { this.assertOperation("delete"); this.state.baseClasses = this.state.baseClasses.filter((item) => item.id !== id); }

  async listWeeklyChanges(weekStart?: WeekStart): Promise<WeeklyChange[]> {
    this.assertOperation("read");
    return clone(
      weekStart
        ? this.state.weeklyChanges.filter((item) => item.weekStart === weekStart)
        : this.state.weeklyChanges,
    );
  }
  async findWeeklyChange(id: WeeklyChangeId) { this.assertOperation("read"); return clone(this.state.weeklyChanges.find((item) => item.id === id) ?? null); }

  async saveWeeklyChange(value: WeeklyChange): Promise<void> {
    this.assertOperation("save");
    let next = this.state.weeklyChanges;
    if (value.type !== "extra") {
      next = next.filter(
        (item) =>
          item.id === value.id ||
          item.type === "extra" ||
          item.weekStart !== value.weekStart ||
          item.baseClassId !== value.baseClassId,
      );
    }
    this.state.weeklyChanges = upsert(next, value);
  }

  async deleteWeeklyChange(id: WeeklyChangeId): Promise<void> {
    this.assertOperation("delete");
    this.state.weeklyChanges = this.state.weeklyChanges.filter((item) => item.id !== id);
  }

  async deleteWeekChanges(weekStart: WeekStart): Promise<void> {
    this.assertOperation("restore");
    const next = this.state.weeklyChanges.filter(
      (item) => item.weekStart !== weekStart,
    );
    this.state.weeklyChanges = next;
  }
}
