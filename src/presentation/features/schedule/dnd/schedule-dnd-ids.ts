import type { EffectiveClass } from "@/domain/schedule/types";
import { isScheduleDayOfWeek, type ScheduleDayOfWeek } from "@/domain/schedule/value-objects/day-of-week";

export type ScheduleDraggableKind = EffectiveClass["status"];

export type ScheduleDragSource = {
  kind: ScheduleDraggableKind;
  id: string;
};

export type ScheduleDropDestination = {
  dayOfWeek: ScheduleDayOfWeek;
  timeSlotId: string;
};

const ITEM_PREFIX = "schedule-item";
const SLOT_PREFIX = "schedule-slot";

function isSafeSegment(value: string): boolean {
  return value.trim().length > 0 && !value.includes(":");
}

function isScheduleDraggableKind(value: string): value is ScheduleDraggableKind {
  return value === "base" || value === "moved" || value === "extra";
}

export function encodeScheduleDraggableId(value: {
  kind: string;
  id: string;
}): string | null {
  return isScheduleDraggableKind(value.kind) && isSafeSegment(value.id)
    ? `${ITEM_PREFIX}:${value.kind}:${value.id}`
    : null;
}

export function decodeScheduleDraggableId(value: string): ScheduleDragSource | null {
  const parts = value.split(":");
  if (parts.length !== 3 || parts[0] !== ITEM_PREFIX) return null;
  const [, kind, id] = parts;
  return isScheduleDraggableKind(kind) && isSafeSegment(id) ? { kind, id } : null;
}

export function encodeScheduleDroppableId(value: {
  dayOfWeek: string;
  timeSlotId: string;
}): string | null {
  return isScheduleDayOfWeek(value.dayOfWeek) && isSafeSegment(value.timeSlotId)
    ? `${SLOT_PREFIX}:${value.dayOfWeek}:${value.timeSlotId}`
    : null;
}

export function decodeScheduleDroppableId(value: string): ScheduleDropDestination | null {
  const parts = value.split(":");
  if (parts.length !== 3 || parts[0] !== SLOT_PREFIX) return null;
  const [, dayOfWeek, timeSlotId] = parts;
  return isScheduleDayOfWeek(dayOfWeek) && isSafeSegment(timeSlotId)
    ? { dayOfWeek, timeSlotId }
    : null;
}
