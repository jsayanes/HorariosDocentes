import { brandId } from "@/domain/shared/branded-id";
import { ValidationError } from "@/domain/shared/errors";
import { ok, type Result } from "@/domain/shared/result";
import type {
  BaseClassId,
  EffectiveClass,
  EffectiveClassId,
  TimeSlot,
} from "@/domain/schedule/types";
import type { DayOfWeek } from "@/domain/schedule/value-objects/day-of-week";
import {
  createTimeRange,
  intervalsOverlap,
  type TimeRange,
} from "@/domain/schedule/value-objects/time-range";

export type OverlapConflict = {
  conflictingClassId: EffectiveClassId;
  dayOfWeek: DayOfWeek;
  requestedRange: TimeRange;
  conflictingRange: TimeRange;
};

export type OverlapCandidate = {
  id?: EffectiveClassId;
  baseClassId?: BaseClassId;
  dayOfWeek: DayOfWeek;
  timeSlot: Pick<TimeSlot, "startTime" | "endTime">;
  startTime?: EffectiveClass["startTime"];
  endTime?: EffectiveClass["endTime"];
};

export function timeSlotToRange(
  timeSlot: Pick<TimeSlot, "startTime" | "endTime">,
): Result<TimeRange, ValidationError> {
  return createTimeRange(timeSlot.startTime, timeSlot.endTime);
}

export function findScheduleOverlap(
  classes: ReadonlyArray<
    Pick<EffectiveClass, "id" | "baseClassId" | "dayOfWeek" | "timeSlot"> &
      Partial<Pick<EffectiveClass, "startTime" | "endTime">>
  >,
  candidate: OverlapCandidate,
): Result<OverlapConflict | null, ValidationError> {
  const requestedRange = createTimeRange(
    candidate.startTime ?? candidate.timeSlot.startTime,
    candidate.endTime ?? candidate.timeSlot.endTime,
  );
  if (!requestedRange.ok) return requestedRange;

  for (const item of classes) {
    if (candidate.id && item.id === candidate.id) continue;
    if (candidate.baseClassId && item.baseClassId === candidate.baseClassId) continue;
    if (item.dayOfWeek !== candidate.dayOfWeek) continue;

    const conflictingRange = createTimeRange(
      item.startTime ?? item.timeSlot.startTime,
      item.endTime ?? item.timeSlot.endTime,
    );
    if (!conflictingRange.ok) return conflictingRange;
    if (intervalsOverlap(requestedRange.value, conflictingRange.value)) {
      return ok({
        conflictingClassId: brandId<EffectiveClassId>(item.id),
        dayOfWeek: candidate.dayOfWeek,
        requestedRange: requestedRange.value,
        conflictingRange: conflictingRange.value,
      });
    }
  }

  return ok(null);
}
