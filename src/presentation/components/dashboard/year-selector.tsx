"use client";

import { CalendarRange } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UI_CONFIG } from "@/config/constants";

export function YearSelector() {
  return (
    <div className="flex min-h-11 items-center gap-2 rounded-xl border bg-card px-3 shadow-sm">
      <CalendarRange
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <span className="hidden text-sm text-muted-foreground sm:inline">
        Año lectivo
      </span>
      <Select defaultValue={UI_CONFIG.defaultAcademicYear}>
        <SelectTrigger
          className="h-11 min-w-24 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0"
          aria-label="Seleccionar año lectivo"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {UI_CONFIG.supportedAcademicYears.map((year) => (
            <SelectItem key={year} value={year}>
              {year}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
