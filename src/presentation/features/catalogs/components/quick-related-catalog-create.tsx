"use client";

import { Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { scheduleApplication } from "@/config/prototype-composition";
import type { AcademicYear, Institution, Location, StudentGroup, Subject, TimeSlot } from "@/domain/schedule/types";

export type QuickCatalogKind = "academicYear" | "location" | "institution" | "subject" | "group" | "timeSlot";
export type QuickCatalogCreated = { kind: QuickCatalogKind; id: string; startTime?: string; endTime?: string };

type Props = {
  kinds: QuickCatalogKind[];
  locations: Location[];
  institutions: Institution[];
  subjects: Subject[];
  timeSlots: TimeSlot[];
  onCatalogChanged?: () => Promise<void | boolean>;
  onCreated?: (created: QuickCatalogCreated) => void;
};

const labels: Record<QuickCatalogKind, string> = {
  academicYear: "año lectivo",
  location: "localidad",
  institution: "institución",
  subject: "materia",
  group: "grupo",
  timeSlot: "franja horaria",
};
const articles: Record<QuickCatalogKind, string> = {
  academicYear: "Nuevo",
  location: "Nueva",
  institution: "Nueva",
  subject: "Nueva",
  group: "Nuevo",
  timeSlot: "Nueva",
};

const normalize = (value: string) => value.trim().toLocaleLowerCase("es");

export function QuickRelatedCatalogCreate({ kinds, locations, institutions, subjects, timeSlots, onCatalogChanged, onCreated }: Props) {
  const [kind, setKind] = useState<QuickCatalogKind | null>(null);
  const [name, setName] = useState("");
  const [locationName, setLocationName] = useState("");
  const [institutionId, setInstitutionId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("08:45");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function open(nextKind: QuickCatalogKind) {
    setKind(nextKind);
    setName("");
    setLocationName(locations[0]?.name ?? "");
    setInstitutionId(institutions[0]?.id ?? "");
    setSubjectId(subjects[0]?.id ?? "");
    setYear(String(new Date().getFullYear()));
    setStartTime("08:00");
    setEndTime("08:45");
    setError(null);
  }

  async function complete(created: QuickCatalogCreated) {
    await onCatalogChanged?.();
    onCreated?.(created);
    setKind(null);
  }

  async function save() {
    if (!kind) return;
    const trimmedName = name.trim();
    if ((kind !== "timeSlot" && kind !== "academicYear" && !trimmedName) || (kind === "academicYear" && !trimmedName)) {
      setError("Ingresá un nombre para continuar.");
      return;
    }
    if (kind === "timeSlot" && startTime >= endTime) {
      setError("La hora de finalización debe ser posterior a la de inicio.");
      return;
    }
    const numericYear = Number(year);
    if (kind === "academicYear" && (!Number.isInteger(numericYear) || numericYear < 2000 || numericYear > 2100)) {
      setError("Ingresá un año lectivo válido.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const now = scheduleApplication.nowIso();
      if (kind === "location") {
        const location: Location = { id: scheduleApplication.generateId<Location["id"]>(), name: trimmedName, createdAt: now, updatedAt: now };
        const result = await scheduleApplication.saveLocation(location);
        if (!result.ok) return setError(result.error.message);
        await complete({ kind, id: location.id });
        return;
      }
      if (kind === "academicYear") {
        const academicYear: AcademicYear = { id: scheduleApplication.generateId<AcademicYear["id"]>(), name: trimmedName, year: numericYear, active: true, createdAt: now, updatedAt: now };
        const result = await scheduleApplication.saveAcademicYear(academicYear);
        if (!result.ok) return setError(result.error.message);
        await complete({ kind, id: academicYear.id });
        return;
      }
      if (kind === "timeSlot") {
        const timeSlot: TimeSlot = {
          id: scheduleApplication.generateId<TimeSlot["id"]>(),
          name: trimmedName || `${startTime}–${endTime}`,
          shift: "morning",
          periodLabel: "Personalizada",
          startTime: startTime as TimeSlot["startTime"],
          endTime: endTime as TimeSlot["endTime"],
          order: Math.max(-1, ...timeSlots.map((item) => item.order)) + 1,
          active: true,
        };
        const result = await scheduleApplication.saveTimeSlot(timeSlot);
        if (!result.ok) return setError(result.error.message);
        await complete({ kind, id: timeSlot.id, startTime, endTime });
        return;
      }
      if (kind === "institution") {
        const trimmedLocation = locationName.trim();
        if (!trimmedLocation) return setError("Ingresá la localidad de la institución.");
        const existingLocation = locations.find((item) => normalize(item.name) === normalize(trimmedLocation));
        const location: Location = existingLocation ?? { id: scheduleApplication.generateId<Location["id"]>(), name: trimmedLocation, createdAt: now, updatedAt: now };
        if (!existingLocation) {
          const locationResult = await scheduleApplication.saveLocation(location);
          if (!locationResult.ok) return setError(locationResult.error.message);
        }
        const institution: Institution = { id: scheduleApplication.generateId<Institution["id"]>(), name: trimmedName, locationId: location.id, createdAt: now, updatedAt: now };
        const result = await scheduleApplication.saveInstitution(institution);
        if (!result.ok) return setError(result.error.message);
        await complete({ kind, id: institution.id });
        return;
      }
      if (kind === "subject") {
        const subject: Subject = { id: scheduleApplication.generateId<Subject["id"]>(), name: trimmedName, createdAt: now, updatedAt: now };
        const result = await scheduleApplication.saveSubject(subject);
        if (!result.ok) return setError(result.error.message);
        await complete({ kind, id: subject.id });
        return;
      }
      if (!institutionId || !subjectId) return setError("Seleccioná una institución y una materia para crear el grupo.");
      const group: StudentGroup = { id: scheduleApplication.generateId<StudentGroup["id"]>(), name: trimmedName, institutionId: institutionId as StudentGroup["institutionId"], subjectId: subjectId as StudentGroup["subjectId"], active: true, createdAt: now, updatedAt: now };
      const result = await scheduleApplication.saveGroup(group);
      if (!result.ok) return setError(result.error.message);
      await complete({ kind, id: group.id });
    } finally {
      setSaving(false);
    }
  }

  if (kinds.length === 0) return null;
  return <section aria-label="Alta rápida de datos relacionados" className="rounded-xl border border-dashed bg-muted/35 p-3">
    <p className="text-sm font-medium">¿Falta algún dato?</p>
    <p className="mt-1 text-xs text-muted-foreground">Crealo aquí y seguí trabajando sin salir de este formulario.</p>
    <div className="mt-3 flex flex-wrap gap-2">
      {kinds.map((item) => <Button key={item} type="button" variant="outline" size="sm" onClick={() => open(item)}><Plus aria-hidden="true" />{articles[item]} {labels[item]}</Button>)}
    </div>
    {kind ? <section className="mt-4 grid gap-3 rounded-lg border bg-background p-3" aria-label={`Crear ${labels[kind]} sin salir`}>
      <p className="text-sm font-semibold">{articles[kind]} {labels[kind]}</p>
      {kind === "academicYear" ? <div className="grid gap-2"><Label htmlFor="quick-year">Año</Label><Input id="quick-year" type="number" min="2000" max="2100" value={year} onChange={(event) => setYear(event.target.value)} autoFocus /></div> : null}
      <div className="grid gap-2"><Label htmlFor="quick-catalog-name">Nombre</Label><Input id="quick-catalog-name" value={name} onChange={(event) => setName(event.target.value)} placeholder={kind === "timeSlot" ? "Ej.: Bloque personalizado" : undefined} autoFocus={kind !== "academicYear"} /></div>
      {kind === "institution" ? <div className="grid gap-2"><Label htmlFor="quick-location-name">Localidad</Label><Input id="quick-location-name" value={locationName} onChange={(event) => setLocationName(event.target.value)} placeholder="Ej.: Montevideo" /></div> : null}
      {kind === "group" ? <><div className="grid gap-2"><Label htmlFor="quick-group-institution">Institución</Label><select id="quick-group-institution" className="min-h-11 rounded-md border bg-background px-3" value={institutionId} onChange={(event) => setInstitutionId(event.target.value)}><option value="">Seleccionar</option>{institutions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div><div className="grid gap-2"><Label htmlFor="quick-group-subject">Materia</Label><select id="quick-group-subject" className="min-h-11 rounded-md border bg-background px-3" value={subjectId} onChange={(event) => setSubjectId(event.target.value)}><option value="">Seleccionar</option>{subjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div></> : null}
      {kind === "timeSlot" ? <div className="grid grid-cols-2 gap-3"><div className="grid gap-2"><Label htmlFor="quick-slot-start">Inicio</Label><Input id="quick-slot-start" type="time" step="600" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></div><div className="grid gap-2"><Label htmlFor="quick-slot-end">Finalización</Label><Input id="quick-slot-end" type="time" step="600" value={endTime} onChange={(event) => setEndTime(event.target.value)} /></div></div> : null}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" size="sm" onClick={() => { setKind(null); setError(null); }} disabled={saving}>Cancelar</Button><Button type="button" size="sm" onClick={() => void save()} disabled={saving}>{saving ? "Creando…" : `Crear ${labels[kind]}`}</Button></div>
    </section> : null}
  </section>;
}
