"use client";

import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { ReactNode } from "react";

import type { EffectiveClass } from "@/domain/schedule/types";
import {
  decodeScheduleDraggableId,
  decodeScheduleDroppableId,
  encodeScheduleDraggableId,
  type ScheduleDropDestination,
} from "./schedule-dnd-ids";
import { createScheduleKeyboardCoordinateGetter } from "./schedule-keyboard-coordinate-getter";

export const SCHEDULE_DND_ACTIVATION = {
  pointerDistance: 8,
  touchDelay: 180,
  touchTolerance: 8,
} as const;

export const scheduleCollisionDetection = (args: Parameters<typeof pointerWithin>[0]) => {
  const pointer = pointerWithin(args);
  if (pointer.length) return pointer;
  const intersection = rectIntersection(args);
  return intersection.length ? intersection : closestCenter(args);
};

export type ScheduleMoveRequest = {
  source: EffectiveClass;
  destination: ScheduleDropDestination;
};

export function getScheduleMoveRequest(
  classes: ReadonlyArray<EffectiveClass>,
  activeId: string,
  overId: string | null,
): ScheduleMoveRequest | null {
  if (!overId) return null;
  const source = decodeScheduleDraggableId(activeId);
  const destination = decodeScheduleDroppableId(overId);
  if (!source || !destination) return null;

  const sourceClass = classes.find(
    (item) => encodeScheduleDraggableId({ kind: item.status, id: item.id }) === activeId,
  );
  if (!sourceClass) return null;
  if (
    sourceClass.dayOfWeek === destination.dayOfWeek &&
    sourceClass.timeSlot.id === destination.timeSlotId
  ) {
    return null;
  }
  return { source: sourceClass, destination };
}

type Props = {
  classes: ReadonlyArray<EffectiveClass>;
  children: ReactNode;
  onMoveRequested?: (request: ScheduleMoveRequest) => void | Promise<void>;
  onDragStartId?: (id: string) => void;
  onDragOverId?: (id: string | null) => void;
  onDragCancelEvent?: () => void;
  onDragEndIds?: (activeId: string, overId: string | null) => void;
  onIgnored?: (activeId: string, reason: "same-cell" | "invalid-destination" | "not-movable") => void;
  timeSlotIds: readonly string[];
};

export function ScheduleDndContext({ classes, children, onMoveRequested, timeSlotIds, onDragStartId, onDragOverId, onDragCancelEvent, onDragEndIds, onIgnored }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: SCHEDULE_DND_ACTIVATION.pointerDistance },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: SCHEDULE_DND_ACTIVATION.touchDelay,
        tolerance: SCHEDULE_DND_ACTIVATION.touchTolerance,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: createScheduleKeyboardCoordinateGetter(timeSlotIds),
    }),
  );

  return (
    <DndContext
      collisionDetection={scheduleCollisionDetection}
      sensors={sensors}
      accessibility={{ announcements: { onDragStart: () => undefined, onDragOver: () => undefined, onDragEnd: () => undefined, onDragCancel: () => undefined } }}
      onDragStart={({ active }) => onDragStartId?.(String(active.id))}
      onDragOver={({ over }) => onDragOverId?.(over ? String(over.id) : null)}
      onDragCancel={() => onDragCancelEvent?.()}
      onDragEnd={({ active, over }) => {
        onDragEndIds?.(String(active.id), over ? String(over.id) : null);
        const request = getScheduleMoveRequest(
          classes,
          String(active.id),
          over ? String(over.id) : null,
        );
        if (request) void onMoveRequested?.(request);
        else {
          const source = classes.find((item) => encodeScheduleDraggableId({ kind: item.status, id: item.id }) === String(active.id));
          const destination = over ? decodeScheduleDroppableId(String(over.id)) : null;
          const reason = source && destination && source.dayOfWeek === destination.dayOfWeek && source.timeSlot.id === destination.timeSlotId ? "same-cell" : destination ? "not-movable" : "invalid-destination";
          onIgnored?.(String(active.id), reason);
        }
      }}
    >
      <div data-schedule-dnd-context data-schedule-dnd-sensors="pointer,touch,keyboard">
        {children}
      </div>
    </DndContext>
  );
}
