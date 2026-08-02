import type { LocalTime } from "./value-objects/local-time";
import { localTimeToMinutes, parseLocalTime } from "./value-objects/local-time";

/** Intervalo mínimo usado por la edición visual del horario. */
export const SCHEDULE_TIME_STEP_MINUTES = 10;

export function durationInMinutes(start: LocalTime, end: LocalTime): number {
  return localTimeToMinutes(end) - localTimeToMinutes(start);
}

export function shiftLocalTime(value: LocalTime, deltaMinutes: number): LocalTime | null {
  const minutes = localTimeToMinutes(value) + deltaMinutes;
  if (minutes < 0 || minutes >= 24 * 60) return null;
  const formatted = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  const parsed = parseLocalTime(formatted);
  return parsed.ok ? parsed.value : null;
}

export function snapMinutes(value: number, step = SCHEDULE_TIME_STEP_MINUTES): number {
  return Math.round(value / step) * step;
}
