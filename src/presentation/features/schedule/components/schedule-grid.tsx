import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Ban, Copy, MoreHorizontal, Pencil, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getAccessibleClassPalette } from "@/domain/schedule/colors";
import type { CanceledClass, EffectiveClass, TimeSlot } from "@/domain/schedule/types";
import { localTimeToMinutes } from "@/domain/schedule/value-objects/local-time";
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
  onDuplicate?: (value: EffectiveClass) => void;
  onResize?: (value: EffectiveClass, edge: "start" | "end", deltaMinutes: number) => void;
  secondaryActionLabel?: string;
  savingScheduleItemIds?: ReadonlySet<string>;
  activeDays?: readonly string[];
  hideUnusedTimeSlots?: boolean;
  readOnly?: boolean;
  fillAvailableHeight?: boolean;
};

const statusLabels = {
  base: "Horario base",
  moved: "Movida esta semana",
  extra: "Clase extraordinaria",
} as const;
const statusBadges = { base: "Base", moved: "Movida", extra: "Extra" } as const;
const shiftLabels = {
  morning: "Mañana",
  intershift: "Interturno",
  afternoon: "Tarde",
  evening: "Nocturno",
} as const;
const PIXELS_PER_MINUTE = 1.5;
const GRID_STEP_MINUTES = 10;
const LABEL_STEP_MINUTES = 30;
const MINIMUM_VISIBLE_RECESS_PX = 8;

function tickLabel(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function minutesFromSlot(slot: Pick<TimeSlot, "startTime" | "endTime">) {
  return {
    start: localTimeToMinutes(slot.startTime),
    end: localTimeToMinutes(slot.endTime),
  };
}

function mergeTimelineSegments(intervals: ReadonlyArray<{ start: number; end: number }>) {
  const merged: Array<{ start: number; end: number }> = [];
  for (const interval of [...intervals].sort((first, second) => first.start - second.start || first.end - second.end)) {
    const previous = merged.at(-1);
    if (previous && interval.start <= previous.end) {
      previous.end = Math.max(previous.end, interval.end);
    } else {
      merged.push({ ...interval });
    }
  }
  return merged;
}

export function ScheduleGrid({
  classes,
  cancellations = [],
  timeSlots,
  onEdit,
  onCancel,
  onDeleteChange,
  onDuplicate,
  onResize,
  secondaryActionLabel = "Cancelar",
  savingScheduleItemIds,
  activeDays = ["monday", "tuesday", "wednesday", "thursday", "friday"],
  hideUnusedTimeSlots = false,
  readOnly = false,
  fillAvailableHeight = false,
}: ScheduleGridProps) {
  const days = DAYS_OF_WEEK.filter((day) => activeDays.includes(day.value));
  const sortedSlots = [...timeSlots]
    .filter((slot) => slot.active)
    .sort((first, second) =>
      first.startTime.localeCompare(second.startTime)
      || first.endTime.localeCompare(second.endTime)
      || first.order - second.order
    );
  const usedTimeSlotIds = new Set([
    ...classes.map((item) => item.timeSlot.id),
    ...cancellations.map((item) => item.timeSlot.id),
  ]);
  const visibleSlots = hideUnusedTimeSlots
    ? sortedSlots.filter((slot) => usedTimeSlotIds.has(slot.id))
    : sortedSlots;
  // Conservamos una franja vacía como zona inicial de inserción cuando aún no hay clases.
  const displaySlots = visibleSlots.length > 0 ? visibleSlots : sortedSlots.slice(0, 1);
  const visibleIntervals = [
    ...classes.map((item) => ({ start: localTimeToMinutes(item.startTime), end: localTimeToMinutes(item.endTime) })),
    ...cancellations.map((item) => minutesFromSlot(item.timeSlot)),
  ];
  const timelineSegments = mergeTimelineSegments(
    visibleIntervals.length > 0
      ? visibleIntervals
      : displaySlots.map((slot) => minutesFromSlot(slot)),
  );
  const compressedOffset = (minutes: number) => {
    let offset = 0;
    for (const segment of timelineSegments) {
      if (minutes <= segment.start) return offset;
      if (minutes < segment.end) return offset + minutes - segment.start;
      offset += segment.end - segment.start;
    }
    return offset;
  };
  const timelineMinutes = timelineSegments.reduce((total, segment) => total + segment.end - segment.start, 0);
  const gridRef = useRef<HTMLDivElement>(null);
  const [expandedPixelsPerMinute, setExpandedPixelsPerMinute] = useState<number | null>(null);
  const pixelsPerMinute = fillAvailableHeight ? expandedPixelsPerMinute ?? PIXELS_PER_MINUTE : PIXELS_PER_MINUTE;

  useEffect(() => {
    if (!fillAvailableHeight || typeof ResizeObserver === "undefined") return;
    const grid = gridRef.current;
    if (!grid || timelineMinutes === 0) return;
    const updateScale = () => {
      const availableTimelineHeight = Math.max(96, grid.clientHeight - 76);
      const next = Math.max(PIXELS_PER_MINUTE, Math.min(3.25, availableTimelineHeight / timelineMinutes));
      setExpandedPixelsPerMinute((current) => Math.abs((current ?? PIXELS_PER_MINUTE) - next) < 0.01 ? current : next);
    };
    const observer = new ResizeObserver(updateScale);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [fillAvailableHeight, timelineMinutes]);

  const timelineHeight = Math.max(96, timelineMinutes * pixelsPerMinute);
  const ticks = timelineSegments.flatMap((segment) => {
    const first = Math.ceil(segment.start / GRID_STEP_MINUTES) * GRID_STEP_MINUTES;
    return Array.from(
      { length: Math.floor((segment.end - first) / GRID_STEP_MINUTES) + 1 },
      (_, index) => first + index * GRID_STEP_MINUTES,
    );
  });
  const boardStyle: CSSProperties & { "--schedule-day-count": string } = {
    "--schedule-day-count": String(days.length),
    minWidth: `${4.5 + days.length * 7.25}rem`,
  };
  const getRecessAfter = (item: EffectiveClass) => {
    const itemEnd = localTimeToMinutes(item.endTime);
    const nextStart = classes
      .filter((candidate) => candidate.dayOfWeek === item.dayOfWeek && candidate.id !== item.id)
      .map((candidate) => localTimeToMinutes(candidate.startTime))
      .filter((candidateStart) => candidateStart >= itemEnd)
      .sort((first, second) => first - second)[0];

    if (nextStart === undefined) return { minutes: 0, inset: 0 };

    const minutes = nextStart - itemEnd;
    if (minutes <= 0) return { minutes: 0, inset: 0 };

    const alreadyVisible = Math.max(0, compressedOffset(nextStart) - compressedOffset(itemEnd)) * pixelsPerMinute;
    return {
      minutes,
      inset: Math.max(0, MINIMUM_VISIBLE_RECESS_PX - alreadyVisible),
    };
  };

  return (
    <div
      ref={gridRef}
      className={fillAvailableHeight ? "h-full overflow-auto overscroll-contain rounded-2xl border bg-background" : "max-h-[calc(100dvh-10rem)] overflow-auto overscroll-contain rounded-2xl border bg-background"}
      tabIndex={0}
      aria-label="Grilla semanal, desplazable horizontalmente"
      data-time-scale="continuous"
      data-fill-available-height={fillAvailableHeight || undefined}
    >
      <div className="min-w-schedule-board w-full" style={boardStyle}>
        <div className="schedule-board-grid sticky top-0 z-40 border-b bg-card">
          <div className="sticky left-0 z-50 border-r bg-card p-3 text-xs font-semibold text-muted-foreground">Horario</div>
          {days.map((day) => <div key={day.value} className="border-r px-2 py-2 text-center text-xs font-semibold last:border-r-0 sm:text-sm">{day.label}</div>)}
        </div>

        <div className="schedule-board-grid relative" style={{ height: timelineHeight }}>
          <div className="sticky left-0 z-30 border-r bg-card">
            <div className="sr-only">
              {displaySlots.map((slot) => <span key={slot.id}><span>{shiftLabels[slot.shift]} · {slot.periodLabel}</span><span>{slot.startTime}–{slot.endTime}</span></span>)}
            </div>
            {ticks.map((minutes) => (
              <span
                key={minutes}
                className="absolute inset-x-0 -translate-y-1/2 px-2 text-right font-mono text-[0.625rem] text-muted-foreground"
                style={{ top: compressedOffset(minutes) * pixelsPerMinute }}
              >
                {minutes % LABEL_STEP_MINUTES === 0 ? tickLabel(minutes) : null}
              </span>
            ))}
          </div>

          {days.map((day) => (
            <div
              key={day.value}
              className="relative border-r last:border-r-0"
            >
              {displaySlots.map((slot) => {
                const slotMinutes = minutesFromSlot(slot);
                const cellClasses = classes.filter((item) => item.dayOfWeek === day.value && item.timeSlot.id === slot.id);
                const cellCancellations = cancellations.filter((item) => item.baseClass.dayOfWeek === day.value && item.timeSlot.id === slot.id);
                const cellIntervals = [
                  ...cellClasses.map((item) => ({ start: localTimeToMinutes(item.startTime), end: localTimeToMinutes(item.endTime) })),
                  ...cellCancellations.map((item) => minutesFromSlot(item.timeSlot)),
                ];
                const cellStart = cellIntervals.length > 0
                  ? Math.min(...cellIntervals.map((interval) => interval.start))
                  : slotMinutes.start;
                const cellEnd = cellIntervals.length > 0
                  ? Math.max(...cellIntervals.map((interval) => interval.end))
                  : slotMinutes.end;
                return (
                  <DroppableScheduleCell
                    key={slot.id}
                    dayOfWeek={day.value}
                    dayLabel={day.label}
                    timeSlot={slot}
                    className="pointer-events-none inset-x-0 rounded-sm border-y border-transparent p-1 data-[drop-active=true]:bg-primary/10"
                    style={{
                      top: compressedOffset(cellStart) * pixelsPerMinute,
                      height: Math.max(24, (compressedOffset(cellEnd) - compressedOffset(cellStart)) * pixelsPerMinute),
                      backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${GRID_STEP_MINUTES * pixelsPerMinute - 1}px, color-mix(in srgb, var(--border) 75%, transparent) ${GRID_STEP_MINUTES * pixelsPerMinute - 1}px, color-mix(in srgb, var(--border) 75%, transparent) ${GRID_STEP_MINUTES * pixelsPerMinute}px)`,
                    }}
                  >
                    {cellClasses.map((item) => {
                      const itemStart = localTimeToMinutes(item.startTime);
                      const itemEnd = localTimeToMinutes(item.endTime);
                      const recessAfter = getRecessAfter(item);
                      const compact = itemEnd - itemStart <= 60;
                      const showStatusBadge = item.status !== "base";
                      const palette = getAccessibleClassPalette(item.color);
                      return (
                        <DraggableScheduleCard
                          key={item.id}
                          value={item}
                          className="schedule-card group/schedule-card pointer-events-auto absolute inset-x-1 z-10 overflow-hidden rounded-xl border px-2 py-2 shadow-sm ring-1 ring-black/5 transition-[box-shadow,transform] hover:z-20 hover:shadow-md focus-within:z-20 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1"
                          style={{
                            top: (compressedOffset(itemStart) - compressedOffset(cellStart)) * pixelsPerMinute,
                            minHeight: 58,
                            height: Math.max(58, (compressedOffset(itemEnd) - compressedOffset(itemStart)) * pixelsPerMinute - recessAfter.inset),
                            backgroundColor: palette.surface,
                            borderColor: "rgba(0, 0, 0, 0.38)",
                            boxShadow: `inset 4px 0 0 ${palette.accent}`,
                            color: palette.foreground,
                          }}
                          density={compact ? "compact" : "regular"}
                          recessAfterMinutes={recessAfter.minutes}
                          label={`${item.group.name}, ${item.subject.name}, ${item.institution.name}. ${statusLabels[item.status]}`}
                          saving={Boolean(savingScheduleItemIds?.has(item.baseClassId ?? item.sourceId))}
                          disabled={readOnly}
                          onResizeStart={onResize ? (delta) => onResize(item, "start", delta) : undefined}
                          onResizeEnd={onResize ? (delta) => onResize(item, "end", delta) : undefined}
                        >
                          {showStatusBadge ? <span className="absolute left-2 top-1 rounded-full border px-1.5 py-0.5 text-caption font-semibold leading-none" style={{ backgroundColor: palette.accent, borderColor: palette.accent, color: palette.accentText }}>{statusBadges[item.status]}</span> : null}
                          {compact ? (
                            <div className={`absolute inset-x-2 min-w-0 ${showStatusBadge ? "bottom-1" : "top-2"}`}>
                              <p className="flex min-w-0 items-baseline gap-1 truncate text-caption font-bold leading-tight">
                                <span className="truncate break-words" title={item.group.name}>{item.group.name}</span>
                                <span aria-hidden="true">·</span>
                                <span className="truncate break-words" title={item.subject.name}>{item.subject.name}</span>
                              </p>
                              <p className="flex min-w-0 items-baseline gap-1 truncate text-caption leading-tight" style={{ color: palette.mutedForeground }}>
                                <span className="truncate break-words" title={item.institution.name}>{item.institution.abbreviation ?? item.institution.name}</span>
                                <span aria-hidden="true">·</span>
                                <span className="shrink-0 font-mono font-semibold">{item.startTime}–{item.endTime}</span>
                              </p>
                            </div>
                          ) : (
                            <div className={showStatusBadge ? "pt-7" : "pt-2"}>
                              <p className="line-clamp-2 break-words text-caption font-bold leading-tight" title={item.group.name}>{item.group.name}</p>
                              <p className="line-clamp-2 break-words text-xs font-semibold leading-tight" title={item.subject.name}>{item.subject.name}</p>
                              <p className="mt-1 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 text-caption leading-tight" style={{ color: palette.mutedForeground }}>
                                <span className="min-w-0 truncate break-words" title={item.institution.name}>{item.institution.abbreviation ?? item.institution.name}</span>
                                <span className="shrink-0 font-mono font-semibold">{item.startTime}–{item.endTime}</span>
                              </p>
                            </div>
                          )}
                          {(onEdit || onDuplicate || onCancel || (onDeleteChange && item.status !== "base")) ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  size="icon"
                                  className="schedule-card-control absolute right-10 top-1 z-20 size-8 border border-slate-900/10 bg-white/95 text-slate-700 shadow-sm hover:bg-white"
                                  variant="ghost"
                                  aria-label={`Acciones de ${item.subject.name}`}
                                  title={`Editar, duplicar o ${secondaryActionLabel.toLocaleLowerCase("es")} ${item.subject.name}`}
                                >
                                  <MoreHorizontal aria-hidden="true" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-56">
                                <DropdownMenuLabel>{item.group.name} · {item.subject.name}</DropdownMenuLabel>
                                {onEdit ? <DropdownMenuItem onSelect={() => onEdit(item)}><Pencil aria-hidden="true" />Mover/editar</DropdownMenuItem> : null}
                                {onDuplicate ? <DropdownMenuItem onSelect={() => onDuplicate(item)}><Copy aria-hidden="true" />Duplicar</DropdownMenuItem> : null}
                                {(onCancel && item.status !== "extra") || (onDeleteChange && item.status !== "base") ? <DropdownMenuSeparator /> : null}
                                {onCancel && item.status !== "extra" ? <DropdownMenuItem variant="destructive" onSelect={() => onCancel(item)}>{secondaryActionLabel === "Eliminar" ? <Trash2 aria-hidden="true" /> : <Ban aria-hidden="true" />}{secondaryActionLabel}</DropdownMenuItem> : null}
                                {onDeleteChange && item.status !== "base" ? <DropdownMenuItem variant="destructive" onSelect={() => onDeleteChange(item)}><Trash2 aria-hidden="true" />Quitar cambio</DropdownMenuItem> : null}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : null}
                        </DraggableScheduleCard>
                      );
                    })}
                    {cellCancellations.map((item) => (
                      <article key={item.id} className="pointer-events-auto absolute inset-x-1 z-10 rounded-xl border border-dashed bg-muted/90 p-2 text-muted-foreground shadow-sm">
                        <Badge variant="outline">Cancelada esta semana</Badge>
                        <p className="mt-1 text-xs font-semibold line-through">{item.group.name} · {item.subject.name}</p>
                        <p className="text-caption">{item.institution.abbreviation ?? item.institution.name}</p>
                        {onDeleteChange ? <Button className="mt-1" size="xs" variant="outline" onClick={() => onDeleteChange(item)}>Reactivar</Button> : null}
                      </article>
                    ))}
                  </DroppableScheduleCell>
                );
              })}
            </div>
          ))}
        </div>

        <div className="border-t bg-muted/35 px-3 py-2 text-xs text-muted-foreground">
          Las líneas marcan intervalos de 10 minutos; las etiquetas principales se muestran cada 30 minutos. Las tarjetas usan su hora exacta y se ajustan en pasos de 10 minutos.
        </div>
      </div>
    </div>
  );
}
