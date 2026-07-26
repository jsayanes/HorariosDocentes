import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CanceledClass, EffectiveClass, TimeSlot } from "@/domain/schedule/types";
import { DAYS_OF_WEEK } from "@/domain/schedule/value-objects/day-of-week";
import { DraggableScheduleCard } from "../dnd/draggable-schedule-card";
import { DroppableScheduleCell } from "../dnd/droppable-schedule-cell";

type ScheduleGridProps = {
  classes: EffectiveClass[];
  cancellations?: CanceledClass[];
  timeSlots: TimeSlot[];
  onEdit?: (value: EffectiveClass) => void;
  onCancel?: (value: EffectiveClass) => void;
  onDeleteChange?: (value: EffectiveClass | CanceledClass) => void;
  secondaryActionLabel?: string;
  savingScheduleItemIds?: ReadonlySet<string>;
  activeDays?: readonly string[];
};

const statusLabels = {
  base: "Horario base",
  moved: "Movida esta semana",
  extra: "Clase extraordinaria",
} as const;
const shiftLabels = { morning: "Mañana", intershift: "Interturno", afternoon: "Tarde", evening: "Nocturno" } as const;

export function ScheduleGrid({
  classes,
  cancellations = [],
  timeSlots,
  onEdit,
  onCancel,
  onDeleteChange,
  secondaryActionLabel = "Cancelar",
  savingScheduleItemIds,
  activeDays = ["monday", "tuesday", "wednesday", "thursday", "friday"],
}: ScheduleGridProps) {
  const days = DAYS_OF_WEEK.filter((day) => activeDays.includes(day.value));
  const sortedSlots = [...timeSlots].filter((slot) => slot.active).sort((a, b) => a.order - b.order);
  return (
    <div className="max-h-[calc(100dvh-10rem)] overflow-auto overscroll-contain rounded-2xl border bg-background" tabIndex={0} aria-label="Grilla semanal, desplazable horizontalmente">
      <div className="min-w-schedule-board">
        <div className="schedule-board-grid sticky top-0 z-20 border-b bg-card">
          <div className="sticky left-0 z-30 border-r bg-card p-3 text-xs font-semibold text-muted-foreground">Horario</div>
          {days.map((day) => <div key={day.value} className="border-r px-2 py-2 text-center text-xs font-semibold last:border-r-0 sm:text-sm">{day.label}</div>)}
        </div>
        {sortedSlots.map((slot) => (
          <div key={slot.id} className={`schedule-board-grid border-b last:border-b-0${slot.order === 1 || (sortedSlots.find((item) => item.order === slot.order - 1)?.shift !== slot.shift) ? " border-t-2 border-t-primary/35" : ""}`}>
            <div className="sticky left-0 z-10 min-h-schedule-cell border-r bg-card px-2 py-1.5">
              <p className="text-caption font-semibold leading-tight">{shiftLabels[slot.shift]} · {slot.periodLabel}</p>
              <p className="font-mono text-caption leading-tight text-muted-foreground">{slot.startTime}–{slot.endTime}</p>
            </div>
            {days.map((day) => {
              const cellClasses = classes.filter((item) => item.dayOfWeek === day.value && item.timeSlot.id === slot.id);
              const cellCancellations = cancellations.filter((item) => item.baseClass.dayOfWeek === day.value && item.timeSlot.id === slot.id);
              return (
                <DroppableScheduleCell key={day.value} dayOfWeek={day.value} dayLabel={day.label} timeSlot={slot}>
                  <div className="space-y-1">
                    {cellClasses.map((item) => (
                      <DraggableScheduleCard
                        key={item.id}
                        value={item}
                        className="rounded-lg border border-foreground/10 px-2 py-1.5 shadow-sm"
                        style={{ backgroundColor: item.color, color: item.textColor }}
                        label={`${item.group.name}, ${item.subject.name}, ${item.institution.name}. ${statusLabels[item.status]}`}
                        saving={Boolean(savingScheduleItemIds?.has(item.baseClassId ?? item.sourceId))}
                      >
                        <div className="flex items-start justify-between gap-0.5">
                          <p className="truncate break-words text-caption font-bold leading-tight" title={item.group.name}>{item.group.name}</p>
                          {item.status !== "base" ? <span className="rounded-full border border-current/25 px-1.5 py-0.5 text-caption font-semibold">{item.status === "moved" ? "Movida" : "Extra"}</span> : null}
                        </div>
                        <p className="truncate break-words text-xs font-semibold leading-tight" title={item.subject.name}>{item.subject.name}</p>
                        <p className="truncate break-words text-caption leading-tight opacity-90" title={item.institution.name}>{item.institution.abbreviation ?? item.institution.name}</p>
                        <span className="sr-only">{item.timeSlot.startTime}–{item.timeSlot.endTime}</span>
                        {(onEdit || onCancel || (onDeleteChange && item.status !== "base")) ? (
                          <div className="mt-1 flex flex-wrap gap-1 border-t border-current/20 pt-1">
                            {onEdit ? <Button size="xs" className="h-7 px-2 text-caption" variant="secondary" aria-label="Mover/editar" onClick={() => onEdit(item)}>Editar</Button> : null}
                            {onCancel && item.status !== "extra" ? <Button size="xs" className="h-7 px-2 text-caption" variant="secondary" onClick={() => onCancel(item)}>{secondaryActionLabel}</Button> : null}
                            {onDeleteChange && item.status !== "base" ? <Button size="xs" className="h-7 px-2 text-caption" variant="secondary" onClick={() => onDeleteChange(item)}>Quitar</Button> : null}
                          </div>
                        ) : null}
                      </DraggableScheduleCard>
                    ))}
                    {cellCancellations.map((item) => (
                      <article key={item.id} className="rounded-xl border border-dashed bg-muted/60 p-3 text-muted-foreground">
                        <Badge variant="outline">Cancelada esta semana</Badge>
                        <p className="mt-2 text-xs font-semibold line-through">{item.group.name} · {item.subject.name}</p>
                        <p className="mt-1 text-caption">{item.institution.abbreviation ?? item.institution.name}</p>
                        {onDeleteChange ? <Button className="mt-2" size="xs" variant="outline" onClick={() => onDeleteChange(item)}>Reactivar</Button> : null}
                      </article>
                    ))}
                  </div>
                </DroppableScheduleCell>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
