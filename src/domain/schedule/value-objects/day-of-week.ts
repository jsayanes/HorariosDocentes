export type DayOfWeek =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export const DAYS_OF_WEEK: ReadonlyArray<{
  value: DayOfWeek;
  label: string;
  shortLabel: string;
}> = [
  { value: "monday", label: "Lunes", shortLabel: "Lun" },
  { value: "tuesday", label: "Martes", shortLabel: "Mar" },
  { value: "wednesday", label: "Miércoles", shortLabel: "Mié" },
  { value: "thursday", label: "Jueves", shortLabel: "Jue" },
  { value: "friday", label: "Viernes", shortLabel: "Vie" },
  { value: "saturday", label: "Sábado", shortLabel: "Sáb" },
  { value: "sunday", label: "Domingo", shortLabel: "Dom" },
];

export function isDayOfWeek(value: string): value is DayOfWeek {
  return DAYS_OF_WEEK.some((day) => day.value === value);
}
