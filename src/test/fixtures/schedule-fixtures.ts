import { brandId } from "@/domain/shared/branded-id";
import type {
  AcademicYearId,
  BaseClass,
  BaseClassId,
  GroupId,
  InstitutionId,
  LocationId,
  ScheduleSnapshot,
  SubjectId,
  TimeSlotId,
  WeeklyChangeId,
} from "@/domain/schedule/types";
import type { DayOfWeek } from "@/domain/schedule/value-objects/day-of-week";
import { parseLocalTime } from "@/domain/schedule/value-objects/local-time";
import { toWeekStart } from "@/domain/schedule/dates";

const createdAt = "2026-02-10T12:00:00.000Z";
const updatedAt = "2026-07-20T12:00:00.000Z";

const academicYearId = (value: string) => brandId<AcademicYearId>(value);
const locationId = (value: string) => brandId<LocationId>(value);
const institutionId = (value: string) => brandId<InstitutionId>(value);
const subjectId = (value: string) => brandId<SubjectId>(value);
const groupId = (value: string) => brandId<GroupId>(value);
const timeSlotId = (value: string) => brandId<TimeSlotId>(value);
const baseClassId = (value: string) => brandId<BaseClassId>(value);
const weeklyChangeId = (value: string) => brandId<WeeklyChangeId>(value);

function time(value: string) {
  const result = parseLocalTime(value);
  if (!result.ok) throw result.error;
  return result.value;
}

export const DEMO_WEEK_START = toWeekStart("2026-07-20");

const baseClassRows: ReadonlyArray<
  readonly [string, DayOfWeek, string, string, string, string]
> = [
  ["clase-01", "monday", "franja-01", "grupo-01", "matematica", "liceo-12"],
  ["clase-02", "monday", "franja-02", "grupo-02", "programacion", "utu-buceo"],
  ["clase-03", "monday", "franja-04", "grupo-05", "estadistica", "colegio-san-martin"],
  ["clase-04", "tuesday", "franja-01", "grupo-03", "fisica", "liceo-pando-2"],
  ["clase-05", "tuesday", "franja-03", "grupo-06", "matematica", "liceo-12"],
  ["clase-06", "tuesday", "franja-05", "grupo-07", "programacion", "utu-buceo"],
  ["clase-07", "wednesday", "franja-02", "grupo-04", "fisica", "liceo-pando-2"],
  ["clase-08", "wednesday", "franja-04", "grupo-08", "tutoria", "colegio-san-martin"],
  ["clase-09", "thursday", "franja-01", "grupo-01", "matematica", "liceo-12"],
  ["clase-10", "thursday", "franja-03", "grupo-02", "programacion", "utu-buceo"],
  ["clase-11", "thursday", "franja-05", "grupo-05", "estadistica", "colegio-san-martin"],
  ["clase-12", "friday", "franja-02", "grupo-03", "fisica", "liceo-pando-2"],
  ["clase-13", "friday", "franja-04", "grupo-06", "matematica", "liceo-12"],
  ["clase-14", "friday", "franja-06", "grupo-07", "programacion", "utu-buceo"],
  ["clase-15", "saturday", "franja-02", "grupo-08", "tutoria", "colegio-san-martin"],
];

const baseClasses: BaseClass[] = baseClassRows.map(
  ([id, dayOfWeek, slot, group, subject, institution]) =>
    ({
      id: baseClassId(id),
      academicYearId: academicYearId("anio-2026"),
      dayOfWeek,
      timeSlotId: timeSlotId(slot),
      groupId: groupId(group),
      subjectId: subjectId(subject),
      institutionId: institutionId(institution),
      createdAt,
      updatedAt,
    }),
);

export function createInitialScheduleSnapshot(): ScheduleSnapshot {
  return structuredClone({
    academicYears: [
      {
        id: academicYearId("anio-2026"),
        name: "Año lectivo 2026",
        year: 2026,
        active: true,
        createdAt,
        updatedAt,
      },
      {
        id: academicYearId("anio-2025"),
        name: "Año lectivo 2025",
        year: 2025,
        active: false,
        createdAt,
        updatedAt,
      },
    ],
    locations: [
      { id: locationId("montevideo"), name: "Montevideo", createdAt, updatedAt },
      { id: locationId("las-piedras"), name: "Las Piedras", createdAt, updatedAt },
      { id: locationId("pando"), name: "Pando", createdAt, updatedAt },
    ],
    institutions: [
      {
        id: institutionId("liceo-12"),
        name: "Liceo N.º 12 Dr. Luis Batlle",
        abbreviation: "Liceo 12",
        locationId: locationId("montevideo"),
        color: "#315BE8",
        createdAt,
        updatedAt,
      },
      {
        id: institutionId("utu-buceo"),
        name: "UTU Informática Buceo",
        abbreviation: "UTU Buceo",
        locationId: locationId("montevideo"),
        color: "#118A73",
        createdAt,
        updatedAt,
      },
      {
        id: institutionId("colegio-san-martin"),
        name: "Colegio San Martín",
        locationId: locationId("las-piedras"),
        color: "#8A4BE8",
        createdAt,
        updatedAt,
      },
      {
        id: institutionId("liceo-pando-2"),
        name: "Liceo Pando N.º 2",
        abbreviation: "Pando 2",
        locationId: locationId("pando"),
        color: "#C26A1B",
        createdAt,
        updatedAt,
      },
    ],
    subjects: [
      { id: subjectId("matematica"), name: "Matemática", color: "#315BE8", createdAt, updatedAt },
      { id: subjectId("fisica"), name: "Física", color: "#0F766E", createdAt, updatedAt },
      { id: subjectId("programacion"), name: "Programación", color: "#7C3AED", createdAt, updatedAt },
      { id: subjectId("estadistica"), name: "Estadística", color: "#C2410C", createdAt, updatedAt },
      { id: subjectId("tutoria"), name: "Tutoría", color: "#64748B", createdAt, updatedAt },
    ],
    groups: [
      { id: groupId("grupo-01"), name: "1.º BD", institutionId: institutionId("liceo-12"), subjectId: subjectId("matematica"), active: true, createdAt, updatedAt },
      { id: groupId("grupo-02"), name: "2.º EMT Informática", institutionId: institutionId("utu-buceo"), subjectId: subjectId("programacion"), color: "#6D28D9", active: true, createdAt, updatedAt },
      { id: groupId("grupo-03"), name: "3.º B", institutionId: institutionId("liceo-pando-2"), subjectId: subjectId("fisica"), active: true, createdAt, updatedAt },
      { id: groupId("grupo-04"), name: "4.º Ciencias", institutionId: institutionId("liceo-pando-2"), subjectId: subjectId("fisica"), active: true, createdAt, updatedAt },
      { id: groupId("grupo-05"), name: "5.º Humanístico", institutionId: institutionId("colegio-san-martin"), subjectId: subjectId("estadistica"), active: true, createdAt, updatedAt },
      { id: groupId("grupo-06"), name: "6.º Ingeniería", institutionId: institutionId("liceo-12"), subjectId: subjectId("matematica"), active: true, createdAt, updatedAt },
      { id: groupId("grupo-07"), name: "Taller de Robótica", institutionId: institutionId("utu-buceo"), subjectId: subjectId("programacion"), active: true, createdAt, updatedAt },
      { id: groupId("grupo-08"), name: "Apoyo de Matemática", institutionId: institutionId("colegio-san-martin"), subjectId: subjectId("tutoria"), active: true, createdAt, updatedAt },
    ],
    timeSlots: [
      { id: timeSlotId("franja-01"), name: "Primera hora", shift: "morning", periodLabel: "1.º", startTime: time("07:20"), endTime: time("08:10"), order: 1, active: true },
      { id: timeSlotId("franja-02"), name: "Segunda hora", shift: "morning", periodLabel: "2.º", startTime: time("08:10"), endTime: time("08:50"), order: 2, active: true },
      { id: timeSlotId("franja-03"), name: "Tercera hora", shift: "morning", periodLabel: "3.º", startTime: time("08:55"), endTime: time("09:40"), order: 3, active: true },
      { id: timeSlotId("franja-04"), name: "Cuarta hora", shift: "morning", periodLabel: "4.º", startTime: time("09:45"), endTime: time("10:30"), order: 4, active: true },
      { id: timeSlotId("franja-05"), name: "Quinta hora", shift: "morning", periodLabel: "5.º", startTime: time("10:35"), endTime: time("11:20"), order: 5, active: true },
      { id: timeSlotId("franja-06"), name: "Sexta hora", shift: "morning", periodLabel: "6.º", startTime: time("11:20"), endTime: time("12:05"), order: 6, active: true },
      { id: timeSlotId("franja-07"), name: "Interturno", shift: "intershift", periodLabel: "0.º", startTime: time("12:10"), endTime: time("12:55"), order: 7, active: true },
      { id: timeSlotId("franja-08"), name: "Primera hora", shift: "afternoon", periodLabel: "1.º", startTime: time("13:00"), endTime: time("13:40"), order: 8, active: true },
      { id: timeSlotId("franja-09"), name: "Segunda hora", shift: "afternoon", periodLabel: "2.º", startTime: time("13:40"), endTime: time("14:20"), order: 9, active: true },
      { id: timeSlotId("franja-10"), name: "Tercera hora", shift: "afternoon", periodLabel: "3.º", startTime: time("14:25"), endTime: time("15:10"), order: 10, active: true },
      { id: timeSlotId("franja-11"), name: "Cuarta hora", shift: "afternoon", periodLabel: "4.º", startTime: time("15:15"), endTime: time("16:00"), order: 11, active: true },
      { id: timeSlotId("franja-12"), name: "Quinta hora", shift: "afternoon", periodLabel: "5.º", startTime: time("16:05"), endTime: time("16:50"), order: 12, active: true },
      { id: timeSlotId("franja-13"), name: "Sexta hora", shift: "afternoon", periodLabel: "6.º", startTime: time("16:55"), endTime: time("17:35"), order: 13, active: true },
      { id: timeSlotId("franja-14"), name: "Séptima hora", shift: "evening", periodLabel: "7.º", startTime: time("17:35"), endTime: time("18:15"), order: 14, active: true },
      { id: timeSlotId("franja-15"), name: "Octava hora", shift: "evening", periodLabel: "8.º", startTime: time("18:15"), endTime: time("19:00"), order: 15, active: true },
    ],
    baseClasses,
    weeklyChanges: [
      {
        id: weeklyChangeId("cambio-movido"),
        type: "move",
        weekStart: DEMO_WEEK_START,
        baseClassId: baseClassId("clase-01"),
        targetDayOfWeek: "wednesday",
        targetTimeSlotId: timeSlotId("franja-05"),
        notes: "Cambio coordinado por reunión institucional.",
        createdAt,
        updatedAt,
      },
      {
        id: weeklyChangeId("cambio-cancelado"),
        type: "cancellation",
        weekStart: DEMO_WEEK_START,
        baseClassId: baseClassId("clase-11"),
        notes: "Clase suspendida únicamente esta semana.",
        createdAt,
        updatedAt,
      },
      {
        id: weeklyChangeId("cambio-extra"),
        type: "extra",
        weekStart: DEMO_WEEK_START,
        academicYearId: academicYearId("anio-2026"),
        groupId: groupId("grupo-07"),
        subjectId: subjectId("programacion"),
        institutionId: institutionId("utu-buceo"),
        dayOfWeek: "friday",
        timeSlotId: timeSlotId("franja-05"),
        color: "#5B21B6",
        notes: "Preparación extraordinaria para la muestra tecnológica.",
        createdAt,
        updatedAt,
      },
    ],
  } satisfies ScheduleSnapshot);
}
