import {
  addWeeksToWeekStart,
  normalizeWeekStart,
  weekStartFromDate,
  type WeekStart,
} from "./value-objects/week-start";

const DAY_IN_MS = 86_400_000;

function parseDateKey(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function getWeekStart(date: Date): WeekStart {
  return weekStartFromDate(date);
}

export function toWeekStart(value: string): WeekStart {
  const result = normalizeWeekStart(value);
  if (!result.ok) throw result.error;
  return result.value;
}

export function addWeeks(weekStart: WeekStart, amount: number): WeekStart {
  return addWeeksToWeekStart(weekStart, amount);
}

export function getWeekRangeLabel(weekStart: WeekStart): string {
  const start = parseDateKey(weekStart);
  const end = new Date(start.getTime() + 6 * DAY_IN_MS);
  const formatter = new Intl.DateTimeFormat("es-UY", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  return `${formatter.format(start)} al ${formatter.format(end)}`;
}
