"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { EffectiveClass, WeeklyCancellation } from "@/domain/schedule/types";
import { weeklyCancellationFormSchema, type WeeklyCancellationFormValues } from "../schedule-schemas";

export function WeeklyCancellationForm({ value, existing, onSubmit, onCancel }: { value: EffectiveClass; existing?: WeeklyCancellation; onSubmit: (data: WeeklyCancellationFormValues) => Promise<boolean>; onCancel: () => void }) {
  const form = useForm<WeeklyCancellationFormValues>({ resolver: zodResolver(weeklyCancellationFormSchema), defaultValues: { notes: "" }, mode: "onBlur" });
  useEffect(() => form.reset({ notes: existing?.notes ?? "" }), [existing, form]);
  return <form className="grid gap-4" onSubmit={form.handleSubmit(async (data) => { await onSubmit(data); })}>
    <div className="rounded-lg border bg-muted/40 p-3 text-sm"><p className="font-semibold">{value.group.name} · {value.subject.name}</p><p className="text-muted-foreground">{value.institution.name} · {value.dayOfWeek} · {value.timeSlot.startTime}–{value.timeSlot.endTime}</p><p className="mt-2 text-muted-foreground">La clase se cancelará únicamente durante la semana seleccionada.</p></div>
    <div className="grid gap-2"><Label htmlFor="cancel-notes">Notas (opcionales)</Label><textarea id="cancel-notes" className="min-h-24 rounded-md border bg-background p-3" {...form.register("notes")} />{form.formState.errors.notes ? <p role="alert" className="text-sm text-destructive">{form.formState.errors.notes.message}</p> : null}</div>
    <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button><Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Guardando…" : "Guardar cancelación"}</Button></div>
  </form>;
}
