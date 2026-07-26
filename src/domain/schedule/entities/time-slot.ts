import { ValidationError } from "@/domain/shared/errors";
import { err, ok, type Result } from "@/domain/shared/result";
import type { ScheduleShift, TimeSlot, TimeSlotId } from "@/domain/schedule/types";
import { createTimeRange } from "@/domain/schedule/value-objects/time-range";

export type TimeSlotInput = {
  id: TimeSlotId;
  name: string;
  shift?: ScheduleShift;
  periodLabel?: string;
  startTime: string;
  endTime: string;
  order: number;
  active: boolean;
};

export function createTimeSlot(
  input: TimeSlotInput,
): Result<TimeSlot, ValidationError> {
  const name = input.name.trim();
  if (!name) return err(new ValidationError("El nombre de la franja es obligatorio."));
  if (!Number.isInteger(input.order) || input.order < 0) {
    return err(
      new ValidationError("El orden debe ser un entero no negativo.", {
        order: input.order,
      }),
    );
  }
  const range = createTimeRange(input.startTime, input.endTime);
  if (!range.ok) return range;

  return ok({
    id: input.id,
    name,
    shift: input.shift ?? "morning",
    periodLabel: (input.periodLabel ?? name).trim(),
    startTime: range.value.start,
    endTime: range.value.end,
    order: input.order,
    active: input.active,
  });
}
