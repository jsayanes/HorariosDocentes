"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { EffectiveClass, TimeSlot, WeeklyMove } from "@/domain/schedule/types";
import { SCHEDULE_DAYS } from "@/domain/schedule/value-objects/day-of-week";
import { weeklyMoveFormSchema, type WeeklyMoveFormValues } from "../schedule-schemas";

const shiftLabels = { morning: "Mañana", intershift: "Interturno", afternoon: "Tarde", evening: "Nocturno" } as const;

export function WeeklyMoveForm({ value, existing, timeSlots, onSubmit, onCancel }: { value: EffectiveClass; existing?: WeeklyMove; timeSlots: TimeSlot[]; onSubmit: (data: WeeklyMoveFormValues) => Promise<boolean>; onCancel: () => void }) {
  const form = useForm<WeeklyMoveFormValues>({
    resolver: zodResolver(weeklyMoveFormSchema),
    defaultValues: { dayOfWeek: value.dayOfWeek, timeSlotId: value.timeSlot.id, startTime: value.startTime, endTime: value.endTime, notes: "" },
    mode: "onBlur",
  });
  useEffect(() => form.reset({
    dayOfWeek: existing?.targetDayOfWeek ?? value.dayOfWeek,
    timeSlotId: existing?.targetTimeSlotId ?? value.timeSlot.id,
    startTime: existing?.targetStartTime ?? value.startTime,
    endTime: existing?.targetEndTime ?? value.endTime,
    notes: existing?.notes ?? "",
  }), [existing, value, form]);
  const slotRegistration = form.register("timeSlotId");

  return (
    <form className="grid gap-4" noValidate onSubmit={form.handleSubmit(async (data) => { await onSubmit(data); })}>
      <div className="rounded-lg border bg-muted/40 p-3 text-sm">
        <p className="font-semibold">{value.group.name} · {value.subject.name}</p>
        <p className="text-muted-foreground">Origen: {value.dayOfWeek} · {value.startTime}–{value.endTime}</p>
      </div>
      <Field label="Día de destino" id="move-day" error={form.formState.errors.dayOfWeek?.message}>
        <select id="move-day" className="min-h-11 rounded-md border bg-background px-3" {...form.register("dayOfWeek")}>
          <option value="">Seleccionar</option>
          {SCHEDULE_DAYS.map((day) => <option key={day.value} value={day.value}>{day.label}</option>)}
        </select>
      </Field>
      <Field label="Franja de destino" id="move-slot" error={form.formState.errors.timeSlotId?.message}>
        <select
          id="move-slot"
          className="min-h-11 rounded-md border bg-background px-3"
          {...slotRegistration}
          onChange={(event) => {
            void slotRegistration.onChange(event);
            const slot = timeSlots.find((item) => item.id === event.target.value);
            if (slot) {
              form.setValue("startTime", slot.startTime, { shouldValidate: true });
              form.setValue("endTime", slot.endTime, { shouldValidate: true });
            }
          }}
        >
          <option value="">Seleccionar</option>
          {timeSlots.filter((slot) => slot.active).sort((a, b) => a.order - b.order).map((slot) => <option key={slot.id} value={slot.id}>{shiftLabels[slot.shift]} · {slot.periodLabel} · {slot.startTime} a {slot.endTime}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Hora de inicio" id="move-start" error={form.formState.errors.startTime?.message}>
          <input id="move-start" type="time" step="600" className="min-h-11 rounded-md border bg-background px-3" {...form.register("startTime")} />
        </Field>
        <Field label="Hora de finalización" id="move-end" error={form.formState.errors.endTime?.message}>
          <input id="move-end" type="time" step="600" className="min-h-11 rounded-md border bg-background px-3" {...form.register("endTime")} />
        </Field>
      </div>
      <Field label="Notas (opcionales)" id="move-notes">
        <textarea id="move-notes" className="min-h-24 rounded-md border bg-background p-3" {...form.register("notes")} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Guardando…" : "Guardar movimiento"}</Button>
      </div>
    </form>
  );
}

function Field({ label, id, error, children }: { label: string; id: string; error?: string; children: React.ReactNode }) {
  return <div className="grid gap-2"><Label htmlFor={id}>{label}</Label>{children}{error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}</div>;
}
