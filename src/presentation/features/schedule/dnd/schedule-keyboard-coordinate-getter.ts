import type { KeyboardCoordinateGetter } from "@dnd-kit/core";

import { SCHEDULE_DAYS } from "@/domain/schedule/value-objects/day-of-week";
import { decodeScheduleDroppableId, encodeScheduleDroppableId } from "./schedule-dnd-ids";

export function createScheduleKeyboardCoordinateGetter(timeSlotIds: readonly string[]): KeyboardCoordinateGetter {
  return (event, { currentCoordinates, context }) => {
    const current = context.over && decodeScheduleDroppableId(String(context.over.id));
    if (!current || !timeSlotIds.includes(current.timeSlotId)) return currentCoordinates;
    const dayIndex = SCHEDULE_DAYS.findIndex((day) => day.value === current.dayOfWeek);
    const slotIndex = timeSlotIds.indexOf(current.timeSlotId);
    let nextDay = dayIndex;
    let nextSlot = slotIndex;
    if (event.code === "ArrowRight") nextDay = Math.min(dayIndex + 1, SCHEDULE_DAYS.length - 1);
    else if (event.code === "ArrowLeft") nextDay = Math.max(dayIndex - 1, 0);
    else if (event.code === "ArrowDown") nextSlot = Math.min(slotIndex + 1, timeSlotIds.length - 1);
    else if (event.code === "ArrowUp") nextSlot = Math.max(slotIndex - 1, 0);
    else return currentCoordinates;
    const id = encodeScheduleDroppableId({ dayOfWeek: SCHEDULE_DAYS[nextDay].value, timeSlotId: timeSlotIds[nextSlot] });
    const rect = id ? context.droppableRects.get(id) : undefined;
    return rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : currentCoordinates;
  };
}
