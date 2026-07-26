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
} from "./types";
import type { WeekStart } from "./value-objects/week-start";

export interface ScheduleRepository {
  getScheduleGridSettings(): Promise<ScheduleGridSettings>;
  saveScheduleGridSettings(value: ScheduleGridSettings): Promise<void>;
  getSnapshot(): Promise<ScheduleSnapshot>;
  reset(snapshot: ScheduleSnapshot): Promise<void>;

  getCatalogs(): Promise<CatalogSnapshot>;
  listAcademicYears(): Promise<AcademicYear[]>;
  findAcademicYear(id: AcademicYearId): Promise<AcademicYear | null>;
  saveAcademicYear(value: AcademicYear): Promise<void>;
  deleteAcademicYear(id: AcademicYearId): Promise<void>;

  listLocations(): Promise<Location[]>;
  findLocation(id: LocationId): Promise<Location | null>;
  saveLocation(value: Location): Promise<void>;
  deleteLocation(id: LocationId): Promise<void>;

  listInstitutions(): Promise<Institution[]>;
  findInstitution(id: InstitutionId): Promise<Institution | null>;
  saveInstitution(value: Institution): Promise<void>;
  deleteInstitution(id: InstitutionId): Promise<void>;

  listSubjects(): Promise<Subject[]>;
  findSubject(id: SubjectId): Promise<Subject | null>;
  saveSubject(value: Subject): Promise<void>;
  deleteSubject(id: SubjectId): Promise<void>;

  listGroups(): Promise<StudentGroup[]>;
  findGroup(id: GroupId): Promise<StudentGroup | null>;
  saveGroup(value: StudentGroup): Promise<void>;
  deleteGroup(id: GroupId): Promise<void>;

  listTimeSlots(): Promise<TimeSlot[]>;
  findTimeSlot(id: TimeSlotId): Promise<TimeSlot | null>;
  saveTimeSlot(value: TimeSlot): Promise<void>;
  deleteTimeSlot(id: TimeSlotId): Promise<void>;

  listBaseClasses(academicYearId?: AcademicYearId): Promise<BaseClass[]>;
  findBaseClass(id: BaseClassId): Promise<BaseClass | null>;
  saveBaseClass(value: BaseClass): Promise<void>;
  deleteBaseClass(id: BaseClassId): Promise<void>;

  listWeeklyChanges(weekStart?: WeekStart): Promise<WeeklyChange[]>;
  findWeeklyChange(id: WeeklyChangeId): Promise<WeeklyChange | null>;
  saveWeeklyChange(value: WeeklyChange): Promise<void>;
  deleteWeeklyChange(id: WeeklyChangeId): Promise<void>;
  deleteWeekChanges(weekStart: WeekStart): Promise<void>;
}
