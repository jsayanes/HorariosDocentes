"use client";

import { CalendarDays, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { ScheduleGridSettings } from "@/domain/schedule/types";
import type { DayOfWeek } from "@/domain/schedule/value-objects/day-of-week";

const WEEKEND_DAYS: ReadonlyArray<{ value: DayOfWeek; label: string }> = [
  { value: "saturday", label: "sábado" },
  { value: "sunday", label: "domingo" },
];

type Props = {
  activeDays: ScheduleGridSettings["activeDays"];
  onToggle: (day: DayOfWeek, visible: boolean) => void;
  onReset: () => void;
  disabled?: boolean;
};

export function WeekendVisibilityControl({
  activeDays,
  onToggle,
  onReset,
  disabled = false,
}: Props) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-muted/25 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <CalendarDays aria-hidden="true" className="size-4" />
        </span>
        <div>
          <p className="text-sm font-semibold">Días del fin de semana</p>
          <p className="text-xs text-muted-foreground">
            Las columnas visibles se redistribuyen automáticamente.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {WEEKEND_DAYS.map((day) => (
          <label
            key={day.value}
            className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium shadow-xs has-checked:border-primary has-checked:bg-primary/5"
          >
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={activeDays.includes(day.value)}
              disabled={disabled}
              onChange={(event) => onToggle(day.value, event.target.checked)}
            />
            Mostrar {day.label}
          </label>
        ))}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={disabled || (!activeDays.includes("saturday") && !activeDays.includes("sunday"))}
          onClick={onReset}
        >
          <RotateCcw aria-hidden="true" />
          Ocultar ambos
        </Button>
      </div>
    </div>
  );
}
