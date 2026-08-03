"use client";

import { ArrowLeft, ArrowRight, Check, School } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { scheduleApplication } from "@/config/prototype-composition";
import type { AcademicYear, BaseClass, Institution, Location, StudentGroup, Subject, TimeSlot } from "@/domain/schedule/types";
import type { DayOfWeek } from "@/domain/schedule/value-objects/day-of-week";
import { usePrototypeData } from "@/presentation/providers/prototype-data-provider";

const steps = ["Tu centro", "Tu clase", "Horario", "Listo"] as const;
const days: Array<{ value: DayOfWeek; label: string }> = [
  { value: "monday", label: "Lunes" }, { value: "tuesday", label: "Martes" },
  { value: "wednesday", label: "Miércoles" }, { value: "thursday", label: "Jueves" },
  { value: "friday", label: "Viernes" },
];

type FormValues = { academicYear: string; location: string; institution: string; subject: string; group: string; day: DayOfWeek; start: string; end: string };

export function CloudOnboarding() {
  const router = useRouter();
  const { snapshot, refresh } = usePrototypeData();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState<FormValues>({ academicYear: String(new Date().getFullYear()), location: "", institution: "", subject: "", group: "", day: "monday", start: "08:00", end: "09:00" });
  const year = useMemo(() => Number(values.academicYear), [values.academicYear]);
  const update = (key: keyof FormValues, value: string) => setValues((current) => ({ ...current, [key]: value } as FormValues));

  const canContinue = step === 0 ? Boolean(values.location.trim() && values.institution.trim() && Number.isInteger(year) && year >= 2000 && year <= 3000) : step === 1 ? Boolean(values.subject.trim() && values.group.trim()) : step === 2 ? values.start < values.end : true;
  const next = () => {
    if (!canContinue) { setError(step === 2 ? "La hora de fin debe ser posterior a la de inicio." : step === 0 ? "Indicá el año lectivo, la localidad y la institución." : "Completá los datos para continuar."); return; }
    setError(null); setStep((current) => Math.min(current + 1, 3));
  };

  const save = async () => {
    setSaving(true); setError(null);
    const now = scheduleApplication.nowIso();
    const id = <T extends string>() => scheduleApplication.generateId<T>();
    const sameName = (left: string, right: string) => left.trim().localeCompare(right.trim(), "es", { sensitivity: "accent" }) === 0;
    const current = snapshot ?? { academicYears: [], locations: [], institutions: [], subjects: [], groups: [], timeSlots: [], baseClasses: [], weeklyChanges: [] };
    const academicYear = current.academicYears.find((item) => item.year === year) ?? { id: id<AcademicYear["id"]>(), name: `Año ${year}`, year, active: true, createdAt: now, updatedAt: now } satisfies AcademicYear;
    const location = current.locations.find((item) => sameName(item.name, values.location)) ?? { id: id<Location["id"]>(), name: values.location, createdAt: now, updatedAt: now } satisfies Location;
    const institution = current.institutions.find((item) => item.locationId === location.id && sameName(item.name, values.institution)) ?? { id: id<Institution["id"]>(), name: values.institution, locationId: location.id, createdAt: now, updatedAt: now } satisfies Institution;
    const subject = current.subjects.find((item) => sameName(item.name, values.subject)) ?? { id: id<Subject["id"]>(), name: values.subject, createdAt: now, updatedAt: now } satisfies Subject;
    const group = current.groups.find((item) => item.institutionId === institution.id && item.subjectId === subject.id && sameName(item.name, values.group)) ?? { id: id<StudentGroup["id"]>(), name: values.group, institutionId: institution.id, subjectId: subject.id, active: true, createdAt: now, updatedAt: now } satisfies StudentGroup;
    const timeSlot = current.timeSlots.find((item) => item.startTime === values.start && item.endTime === values.end) ?? { id: id<TimeSlot["id"]>(), name: `${values.start}–${values.end}`, shift: "morning", periodLabel: "Personalizada", startTime: values.start as TimeSlot["startTime"], endTime: values.end as TimeSlot["endTime"], order: Math.max(-1, ...current.timeSlots.map((item) => item.order)) + 1, active: true } satisfies TimeSlot;
    const records = [
      [current.academicYears.includes(academicYear), () => scheduleApplication.saveAcademicYear(academicYear)],
      [current.locations.includes(location), () => scheduleApplication.saveLocation(location)],
      [current.institutions.includes(institution), () => scheduleApplication.saveInstitution(institution)],
      [current.subjects.includes(subject), () => scheduleApplication.saveSubject(subject)],
      [current.groups.includes(group), () => scheduleApplication.saveGroup(group)],
      [current.timeSlots.includes(timeSlot), () => scheduleApplication.saveTimeSlot(timeSlot)],
    ] as const;
    for (const [exists, persist] of records) {
      if (exists) continue;
      const result = await persist();
      if (!result.ok) { setSaving(false); setError("No pudimos guardar este paso. Volvé a intentarlo."); return; }
    }
    const baseClass: BaseClass = { id: id<BaseClass["id"]>(), academicYearId: academicYear.id, groupId: group.id, subjectId: subject.id, institutionId: institution.id, dayOfWeek: values.day, timeSlotId: timeSlot.id, createdAt: now, updatedAt: now };
    const baseResult = await scheduleApplication.saveBaseClass(baseClass);
    if (!baseResult.ok) { setSaving(false); setError(baseResult.error.message); return; }
    await refresh();
    router.push("/planificador");
  };

  if (snapshot && snapshot.baseClasses.length > 0) {
    return <main className="grid min-h-dvh place-items-center bg-slate-950 p-6 text-white"><section className="max-w-md space-y-4 text-center"><School className="mx-auto size-11 text-sky-300" /><h1 className="text-2xl font-semibold">Tu horario ya está en marcha</h1><p className="text-slate-300">Podés seguir ajustándolo desde el planificador.</p><Button onClick={() => router.push("/planificador")}>Abrir mi horario <ArrowRight /></Button></section></main>;
  }

  return <main className="min-h-dvh bg-slate-950 px-4 py-8 text-white sm:px-8"><section className="mx-auto grid min-h-[calc(100dvh-4rem)] max-w-3xl content-center gap-8"><header className="space-y-3"><div className="flex items-center gap-3 text-sky-300"><School className="size-8" /><span className="text-sm font-semibold uppercase tracking-[0.2em]">Planificador docente</span></div><h1 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-5xl">Armemos tu primer horario.</h1><p className="max-w-xl text-base text-slate-300">Son cuatro pasos simples. Podrás agregar más clases y ajustar todo después.</p></header><ol className="grid grid-cols-4 gap-2" aria-label="Progreso de configuración">{steps.map((label, index) => <li key={label} className={index <= step ? "border-t-2 border-sky-300 pt-2 text-sm font-medium text-white" : "border-t-2 border-slate-700 pt-2 text-sm text-slate-500"}>{index + 1}. {label}</li>)}</ol><section className="rounded-3xl border border-slate-700 bg-slate-900 p-5 shadow-2xl sm:p-8"><div className="min-h-60 space-y-5">{step === 0 ? <><h2 className="text-xl font-semibold">¿Dónde das clase?</h2><p className="text-sm text-slate-300">Elegí el año lectivo y escribí la localidad y el nombre de tu institución.</p><Field label="Año lectivo" value={values.academicYear} onChange={(value) => update("academicYear", value)} type="number" autoFocus /><Field label="Localidad" value={values.location} onChange={(value) => update("location", value)} placeholder="Ej.: Montevideo" /><Field label="Institución" value={values.institution} onChange={(value) => update("institution", value)} placeholder="Ej.: Liceo 12" /></> : null}{step === 1 ? <><h2 className="text-xl font-semibold">¿Qué clase vas a cargar?</h2><Field label="Materia" value={values.subject} onChange={(value) => update("subject", value)} placeholder="Ej.: Matemática" autoFocus /><Field label="Grupo" value={values.group} onChange={(value) => update("group", value)} placeholder="Ej.: 2.º B" /></> : null}{step === 2 ? <><h2 className="text-xl font-semibold">¿Cuándo es esa clase?</h2><div className="grid gap-2"><Label htmlFor="onboarding-day">Día</Label><select id="onboarding-day" value={values.day} onChange={(event) => update("day", event.target.value)} className="min-h-11 rounded-md border border-slate-600 bg-slate-950 px-3 text-white">{days.map((day) => <option key={day.value} value={day.value}>{day.label}</option>)}</select></div><div className="grid grid-cols-2 gap-3"><Field label="Comienza" value={values.start} onChange={(value) => update("start", value)} type="time" /><Field label="Termina" value={values.end} onChange={(value) => update("end", value)} type="time" /></div></> : null}{step === 3 ? <><Check className="size-10 text-sky-300" /><h2 className="text-xl font-semibold">Todo listo para crear tu horario</h2><p className="text-slate-300">Se va a crear {values.group} · {values.subject}, en {values.institution}, {days.find((day) => day.value === values.day)?.label} de {values.start} a {values.end}.</p></> : null}{error ? <p role="alert" className="text-sm text-rose-300">{error}</p> : null}</div><footer className="mt-8 flex items-center justify-between gap-3"><Button type="button" variant="ghost" className="text-white hover:bg-slate-800 hover:text-white" disabled={step === 0 || saving} onClick={() => { setError(null); setStep((current) => current - 1); }}><ArrowLeft /> Volver</Button>{step < 3 ? <Button type="button" onClick={next}>Continuar <ArrowRight /></Button> : <Button type="button" disabled={saving} onClick={() => void save()}>{saving ? "Creando tu horario…" : "Crear mi primer horario"}</Button>}</footer></section></section></main>;
}

function Field({ label, value, onChange, placeholder, type = "text", autoFocus = false }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: "text" | "time" | "number"; autoFocus?: boolean }) {
  const id = `onboarding-${label.toLowerCase().replaceAll(" ", "-")}`;
  return <div className="grid gap-2"><Label htmlFor={id}>{label}</Label><Input id={id} type={type} value={value} autoFocus={autoFocus} placeholder={placeholder} className="min-h-11 border-slate-600 bg-slate-950 text-white" onChange={(event) => onChange(event.target.value)} /></div>;
}
