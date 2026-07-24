import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CanceledClass, EffectiveClass, TimeSlot } from "@/domain/schedule/types";
import { DAYS_OF_WEEK } from "@/domain/schedule/value-objects/day-of-week";

type ScheduleGridProps = {
  classes: EffectiveClass[];
  cancellations?: CanceledClass[];
  timeSlots: TimeSlot[];
  onEdit?: (value: EffectiveClass) => void;
  onCancel?: (value: EffectiveClass) => void;
  onDeleteChange?: (value: EffectiveClass | CanceledClass) => void;
  secondaryActionLabel?: string;
};

const statusLabels = {
  base: "Horario base",
  moved: "Movida esta semana",
  extra: "Clase extraordinaria",
} as const;

export function ScheduleGrid({
  classes,
  cancellations = [],
  timeSlots,
  onEdit,
  onCancel,
  onDeleteChange,
  secondaryActionLabel = "Cancelar",
}: ScheduleGridProps) {
  const sortedSlots = [...timeSlots].filter((slot) => slot.active).sort((a, b) => a.order - b.order);
  return (
    <div className="overflow-x-auto overscroll-x-contain rounded-2xl border bg-background" tabIndex={0} aria-label="Grilla semanal, desplazable horizontalmente">
      <div className="min-w-schedule-board">
        <div className="schedule-board-grid sticky top-0 z-20 border-b bg-card">
          <div className="sticky left-0 z-30 border-r bg-card p-3 text-xs font-semibold text-muted-foreground">Horario</div>
          {DAYS_OF_WEEK.map((day) => <div key={day.value} className="border-r p-3 text-center text-sm font-semibold last:border-r-0">{day.label}</div>)}
        </div>
        {sortedSlots.map((slot) => (
          <div key={slot.id} className="schedule-board-grid border-b last:border-b-0">
            <div className="sticky left-0 z-10 min-h-schedule-cell border-r bg-card p-3">
              <p className="font-mono text-xs font-semibold">{slot.startTime}</p>
              <p className="mt-1 font-mono text-caption text-muted-foreground">{slot.endTime}</p>
              <p className="mt-2 text-caption text-muted-foreground">{slot.name}</p>
            </div>
            {DAYS_OF_WEEK.map((day) => {
              const cellClasses = classes.filter((item) => item.dayOfWeek === day.value && item.timeSlot.id === slot.id);
              const cellCancellations = cancellations.filter((item) => item.baseClass.dayOfWeek === day.value && item.timeSlot.id === slot.id);
              return (
                <div key={day.value} className="min-h-schedule-cell border-r p-2 last:border-r-0">
                  <div className="space-y-2">
                    {cellClasses.map((item) => (
                      <article
                        key={item.id}
                        className="rounded-xl border border-foreground/10 p-3 shadow-sm"
                        style={{ backgroundColor: item.color, color: item.textColor }}
                        aria-label={`${item.group.name}, ${item.subject.name}, ${item.institution.name}. ${statusLabels[item.status]}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold leading-4">{item.group.name}</p>
                          {item.status !== "base" ? <span className="rounded-full border border-current/25 px-1.5 py-0.5 text-caption font-semibold">{item.status === "moved" ? "Movida" : "Extra"}</span> : null}
                        </div>
                        <p className="mt-2 text-xs font-semibold">{item.subject.name}</p>
                        <p className="mt-1 text-caption opacity-90">{item.institution.abbreviation ?? item.institution.name}</p>
                        <p className="mt-1 text-caption opacity-80">{item.location.name} · {slot.startTime}–{slot.endTime}</p>
                        {(onEdit || onCancel || (onDeleteChange && item.status !== "base")) ? (
                          <div className="mt-3 flex flex-wrap gap-1 border-t border-current/20 pt-2">
                            {onEdit ? <Button size="xs" variant="secondary" onClick={() => onEdit(item)}>Mover/editar</Button> : null}
                            {onCancel && item.status !== "extra" ? <Button size="xs" variant="secondary" onClick={() => onCancel(item)}>{secondaryActionLabel}</Button> : null}
                            {onDeleteChange && item.status !== "base" ? <Button size="xs" variant="secondary" onClick={() => onDeleteChange(item)}>Quitar cambio</Button> : null}
                          </div>
                        ) : null}
                      </article>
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
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
