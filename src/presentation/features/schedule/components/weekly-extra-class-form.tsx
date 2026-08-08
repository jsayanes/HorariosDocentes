"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { Institution, Location, StudentGroup, Subject, TimeSlot, WeeklyExtraClass } from "@/domain/schedule/types";
import { SCHEDULE_DAYS } from "@/domain/schedule/value-objects/day-of-week";
import { ColorPickerField } from "@/presentation/features/catalogs/components/color-picker-field";
import { QuickRelatedCatalogCreate, type QuickCatalogCreated } from "@/presentation/features/catalogs/components/quick-related-catalog-create";
import { weeklyExtraClassFormSchema, type WeeklyExtraClassFormValues } from "../schedule-schemas";

const shiftLabels = { morning: "Mañana", intershift: "Interturno", afternoon: "Tarde", evening: "Nocturno" } as const;

export function WeeklyExtraClassForm({ value, groups, subjects, institutions, locations = [], timeSlots, onSubmit, onCancel, onCatalogChanged }: { value?: WeeklyExtraClass; groups: StudentGroup[]; subjects: Subject[]; institutions: Institution[]; locations?: Location[]; timeSlots: TimeSlot[]; onSubmit: (data: WeeklyExtraClassFormValues) => Promise<boolean>; onCancel: () => void; onCatalogChanged?: () => Promise<void | boolean> }) {
  const initialSlot = timeSlots[0];
  const initializedTarget = useRef<string | null | undefined>(undefined);
  const form = useForm<WeeklyExtraClassFormValues>({
    resolver: zodResolver(weeklyExtraClassFormSchema),
    defaultValues: {
      dayOfWeek: "monday",
      timeSlotId: "",
      startTime: initialSlot?.startTime ?? "08:00",
      endTime: initialSlot?.endTime ?? "08:45",
      groupId: "",
      subjectId: "",
      institutionId: "",
      color: "",
      notes: "",
      splitMode: "single", splitMinutes: 45, breakMinutes: 10,
    },
    mode: "onBlur",
  });
  useEffect(() => {
    const targetId = value?.id ?? null;
    if (initializedTarget.current === targetId) return;
    const slot = timeSlots.find((item) => item.id === value?.timeSlotId) ?? timeSlots[0];
    form.reset(value ? {
      dayOfWeek: value.dayOfWeek,
      timeSlotId: value.timeSlotId,
      startTime: value.startTime ?? slot?.startTime ?? "08:00",
      endTime: value.endTime ?? slot?.endTime ?? "08:45",
      groupId: value.groupId,
      subjectId: value.subjectId,
      institutionId: value.institutionId,
      color: value.color ?? "",
      notes: value.notes ?? "",
      splitMode: "single", splitMinutes: 45, breakMinutes: 10,
    } : {
      dayOfWeek: "monday",
      timeSlotId: slot?.id ?? "",
      startTime: slot?.startTime ?? "08:00",
      endTime: slot?.endTime ?? "08:45",
      groupId: groups[0]?.id ?? "",
      subjectId: subjects[0]?.id ?? "",
      institutionId: institutions[0]?.id ?? "",
      color: "",
      notes: "",
      splitMode: "single", splitMinutes: 45, breakMinutes: 10,
    });
    initializedTarget.current = targetId;
  }, [value, groups, subjects, institutions, timeSlots, form]);

  const groupId = useWatch({ control: form.control, name: "groupId" });
  const subjectId = useWatch({ control: form.control, name: "subjectId" });
  const institutionId = useWatch({ control: form.control, name: "institutionId" });
  const color = useWatch({ control: form.control, name: "color" });
  const group = groups.find((item) => item.id === groupId);
  const subject = subjects.find((item) => item.id === subjectId);
  const institution = institutions.find((item) => item.id === institutionId);
  const slotRegistration = form.register("timeSlotId");
  const splitMode = useWatch({ control: form.control, name: "splitMode" });
  const error = (key: keyof WeeklyExtraClassFormValues) => form.formState.errors[key]?.message;

  function selectCreated(created: QuickCatalogCreated) {
    if (created.kind === "group") form.setValue("groupId", created.id as WeeklyExtraClassFormValues["groupId"], { shouldDirty: true, shouldValidate: true });
    if (created.kind === "subject") form.setValue("subjectId", created.id as WeeklyExtraClassFormValues["subjectId"], { shouldDirty: true, shouldValidate: true });
    if (created.kind === "institution") form.setValue("institutionId", created.id as WeeklyExtraClassFormValues["institutionId"], { shouldDirty: true, shouldValidate: true });
    if (created.kind === "timeSlot") {
      form.setValue("timeSlotId", created.id as WeeklyExtraClassFormValues["timeSlotId"], { shouldDirty: true, shouldValidate: true });
      if (created.startTime) form.setValue("startTime", created.startTime as WeeklyExtraClassFormValues["startTime"], { shouldValidate: true });
      if (created.endTime) form.setValue("endTime", created.endTime as WeeklyExtraClassFormValues["endTime"], { shouldValidate: true });
    }
  }

  return (
    <form className="grid gap-4" noValidate onSubmit={form.handleSubmit(async (data) => { await onSubmit(data); })}>
      <p className="text-sm text-muted-foreground">Esta clase existirá solo en la semana seleccionada.</p>
      <Select label="Día" id="extra-day" error={error("dayOfWeek")} registration={form.register("dayOfWeek")}>
        {SCHEDULE_DAYS.map((day) => <option key={day.value} value={day.value}>{day.label}</option>)}
      </Select>
      <Field label="Franja" id="extra-slot" error={error("timeSlotId")}>
        <select
          id="extra-slot"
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
          {timeSlots.filter((item) => item.active).sort((a, b) => a.order - b.order).map((item) => <option key={item.id} value={item.id}>{shiftLabels[item.shift]} · {item.periodLabel} · {item.startTime} a {item.endTime}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Hora de inicio" id="extra-start" error={error("startTime")}>
          <input id="extra-start" type="time" step="600" className="min-h-11 rounded-md border bg-background px-3" {...form.register("startTime")} />
        </Field>
        <Field label="Hora de finalización" id="extra-end" error={error("endTime")}>
          <input id="extra-end" type="time" step="600" className="min-h-11 rounded-md border bg-background px-3" {...form.register("endTime")} />
        </Field>
      </div>
      <section className="grid gap-3 rounded-xl border border-dashed bg-muted/30 p-3" aria-label="División de la clase">
        <Field label="División de la clase" id="extra-split-mode" error={error("splitMode")}><select id="extra-split-mode" className="min-h-11 rounded-md border bg-background px-3" {...form.register("splitMode")}><option value="single">Una tarjeta única</option><option value="fixed">Dividir cada 40 minutos</option><option value="custom">División personalizada (inicio y final)</option><option value="breaks">Dividir con recreos intermedios</option></select></Field>
        {splitMode === "fixed" || splitMode === "custom" ? <Field label="Duración del bloque (minutos)" id="extra-split-minutes" error={error("splitMinutes")}><input id="extra-split-minutes" type="number" min="1" max="480" className="min-h-11 rounded-md border bg-background px-3" {...form.register("splitMinutes", { valueAsNumber: true })} /></Field> : null}
        {splitMode === "breaks" ? <div className="grid grid-cols-2 gap-3"><Field label="Duración del bloque (minutos)" id="extra-break-block" error={error("splitMinutes")}><input id="extra-break-block" type="number" min="1" max="480" className="min-h-11 rounded-md border bg-background px-3" {...form.register("splitMinutes", { valueAsNumber: true })} /></Field><Field label="Recreo intermedio (minutos)" id="extra-break-minutes" error={error("breakMinutes")}><input id="extra-break-minutes" type="number" min="0" max="480" className="min-h-11 rounded-md border bg-background px-3" {...form.register("breakMinutes", { valueAsNumber: true })} /></Field></div> : null}
      </section>
      <Select label="Grupo" id="extra-group" error={error("groupId")} registration={form.register("groupId")}>{groups.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select>
      <Select label="Materia" id="extra-subject" error={error("subjectId")} registration={form.register("subjectId")}>{subjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select>
      <Select label="Institución" id="extra-institution" error={error("institutionId")} registration={form.register("institutionId")}>{institutions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</Select>
      <QuickRelatedCatalogCreate kinds={["institution", "subject", "group", "timeSlot"]} locations={locations} institutions={institutions} subjects={subjects} timeSlots={timeSlots} onCatalogChanged={onCatalogChanged} onCreated={selectCreated} />
      <ColorPickerField value={color ?? ""} onChange={(next) => form.setValue("color", next, { shouldValidate: true })} error={error("color")} inheritedFrom={group?.color ? "el grupo" : subject?.color ? "la materia" : institution?.color ? "la institución" : "el sistema"} />
      <Field label="Notas" id="extra-notes">
        <textarea id="extra-notes" className="min-h-24 rounded-md border bg-background p-3" {...form.register("notes")} />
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

function Select({ label, id, error, registration, children }: { label: string; id: string; error?: string; registration: ReturnType<ReturnType<typeof useForm>["register"]>; children: React.ReactNode }) {
  return <Field label={label} id={id} error={error}><select id={id} className="min-h-11 rounded-md border bg-background px-3" {...registration}>{children}</select></Field>;
}
