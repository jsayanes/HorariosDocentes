"use client";

import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from "react";
import { useRef } from "react";

import { SCHEDULE_TIME_STEP_MINUTES, snapMinutes } from "@/domain/schedule/time-utils";
import type { EffectiveClass } from "@/domain/schedule/types";
import { encodeScheduleDraggableId } from "./schedule-dnd-ids";

type Props = {
  value: EffectiveClass;
  className: string;
  style: CSSProperties;
  label: string;
  density?: "compact" | "regular";
  recessAfterMinutes?: number;
  saving?: boolean;
  disabled?: boolean;
  onResizeStart?: (deltaMinutes: number) => void;
  onResizeEnd?: (deltaMinutes: number) => void;
  children: ReactNode;
};

export function DraggableScheduleCard({
  value,
  className,
  style,
  label,
  density = "regular",
  recessAfterMinutes,
  children,
  saving = false,
  disabled = false,
  onResizeStart,
  onResizeEnd,
}: Props) {
  const draggableId = encodeScheduleDraggableId({ kind: value.status, id: value.id });
  const movable = draggableId !== null && !saving && !disabled;
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    isDragging,
  } = useDraggable({
    id: draggableId ?? `invalid-schedule-item:${value.id}`,
    disabled: !movable,
  });
  const { role: dragRole, ...draggableAttributes } = attributes;
  void dragRole;

  return (
    <article
      ref={movable ? (node) => { setNodeRef(node); setActivatorNodeRef?.(node); } : undefined}
      {...draggableAttributes}
      {...listeners}
      role="article"
      className={`${className} ${movable ? "cursor-grab active:cursor-grabbing" : ""}`}
      style={{
        ...style,
        transform: CSS.Translate.toString(transform),
        opacity: isDragging ? 0.55 : undefined,
      }}
      aria-label={label}
      aria-busy={saving || undefined}
      data-schedule-draggable-id={draggableId ?? undefined}
      data-dragging={isDragging ? "true" : undefined}
      data-saving={saving ? "true" : undefined}
      data-card-density={density}
      data-recess-after-minutes={recessAfterMinutes || undefined}
    >
      {onResizeStart ? <ResizeHandle edge="start" subjectName={value.subject.name} onResize={onResizeStart} /> : null}
      {movable ? <button type="button" aria-label={`Mover ${value.subject.name}`} title={`Arrastrar ${value.subject.name} a otro día u horario`} className="schedule-card-control absolute right-1 top-1 z-20 grid size-8 cursor-grab place-items-center rounded-md border border-foreground/10 bg-white/95 text-slate-700 shadow-sm transition hover:bg-white active:cursor-grabbing" style={{ touchAction: "none" }} onClick={(event) => event.stopPropagation()}><GripVertical aria-hidden="true" className="size-4" /></button> : null}
      {children}
      {onResizeEnd ? <ResizeHandle edge="end" subjectName={value.subject.name} onResize={onResizeEnd} /> : null}
      {saving ? <span className="sr-only">Guardando movimiento…</span> : null}
    </article>
  );
}

function ResizeHandle({
  edge,
  subjectName,
  onResize,
}: {
  edge: "start" | "end";
  subjectName: string;
  onResize: (deltaMinutes: number) => void;
}) {
  const pointerStart = useRef<{ id: number; y: number } | null>(null);
  const label = edge === "start" ? "Ajustar inicio" : "Ajustar finalización";
  const finish = (event: PointerEvent<HTMLButtonElement>) => {
    const active = pointerStart.current;
    if (!active || active.id !== event.pointerId) return;
    pointerStart.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
    const delta = snapMinutes((event.clientY - active.y) / 1.2);
    if (delta !== 0) onResize(delta);
  };
  const keyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    event.stopPropagation();
    onResize(event.key === "ArrowUp" ? -SCHEDULE_TIME_STEP_MINUTES : SCHEDULE_TIME_STEP_MINUTES);
  };

  return (
    <button
      type="button"
      className={`schedule-card-control absolute inset-x-3 z-10 h-1.5 cursor-ns-resize rounded-full bg-current/25 transition-opacity hover:opacity-100 focus-visible:opacity-100 ${edge === "start" ? "top-0" : "bottom-0"}`}
      aria-label={`${label} de ${subjectName}`}
      title={`${label} en pasos de 10 minutos`}
      style={{ touchAction: "none" }}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={keyDown}
      onPointerDown={(event) => {
        event.preventDefault();
        event.stopPropagation();
        pointerStart.current = { id: event.pointerId, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerUp={finish}
      onPointerCancel={() => {
        pointerStart.current = null;
      }}
    />
  );
}
