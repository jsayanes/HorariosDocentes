"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { EffectiveClass, TimeSlot, WeeklyMove } from "@/domain/schedule/types";
import { SCHEDULE_DAYS } from "@/domain/schedule/value-objects/day-of-week";
import { weeklyMoveFormSchema, type WeeklyMoveFormValues } from "../schedule-schemas";

export function WeeklyMoveForm({ value, existing, timeSlots, onSubmit, onCancel }: { value: EffectiveClass; existing?: WeeklyMove; timeSlots: TimeSlot[]; onSubmit: (data: WeeklyMoveFormValues) => Promise<boolean>; onCancel: () => void }) {
  const form = useForm<WeeklyMoveFormValues>({ resolver: zodResolver(weeklyMoveFormSchema), defaultValues: { dayOfWeek: value.dayOfWeek, timeSlotId: value.timeSlot.id, notes: "" }, mode: "onBlur" });
  useEffect(() => form.reset({ dayOfWeek: existing?.targetDayOfWeek ?? value.dayOfWeek, timeSlotId: existing?.targetTimeSlotId ?? value.timeSlot.id, notes: existing?.notes ?? "" }), [existing, value, form]);
  return <form className="grid gap-4" onSubmit={form.handleSubmit(async (data) => { await onSubmit(data); })}>
    <div className="rounded-lg border bg-muted/40 p-3 text-sm"><p className="font-semibold">{value.group.name} · {value.subject.name}</p><p className="text-muted-foreground">Origen: {value.dayOfWeek} · {value.timeSlot.startTime}–{value.timeSlot.endTime}</p></div>
    <div className="grid gap-2"><Label htmlFor="move-day">Día de destino</Label><select id="move-day" className="min-h-11 rounded-md border bg-background px-3" {...form.register("dayOfWeek")}><option value="">Seleccionar</option>{SCHEDULE_DAYS.map((day) => <option key={day.value} value={day.value}>{day.label}</option>)}</select>{form.formState.errors.dayOfWeek ? <p role="alert" className="text-sm text-destructive">{form.formState.errors.dayOfWeek.message}</p> : null}</div>
    <div className="grid gap-2"><Label htmlFor="move-slot">Franja de destino</Label><select id="move-slot" className="min-h-11 rounded-md border bg-background px-3" {...form.register("timeSlotId")}><option value="">Seleccionar</option>{timeSlots.filter((slot) => slot.active).sort((a, b) => a.order - b.order).map((slot) => <option key={slot.id} value={slot.id}>{({ morning: "Mañana", intershift: "Interturno", afternoon: "Tarde", evening: "Nocturno" }[slot.shift])} · {slot.periodLabel} · {slot.startTime} a {slot.endTime}</option>)}</select>{form.formState.errors.timeSlotId ? <p role="alert" className="text-sm text-destructive">{form.formState.errors.timeSlotId.message}</p> : null}</div>
    <div className="grid gap-2"><Label htmlFor="move-notes">Notas (opcionales)</Label><textarea id="move-notes" className="min-h-24 rounded-md border bg-background p-3" {...form.register("notes")} /></div>
    <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button><Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Guardando…" : "Guardar movimiento"}</Button></div>
  </form>;
}
