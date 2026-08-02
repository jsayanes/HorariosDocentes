"use client";

import { useDroppable } from "@dnd-kit/core";
import type { CSSProperties, ReactNode } from "react";

import type { TimeSlot } from "@/domain/schedule/types";
import type { DayOfWeek } from "@/domain/schedule/value-objects/day-of-week";
import { encodeScheduleDroppableId } from "./schedule-dnd-ids";

const shiftLabels = { morning: "turno mañana", intershift: "interturno", afternoon: "turno tarde", evening: "turno nocturno" } as const;

type Props = {
  dayOfWeek: DayOfWeek;
  dayLabel: string;
  timeSlot: TimeSlot;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
};

export function DroppableScheduleCell({ dayOfWeek, dayLabel, timeSlot, children, className = "", style }: Props) {
  const droppableId = encodeScheduleDroppableId({
    dayOfWeek,
    timeSlotId: timeSlot.id,
  });
  const { setNodeRef, isOver } = useDroppable({
    id: droppableId ?? `invalid-schedule-slot:${dayOfWeek}`,
    disabled: droppableId === null,
  });

  return (
    <div
      ref={setNodeRef}
      role="group"
      aria-label={`${dayLabel}, ${shiftLabels[timeSlot.shift]}, módulo ${timeSlot.periodLabel}, de ${timeSlot.startTime} a ${timeSlot.endTime}`}
      className={`${className}${isOver ? " outline outline-2 outline-primary outline-offset-[-2px]" : ""}`}
      style={{ position: "absolute", ...style }}
      data-schedule-droppable-id={droppableId ?? undefined}
      data-schedule-slot-id={droppableId ?? undefined}
      data-drop-active={isOver ? "true" : undefined}
    >
      {children}
    </div>
  );
}
