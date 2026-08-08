"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { scheduleApplication } from "@/config/prototype-composition";
import type { AcademicYear, BaseClass, Institution, Location, StudentGroup, Subject, TimeSlot } from "@/domain/schedule/types";
import { SCHEDULE_DAYS } from "@/domain/schedule/value-objects/day-of-week";
import { ColorPickerField } from "@/presentation/features/catalogs/components/color-picker-field";
import { baseClassFormSchema, type BaseClassFormValues } from "../schedule-schemas";

type Props = {
  value: BaseClass | null;
  academicYears: AcademicYear[];
  groups: StudentGroup[];
  subjects: Subject[];
  institutions: Institution[];
  locations?: Location[];
  timeSlots: TimeSlot[];
  onSubmit: (value: BaseClassFormValues) => Promise<boolean>;
  onCancel: () => void;
  onCatalogChanged?: () => Promise<void | boolean>;
};

type QuickCreateKind = "institution" | "subject" | "group";

const blank: BaseClassFormValues = {
  academicYearId: "",
  dayOfWeek: "monday",
  timeSlotId: "",
  startTime: "08:00",
  endTime: "08:45",
  groupId: "",
  color: "",
  notes: "",
  splitMode: "single", splitMinutes: 45, breakMinutes: 10,
};
const shiftLabels = { morning: "Mañana", intershift: "Interturno", afternoon: "Tarde", evening: "Nocturno" } as const;
const slotLabel = (slot: TimeSlot) => `${shiftLabels[slot.shift]} · ${slot.periodLabel} · ${slot.startTime} a ${slot.endTime}`;

export function BaseClassForm({
  value,
  academicYears,
  groups,
  subjects,
  institutions,
  locations = [],
  timeSlots,
  onSubmit,
  onCancel,
  onCatalogChanged,
}: Props) {
  const form = useForm<BaseClassFormValues>({ resolver: zodResolver(baseClassFormSchema), defaultValues: blank, mode: "onBlur" });
  const initializedTarget = useRef<string | null | undefined>(undefined);
  const [quickCreate, setQuickCreate] = useState<QuickCreateKind | null>(null);
  const [quickName, setQuickName] = useState("");
  const [quickLocationName, setQuickLocationName] = useState("");
  const [quickInstitutionId, setQuickInstitutionId] = useState("");
  const [quickSubjectId, setQuickSubjectId] = useState("");
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickSaving, setQuickSaving] = useState(false);

  useEffect(() => {
    const targetId = value?.id ?? null;
    if (initializedTarget.current === targetId) return;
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
    initializedTarget.current = targetId;
  }, [value, academicYears, groups, timeSlots, form]);

  const selectedGroupId = useWatch({ control: form.control, name: "groupId" });
  const selectedColor = useWatch({ control: form.control, name: "color" });
  const group = groups.find((item) => item.id === selectedGroupId);
  const subject = subjects.find((item) => item.id === group?.subjectId);
  const institution = institutions.find((item) => item.id === group?.institutionId);
  const inheritedFrom = group?.color ? "el grupo" : subject?.color ? "la materia" : institution?.color ? "la institución" : "el sistema";
  const slotRegistration = form.register("timeSlotId");
  const splitMode = useWatch({ control: form.control, name: "splitMode" });

  function openQuickCreate(kind: QuickCreateKind) {
    const selectedGroup = groups.find((item) => item.id === form.getValues("groupId"));
    const selectedInstitution = institutions.find((item) => item.id === selectedGroup?.institutionId);
    const selectedLocation = locations.find((item) => item.id === selectedInstitution?.locationId);
    setQuickCreate(kind);
    setQuickName("");
    setQuickLocationName(selectedLocation?.name ?? locations[0]?.name ?? "");
    setQuickInstitutionId(selectedInstitution?.id ?? (quickInstitutionId || institutions[0]?.id || ""));
    setQuickSubjectId(selectedGroup?.subjectId ?? (quickSubjectId || subjects[0]?.id || ""));
    setQuickError(null);
  }

  async function refreshCatalogs() {
    if (onCatalogChanged) await onCatalogChanged();
  }

  async function saveQuickCreate() {
    const name = quickName.trim();
    if (!name) {
      setQuickError("Ingresá un nombre para continuar.");
      return;
    }
    setQuickSaving(true);
    setQuickError(null);
    try {
      const now = scheduleApplication.nowIso();
      if (quickCreate === "institution") {
        const locationName = quickLocationName.trim();
        if (!locationName) {
          setQuickError("Ingresá la localidad de la institución.");
          return;
        }
        const normalizedLocation = locationName.toLocaleLowerCase("es");
        const existingLocation = locations.find((item) => item.name.trim().toLocaleLowerCase("es") === normalizedLocation);
        const location: Location = existingLocation ?? {
          id: scheduleApplication.generateId<Location["id"]>(),
          name: locationName,
          createdAt: now,
          updatedAt: now,
        };
        if (!existingLocation) {
          const locationResult = await scheduleApplication.saveLocation(location);
          if (!locationResult.ok) {
            setQuickError(locationResult.error.message);
            return;
          }
        }
        const institution: Institution = {
          id: scheduleApplication.generateId<Institution["id"]>(),
          name,
          locationId: location.id,
          createdAt: now,
          updatedAt: now,
        };
        const result = await scheduleApplication.saveInstitution(institution);
        if (!result.ok) {
          setQuickError(result.error.message);
          return;
        }
        await refreshCatalogs();
        setQuickInstitutionId(institution.id);
        form.setValue("groupId", "", { shouldDirty: true, shouldValidate: true });
        setQuickCreate(null);
        return;
      }

      if (quickCreate === "subject") {
        const subject: Subject = {
          id: scheduleApplication.generateId<Subject["id"]>(),
          name,
          createdAt: now,
          updatedAt: now,
        };
        const result = await scheduleApplication.saveSubject(subject);
        if (!result.ok) {
          setQuickError(result.error.message);
          return;
        }
        await refreshCatalogs();
        setQuickSubjectId(subject.id);
        setQuickCreate(null);
        return;
      }

      if (!quickInstitutionId || !quickSubjectId) {
        setQuickError("Seleccioná una institución y una materia para crear el grupo.");
        return;
      }
      const studentGroup: StudentGroup = {
        id: scheduleApplication.generateId<StudentGroup["id"]>(),
        name,
        institutionId: quickInstitutionId as StudentGroup["institutionId"],
        subjectId: quickSubjectId as StudentGroup["subjectId"],
        active: true,
        createdAt: now,
        updatedAt: now,
      };
      const result = await scheduleApplication.saveGroup(studentGroup);
      if (!result.ok) {
        setQuickError(result.error.message);
        return;
      }
      await refreshCatalogs();
      form.setValue("groupId", studentGroup.id, { shouldDirty: true, shouldValidate: true });
      setQuickCreate(null);
    } finally {
      setQuickSaving(false);
    }
  }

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
      <section aria-label="Alta rápida de datos relacionados" className="rounded-xl border border-dashed bg-muted/35 p-3">
        <p className="text-sm font-medium">¿Falta algún dato?</p>
        <p className="mt-1 text-xs text-muted-foreground">Crealo aquí y seguí armando la clase sin salir de este formulario.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => openQuickCreate("institution")}><Plus aria-hidden="true" />Nueva institución</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => openQuickCreate("subject")}><Plus aria-hidden="true" />Nueva materia</Button>
          <Button type="button" variant="outline" size="sm" onClick={() => openQuickCreate("group")}><Plus aria-hidden="true" />Nuevo grupo</Button>
        </div>
        {quickCreate ? <QuickCreatePanel
          kind={quickCreate}
          name={quickName}
          locationName={quickLocationName}
          institutionId={quickInstitutionId}
          subjectId={quickSubjectId}
          institutions={institutions}
          subjects={subjects}
          error={quickError}
          saving={quickSaving}
          onNameChange={setQuickName}
          onLocationChange={setQuickLocationName}
          onInstitutionChange={setQuickInstitutionId}
          onSubjectChange={setQuickSubjectId}
          onSave={() => void saveQuickCreate()}
          onCancel={() => { setQuickCreate(null); setQuickError(null); }}
        /> : null}
      </section>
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
      <section className="grid gap-3 rounded-xl border border-dashed bg-muted/30 p-3" aria-label="División de la clase">
        <Field label="División de la clase" id="base-split-mode" error={form.formState.errors.splitMode?.message}>
          <select id="base-split-mode" className="min-h-11 rounded-md border bg-background px-3" {...form.register("splitMode")}>
            <option value="single">Una tarjeta única</option><option value="fixed">Dividir cada 40 minutos</option><option value="custom">División personalizada (inicio y final)</option><option value="breaks">Dividir con recreos intermedios</option>
          </select>
        </Field>
        {splitMode === "fixed" || splitMode === "custom" ? <Field label="Duración de cada bloque (minutos)" id="base-split-minutes" error={form.formState.errors.splitMinutes?.message}><input id="base-split-minutes" type="number" min="1" max="480" className="min-h-11 rounded-md border bg-background px-3" {...form.register("splitMinutes", { valueAsNumber: true })} /></Field> : null}
        {splitMode === "breaks" ? <div className="grid grid-cols-2 gap-3"><Field label="Duración del bloque (minutos)" id="base-break-block" error={form.formState.errors.splitMinutes?.message}><input id="base-break-block" type="number" min="1" max="480" className="min-h-11 rounded-md border bg-background px-3" {...form.register("splitMinutes", { valueAsNumber: true })} /></Field><Field label="Recreo intermedio (minutos)" id="base-break-minutes" error={form.formState.errors.breakMinutes?.message}><input id="base-break-minutes" type="number" min="0" max="480" className="min-h-11 rounded-md border bg-background px-3" {...form.register("breakMinutes", { valueAsNumber: true })} /></Field></div> : null}
        {splitMode === "custom" ? <p className="text-xs text-muted-foreground">Los bloques se crean con esta duración y luego podés ajustar el inicio o final de cada tarjeta de forma independiente.</p> : null}
      </section>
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

function QuickCreatePanel({
  kind,
  name,
  locationName,
  institutionId,
  subjectId,
  institutions,
  subjects,
  error,
  saving,
  onNameChange,
  onLocationChange,
  onInstitutionChange,
  onSubjectChange,
  onSave,
  onCancel,
}: {
  kind: QuickCreateKind;
  name: string;
  locationName: string;
  institutionId: string;
  subjectId: string;
  institutions: Institution[];
  subjects: Subject[];
  error: string | null;
  saving: boolean;
  onNameChange: (value: string) => void;
  onLocationChange: (value: string) => void;
  onInstitutionChange: (value: string) => void;
  onSubjectChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const labels = { institution: "institución", subject: "materia", group: "grupo" } as const;
  const label = labels[kind];
  return <section className="mt-4 grid gap-3 rounded-lg border bg-background p-3" aria-label={`Crear ${label} sin salir`}>
    <p className="text-sm font-semibold">Nueva {label}</p>
    <div className="grid gap-2"><Label htmlFor="quick-catalog-name">Nombre</Label><Input id="quick-catalog-name" value={name} onChange={(event) => onNameChange(event.target.value)} autoFocus /></div>
    {kind === "institution" ? <div className="grid gap-2"><Label htmlFor="quick-location-name">Localidad</Label><Input id="quick-location-name" value={locationName} onChange={(event) => onLocationChange(event.target.value)} placeholder="Ej.: Montevideo" /></div> : null}
    {kind === "group" ? <>
      <div className="grid gap-2"><Label htmlFor="quick-group-institution">Institución</Label><select id="quick-group-institution" className="min-h-11 rounded-md border bg-background px-3" value={institutionId} onChange={(event) => onInstitutionChange(event.target.value)}><option value="">Seleccionar</option>{institutions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
      <div className="grid gap-2"><Label htmlFor="quick-group-subject">Materia</Label><select id="quick-group-subject" className="min-h-11 rounded-md border bg-background px-3" value={subjectId} onChange={(event) => onSubjectChange(event.target.value)}><option value="">Seleccionar</option>{subjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
    </> : null}
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={saving}>Cancelar</Button><Button type="button" size="sm" onClick={onSave} disabled={saving}>{saving ? "Creando…" : `Crear ${label}`}</Button></div>
  </section>;
}

function Field({ label, id, error, children }: { label: string; id: string; error?: string; children: React.ReactNode }) {
  return <div className="grid gap-2"><Label htmlFor={id}>{label}</Label>{children}{error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}</div>;
}
