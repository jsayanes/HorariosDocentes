"use client";

import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import type { EffectiveClass } from "@/domain/schedule/types";
import { encodeScheduleDraggableId } from "./schedule-dnd-ids";

type Props = {
  value: EffectiveClass;
  className: string;
  style: CSSProperties;
  label: string;
  saving?: boolean;
  children: ReactNode;
};

export function DraggableScheduleCard({
  value,
  className,
  style,
  label,
  children,
  saving = false,
}: Props) {
  const draggableId = encodeScheduleDraggableId({ kind: value.status, id: value.id });
  const movable = draggableId !== null && !saving;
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
      ref={movable ? setNodeRef : undefined}
      {...draggableAttributes}
      role="article"
      className={className}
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
    >
      {movable ? <button ref={setActivatorNodeRef} type="button" aria-label={`Mover ${value.subject.name}`} title={`Mover ${value.subject.name}`} className="float-right -m-1 grid size-8 cursor-grab place-items-center rounded active:cursor-grabbing sm:size-9" style={{ touchAction: "none" }} {...attributes} {...listeners} onClick={(event) => event.stopPropagation()}><GripVertical aria-hidden="true" className="size-4" /></button> : null}
      {children}
      {saving ? <span className="sr-only">Guardando movimiento…</span> : null}
    </article>
  );
}
