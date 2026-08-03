import type { TimeSlot, TimeSlotId } from "./types";
import type { LocalTime } from "./value-objects/local-time";

export const DEFAULT_GRID_START_MINUTES = 7 * 60 + 30;
export const DEFAULT_GRID_END_MINUTES = 23 * 60 + 45;
export const DEFAULT_GRID_INTERVAL_MINUTES = 10;

function asTime(minutes: number): LocalTime {
  const hours = Math.floor(minutes / 60).toString().padStart(2, "0");
  const remainder = (minutes % 60).toString().padStart(2, "0");
  return `${hours}:${remainder}` as LocalTime;
}

function shiftFor(minutes: number): TimeSlot["shift"] {
  if (minutes < 12 * 60) return "morning";
  if (minutes < 14 * 60) return "intershift";
  if (minutes < 18 * 60) return "afternoon";
  return "evening";
}

/** La grilla inicial se crea una sola vez para una cuenta vacía. */
export function createDefaultTimeGrid(generateId: () => TimeSlotId): TimeSlot[] {
  const slots: TimeSlot[] = [];
  for (let start = DEFAULT_GRID_START_MINUTES; start < DEFAULT_GRID_END_MINUTES; start += DEFAULT_GRID_INTERVAL_MINUTES) {
    const end = Math.min(start + DEFAULT_GRID_INTERVAL_MINUTES, DEFAULT_GRID_END_MINUTES);
    const startTime = asTime(start);
    const endTime = asTime(end);
    slots.push({
      id: generateId(),
      name: `${startTime}–${endTime}`,
      shift: shiftFor(start),
      periodLabel: String(slots.length + 1),
      startTime,
      endTime,
      order: slots.length,
      active: true,
    });
  }
  return slots;
}
