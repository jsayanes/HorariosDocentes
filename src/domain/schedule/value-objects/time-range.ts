import { ValidationError } from "@/domain/shared/errors";
import { err, ok, type Result } from "@/domain/shared/result";

import {
  localTimeToMinutes,
  parseLocalTime,
  type LocalTime,
} from "./local-time";

export type TimeRange = Readonly<{
  start: LocalTime;
  end: LocalTime;
  startMinutes: number;
  endMinutes: number;
}>;

export function createTimeRange(
  startValue: string,
  endValue: string,
): Result<TimeRange, ValidationError> {
  const start = parseLocalTime(startValue);
  if (!start.ok) return start;
  const end = parseLocalTime(endValue);
  if (!end.ok) return end;

  const startMinutes = localTimeToMinutes(start.value);
  const endMinutes = localTimeToMinutes(end.value);
  if (endMinutes <= startMinutes) {
    return err(
      new ValidationError("La hora final debe ser posterior a la inicial.", {
        start: startValue,
        end: endValue,
      }),
    );
  }

  return ok({
    start: start.value,
    end: end.value,
    startMinutes,
    endMinutes,
  });
}

export function intervalsOverlap(
  rangeA: TimeRange,
  rangeB: TimeRange,
): boolean {
  return (
    rangeA.startMinutes < rangeB.endMinutes &&
    rangeB.startMinutes < rangeA.endMinutes
  );
}
