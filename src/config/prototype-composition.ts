import { ScheduleApplication } from "@/application/schedule";
import { SystemClock } from "@/domain/shared/clock";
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
import { CryptoIdGenerator } from "@/infrastructure/memory/crypto-id-generator";

/**
 * Mantiene estable la instancia usada por la presentación sin abrir IndexedDB
 * durante SSR. La composición cliente instala el adaptador Dexie al montarse.
 */
class ClientRepositoryGate implements ScheduleRepository {
  private target: ScheduleRepository | null = null;

  install(repository: ScheduleRepository): void {
    this.target = repository;
  }

  private repository(): ScheduleRepository {
    if (!this.target) throw new RepositoryError("bootstrap", new Error("El almacenamiento local todavía no está inicializado."));
    return this.target;
  }

  getScheduleGridSettings(): Promise<ScheduleGridSettings> { return this.repository().getScheduleGridSettings(); }
  saveScheduleGridSettings(value: ScheduleGridSettings): Promise<void> { return this.repository().saveScheduleGridSettings(value); }
  getSnapshot(): Promise<ScheduleSnapshot> { return this.repository().getSnapshot(); }
  reset(snapshot: ScheduleSnapshot): Promise<void> { return this.repository().reset(snapshot); }
  getCatalogs(): Promise<CatalogSnapshot> { return this.repository().getCatalogs(); }
  listAcademicYears(): Promise<AcademicYear[]> { return this.repository().listAcademicYears(); }
  findAcademicYear(id: AcademicYearId): Promise<AcademicYear | null> { return this.repository().findAcademicYear(id); }
  saveAcademicYear(value: AcademicYear): Promise<void> { return this.repository().saveAcademicYear(value); }
  deleteAcademicYear(id: AcademicYearId): Promise<void> { return this.repository().deleteAcademicYear(id); }
  listLocations(): Promise<Location[]> { return this.repository().listLocations(); }
  findLocation(id: LocationId): Promise<Location | null> { return this.repository().findLocation(id); }
  saveLocation(value: Location): Promise<void> { return this.repository().saveLocation(value); }
  deleteLocation(id: LocationId): Promise<void> { return this.repository().deleteLocation(id); }
  listInstitutions(): Promise<Institution[]> { return this.repository().listInstitutions(); }
  findInstitution(id: InstitutionId): Promise<Institution | null> { return this.repository().findInstitution(id); }
  saveInstitution(value: Institution): Promise<void> { return this.repository().saveInstitution(value); }
  deleteInstitution(id: InstitutionId): Promise<void> { return this.repository().deleteInstitution(id); }
  listSubjects(): Promise<Subject[]> { return this.repository().listSubjects(); }
  findSubject(id: SubjectId): Promise<Subject | null> { return this.repository().findSubject(id); }
  saveSubject(value: Subject): Promise<void> { return this.repository().saveSubject(value); }
  deleteSubject(id: SubjectId): Promise<void> { return this.repository().deleteSubject(id); }
  listGroups(): Promise<StudentGroup[]> { return this.repository().listGroups(); }
  findGroup(id: GroupId): Promise<StudentGroup | null> { return this.repository().findGroup(id); }
  saveGroup(value: StudentGroup): Promise<void> { return this.repository().saveGroup(value); }
  deleteGroup(id: GroupId): Promise<void> { return this.repository().deleteGroup(id); }
  listTimeSlots(): Promise<TimeSlot[]> { return this.repository().listTimeSlots(); }
  findTimeSlot(id: TimeSlotId): Promise<TimeSlot | null> { return this.repository().findTimeSlot(id); }
  saveTimeSlot(value: TimeSlot): Promise<void> { return this.repository().saveTimeSlot(value); }
  deleteTimeSlot(id: TimeSlotId): Promise<void> { return this.repository().deleteTimeSlot(id); }
  listBaseClasses(academicYearId?: AcademicYearId): Promise<BaseClass[]> { return this.repository().listBaseClasses(academicYearId); }
  findBaseClass(id: BaseClassId): Promise<BaseClass | null> { return this.repository().findBaseClass(id); }
  saveBaseClass(value: BaseClass): Promise<void> { return this.repository().saveBaseClass(value); }
  deleteBaseClass(id: BaseClassId): Promise<void> { return this.repository().deleteBaseClass(id); }
  listWeeklyChanges(weekStart?: WeekStart): Promise<WeeklyChange[]> { return this.repository().listWeeklyChanges(weekStart); }
  findWeeklyChange(id: WeeklyChangeId): Promise<WeeklyChange | null> { return this.repository().findWeeklyChange(id); }
  saveWeeklyChange(value: WeeklyChange): Promise<void> { return this.repository().saveWeeklyChange(value); }
  deleteWeeklyChange(id: WeeklyChangeId): Promise<void> { return this.repository().deleteWeeklyChange(id); }
  deleteWeekChanges(weekStart: WeekStart): Promise<void> { return this.repository().deleteWeekChanges(weekStart); }
}

const repositoryGate = new ClientRepositoryGate();

export function installClientScheduleRepository(repository: ScheduleRepository): void {
  repositoryGate.install(repository);
}

export const scheduleApplication = new ScheduleApplication({
  repository: repositoryGate,
  clock: new SystemClock(),
  baseClassIds: new CryptoIdGenerator<BaseClassId>(),
  weeklyChangeIds: new CryptoIdGenerator<WeeklyChangeId>(),
  catalogIds: { generate: () => crypto.randomUUID() },
});
