import type { Brand } from "@/domain/shared/branded-id";
import type { DayOfWeek } from "@/domain/schedule/value-objects/day-of-week";
import type { LocalTime } from "@/domain/schedule/value-objects/local-time";
import type { WeekStart } from "@/domain/schedule/value-objects/week-start";

export type AcademicYearId = Brand<string, "AcademicYearId">;
export type LocationId = Brand<string, "LocationId">;
export type InstitutionId = Brand<string, "InstitutionId">;
export type SubjectId = Brand<string, "SubjectId">;
export type GroupId = Brand<string, "GroupId">;
export type TimeSlotId = Brand<string, "TimeSlotId">;
export type BaseClassId = Brand<string, "BaseClassId">;
export type WeeklyChangeId = Brand<string, "WeeklyChangeId">;
export type EffectiveClassId = Brand<string, "EffectiveClassId">;

export type PersistenceMode = "memory" | "local" | "cloud";
export type ScheduleShift = "morning" | "intershift" | "afternoon" | "evening";
export type ScheduleGridSettings = { activeDays: DayOfWeek[] };

export type AcademicYear = {
  id: AcademicYearId;
  name: string;
  year: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Location = {
  id: LocationId;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type Institution = {
  id: InstitutionId;
  name: string;
  abbreviation?: string;
  locationId: LocationId;
  color?: string;
  createdAt: string;
  updatedAt: string;
};

export type Subject = {
  id: SubjectId;
  name: string;
  abbreviation?: string;
  color?: string;
  createdAt: string;
  updatedAt: string;
};

export type StudentGroup = {
  id: GroupId;
  name: string;
  institutionId: InstitutionId;
  subjectId?: SubjectId;
  color?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type TimeSlot = {
  id: TimeSlotId;
  name: string;
  shift: ScheduleShift;
  periodLabel: string;
  startTime: LocalTime;
  endTime: LocalTime;
  order: number;
  active: boolean;
};

export type BaseClass = {
  id: BaseClassId;
  academicYearId: AcademicYearId;
  groupId: GroupId;
  subjectId: SubjectId;
  institutionId: InstitutionId;
  dayOfWeek: DayOfWeek;
  timeSlotId: TimeSlotId;
  startTime?: LocalTime;
  endTime?: LocalTime;
  color?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type WeeklyMove = {
  id: WeeklyChangeId;
  type: "move";
  weekStart: WeekStart;
  baseClassId: BaseClassId;
  targetDayOfWeek: DayOfWeek;
  targetTimeSlotId: TimeSlotId;
  targetStartTime?: LocalTime;
  targetEndTime?: LocalTime;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type WeeklyCancellation = {
  id: WeeklyChangeId;
  type: "cancellation";
  weekStart: WeekStart;
  baseClassId: BaseClassId;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type WeeklyExtraClass = {
  id: WeeklyChangeId;
  type: "extra";
  weekStart: WeekStart;
  academicYearId: AcademicYearId;
  groupId: GroupId;
  subjectId: SubjectId;
  institutionId: InstitutionId;
  dayOfWeek: DayOfWeek;
  timeSlotId: TimeSlotId;
  startTime?: LocalTime;
  endTime?: LocalTime;
  color?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type WeeklyChange = WeeklyMove | WeeklyCancellation | WeeklyExtraClass;

export type EffectiveClassOrigin =
  | { type: "base"; baseClassId: BaseClassId }
  | {
      type: "moved";
      baseClassId: BaseClassId;
      weeklyChangeId: WeeklyChangeId;
    }
  | { type: "extra"; weeklyChangeId: WeeklyChangeId };

export type EffectiveClassStatus = EffectiveClassOrigin["type"];

export type EffectiveClass = {
  id: EffectiveClassId;
  origin: EffectiveClassOrigin;
  sourceId: BaseClassId | WeeklyChangeId;
  baseClassId?: BaseClassId;
  status: EffectiveClassStatus;
  academicYearId: AcademicYearId;
  group: StudentGroup;
  subject: Subject;
  institution: Institution;
  location: Location;
  dayOfWeek: DayOfWeek;
  timeSlot: TimeSlot;
  startTime: LocalTime;
  endTime: LocalTime;
  color: string;
  textColor: string;
  notes?: string;
};

export type CanceledClass = {
  id: EffectiveClassId;
  changeId: WeeklyChangeId;
  baseClass: BaseClass;
  group: StudentGroup;
  subject: Subject;
  institution: Institution;
  location: Location;
  timeSlot: TimeSlot;
  notes?: string;
};

export type EffectiveWeek = {
  weekStart: WeekStart;
  classes: EffectiveClass[];
  cancellations: CanceledClass[];
  changes: WeeklyChange[];
};

export type CatalogSnapshot = {
  academicYears: AcademicYear[];
  locations: Location[];
  institutions: Institution[];
  subjects: Subject[];
  groups: StudentGroup[];
  timeSlots: TimeSlot[];
};

export type ScheduleSnapshot = CatalogSnapshot & {
  baseClasses: BaseClass[];
  weeklyChanges: WeeklyChange[];
};
