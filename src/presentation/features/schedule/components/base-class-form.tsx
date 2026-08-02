"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { AcademicYear, BaseClass, Institution, StudentGroup, Subject, TimeSlot } from "@/domain/schedule/types";
import { SCHEDULE_DAYS } from "@/domain/schedule/value-objects/day-of-week";
import { ColorPickerField } from "@/presentation/features/catalogs/components/color-picker-field";
import { baseClassFormSchema, type BaseClassFormValues } from "../schedule-schemas";

type Props = {
  value: BaseClass | null;
  academicYears: AcademicYear[];
  groups: StudentGroup[];
  subjects: Subject[];
  institutions: Institution[];
  timeSlots: TimeSlot[];
  onSubmit: (value: BaseClassFormValues) => Promise<boolean>;
  onCancel: () => void;
};

const blank: BaseClassFormValues = {
  academicYearId: "",
  dayOfWeek: "monday",
  timeSlotId: "",
  startTime: "08:00",
  endTime: "08:45",
  groupId: "",
  color: "",
  notes: "",
};
const shiftLabels = { morning: "Mañana", intershift: "Interturno", afternoon: "Tarde", evening: "Nocturno" } as const;
const slotLabel = (slot: TimeSlot) => `${shiftLabels[slot.shift]} · ${slot.periodLabel} · ${slot.startTime} a ${slot.endTime}`;

export function BaseClassForm({ value, academicYears, groups, subjects, institutions, timeSlots, onSubmit, onCancel }: Props) {
  const form = useForm<BaseClassFormValues>({ resolver: zodResolver(baseClassFormSchema), defaultValues: blank, mode: "onBlur" });
  useEffect(() => {
    const initialSlot = timeSlots.find((item) => item.id === value?.timeSlotId) ?? timeSlots[0];
    form.reset(value ? {
      academicYearId: value.academicYearId,
      dayOfWeek: value.dayOfWeek,
      timeSlotId: value.timeSlotId,
      startTime: value.startTime ?? initialSlot?.startTime ?? "08:00",
      endTime: value.endTime ?? initialSlot?.endTime ?? "08:45",
      groupId: value.groupId,
      color: value.color ?? "",
      notes: value.notes ?? "",
    } : {
      ...blank,
      academicYearId: academicYears.find((item) => item.active)?.id ?? academicYears[0]?.id ?? "",
      timeSlotId: initialSlot?.id ?? "",
      startTime: initialSlot?.startTime ?? "08:00",
      endTime: initialSlot?.endTime ?? "08:45",
      groupId: groups[0]?.id ?? "",
    });
  }, [value, academicYears, groups, timeSlots, form]);

  const selectedGroupId = useWatch({ control: form.control, name: "groupId" });
  const selectedColor = useWatch({ control: form.control, name: "color" });
  const group = groups.find((item) => item.id === selectedGroupId);
  const subject = subjects.find((item) => item.id === group?.subjectId);
  const institution = institutions.find((item) => item.id === group?.institutionId);
  const inheritedFrom = group?.color ? "el grupo" : subject?.color ? "la materia" : institution?.color ? "la institución" : "el sistema";
  const slotRegistration = form.register("timeSlotId");

  return (
    <form className="grid gap-4" noValidate onSubmit={form.handleSubmit(async (data) => { if (await onSubmit(data)) form.reset(); })}>
      <Field label="Año lectivo" id="base-year" error={form.formState.errors.academicYearId?.message}>
        <select id="base-year" className="min-h-11 rounded-md border bg-background px-3" {...form.register("academicYearId")}>
          <option value="">Seleccionar</option>
          {academicYears.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </Field>
      <Field label="Grupo" id="base-group" error={form.formState.errors.groupId?.message}>
        <select id="base-group" className="min-h-11 rounded-md border bg-background px-3" {...form.register("groupId")}>
          <option value="">Seleccionar</option>
          {groups.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        {group ? <p className="text-sm text-muted-foreground">Materia: {subject?.name ?? "sin materia"} · Institución: {institution?.name ?? ""}</p> : null}
      </Field>
      <Field label="Día" id="base-day" error={form.formState.errors.dayOfWeek?.message}>
        <select id="base-day" className="min-h-11 rounded-md border bg-background px-3" {...form.register("dayOfWeek")}>
          {SCHEDULE_DAYS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </Field>
      <Field label="Franja horaria" id="base-slot" error={form.formState.errors.timeSlotId?.message}>
        <select
          id="base-slot"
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
          {timeSlots.filter((item) => item.active).sort((a, b) => a.order - b.order).map((item) => <option key={item.id} value={item.id}>{slotLabel(item)}</option>)}
        </select>
        <p className="text-xs text-muted-foreground">La franja completa las horas; podés ajustarlas con precisión.</p>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Hora de inicio" id="base-start" error={form.formState.errors.startTime?.message}>
          <input id="base-start" type="time" step="600" className="min-h-11 rounded-md border bg-background px-3" {...form.register("startTime")} />
        </Field>
        <Field label="Hora de finalización" id="base-end" error={form.formState.errors.endTime?.message}>
          <input id="base-end" type="time" step="600" className="min-h-11 rounded-md border bg-background px-3" {...form.register("endTime")} />
        </Field>
      </div>
      <ColorPickerField value={selectedColor ?? ""} onChange={(color) => form.setValue("color", color, { shouldValidate: true })} error={form.formState.errors.color?.message} inheritedFrom={inheritedFrom} />
      <Field label="Notas (opcionales)" id="base-notes" error={form.formState.errors.notes?.message}>
        <textarea id="base-notes" className="min-h-24 rounded-md border bg-background p-3" {...form.register("notes")} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Guardando…" : "Guardar clase"}</Button>
      </div>
    </form>
  );
}

function Field({ label, id, error, children }: { label: string; id: string; error?: string; children: React.ReactNode }) {
  return <div className="grid gap-2"><Label htmlFor={id}>{label}</Label>{children}{error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}</div>;
}
