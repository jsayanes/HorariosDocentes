"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ColorPickerField } from "@/presentation/features/catalogs/components/color-picker-field";
import type { AcademicYear, BaseClass, Institution, StudentGroup, Subject, TimeSlot } from "@/domain/schedule/types";
import { baseClassFormSchema, type BaseClassFormValues } from "../schedule-schemas";
import { SCHEDULE_DAYS } from "@/domain/schedule/value-objects/day-of-week";

type Props = { value: BaseClass | null; academicYears: AcademicYear[]; groups: StudentGroup[]; subjects: Subject[]; institutions: Institution[]; timeSlots: TimeSlot[]; onSubmit: (value: BaseClassFormValues) => Promise<boolean>; onCancel: () => void; };
const blank: BaseClassFormValues = { academicYearId: "", dayOfWeek: "monday", timeSlotId: "", groupId: "", color: "", notes: "" };
const slotLabel = (slot: TimeSlot) => `${({ morning: "Mañana", intershift: "Interturno", afternoon: "Tarde", evening: "Nocturno" }[slot.shift])} · ${slot.periodLabel} · ${slot.startTime} a ${slot.endTime}`;

export function BaseClassForm({ value, academicYears, groups, subjects, institutions, timeSlots, onSubmit, onCancel }: Props) {
  const form = useForm<BaseClassFormValues>({ resolver: zodResolver(baseClassFormSchema), defaultValues: blank, mode: "onBlur" });
  useEffect(() => { form.reset(value ? { academicYearId: value.academicYearId, dayOfWeek: value.dayOfWeek, timeSlotId: value.timeSlotId, groupId: value.groupId, color: value.color ?? "", notes: value.notes ?? "" } : { ...blank, academicYearId: academicYears.find((item) => item.active)?.id ?? academicYears[0]?.id ?? "", timeSlotId: timeSlots[0]?.id ?? "", groupId: groups[0]?.id ?? "" }); }, [value, academicYears, groups, timeSlots, form]);
  const selectedGroupId = useWatch({ control: form.control, name: "groupId" });
  const selectedColor = useWatch({ control: form.control, name: "color" });
  const group = groups.find((item) => item.id === selectedGroupId);
  const subject = subjects.find((item) => item.id === group?.subjectId);
  const institution = institutions.find((item) => item.id === group?.institutionId);
  const inheritedFrom = group?.color ? "el grupo" : subject?.color ? "la materia" : institution?.color ? "la institución" : "el sistema";
  return <form className="grid gap-4" onSubmit={form.handleSubmit(async (data) => { if (await onSubmit(data)) form.reset(); })}>
    <div className="grid gap-2"><Label htmlFor="base-year">Año lectivo</Label><select id="base-year" className="min-h-11 rounded-md border bg-background px-3" {...form.register("academicYearId")}><option value="">Seleccionar</option>{academicYears.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><FieldError message={form.formState.errors.academicYearId?.message} /></div>
    <div className="grid gap-2"><Label htmlFor="base-group">Grupo</Label><select id="base-group" className="min-h-11 rounded-md border bg-background px-3" {...form.register("groupId")}><option value="">Seleccionar</option>{groups.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><FieldError message={form.formState.errors.groupId?.message} />{group ? <p className="text-sm text-muted-foreground">Materia: {subject?.name ?? "sin materia"} · Institución: {institution?.name ?? ""}</p> : null}</div>
    <div className="grid gap-2"><Label htmlFor="base-day">Día</Label><select id="base-day" className="min-h-11 rounded-md border bg-background px-3" {...form.register("dayOfWeek")}>{SCHEDULE_DAYS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><FieldError message={form.formState.errors.dayOfWeek?.message} /></div>
    <div className="grid gap-2"><Label htmlFor="base-slot">Franja horaria</Label><select id="base-slot" className="min-h-11 rounded-md border bg-background px-3" {...form.register("timeSlotId")}><option value="">Seleccionar</option>{timeSlots.filter((item) => item.active).sort((first, second) => first.order - second.order).map((item) => <option key={item.id} value={item.id}>{slotLabel(item)}</option>)}</select><FieldError message={form.formState.errors.timeSlotId?.message} /></div>
    <ColorPickerField value={selectedColor ?? ""} onChange={(color) => form.setValue("color", color, { shouldValidate: true })} error={form.formState.errors.color?.message} inheritedFrom={inheritedFrom} />
    <div className="grid gap-2"><Label htmlFor="base-notes">Notas (opcionales)</Label><textarea id="base-notes" className="min-h-24 rounded-md border bg-background p-3" {...form.register("notes")} /><FieldError message={form.formState.errors.notes?.message} /></div>
    <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button><Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Guardando…" : "Guardar clase"}</Button></div>
  </form>;
}
function FieldError({ message }: { message?: string }) { return message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null; }
