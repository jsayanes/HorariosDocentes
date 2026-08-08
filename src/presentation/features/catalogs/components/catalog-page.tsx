"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/presentation/components/layout/page-header";
import { FeedbackState } from "@/presentation/components/states/feedback-state";
import { scheduleApplication } from "@/config/prototype-composition";
import {
  buildCatalogCascadeDeletion,
  type CatalogDeletionEntity,
  type CatalogDeletionImpact,
} from "@/application/schedule/use-cases/integrity";
import type { AcademicYear, Institution, Location, StudentGroup, Subject, TimeSlot } from "@/domain/schedule/types";
import { usePrototypeData } from "@/presentation/providers/prototype-data-provider";
import { ColorPickerField } from "./color-picker-field";
import { QuickRelatedCatalogCreate, type QuickCatalogCreated } from "./quick-related-catalog-create";
import { academicYearSchema, groupSchema, institutionSchema, locationSchema, subjectSchema, timeSlotSchema } from "../schemas/catalog-schemas";

export type CatalogKind = "academicYears" | "locations" | "institutions" | "subjects" | "groups" | "timeSlots";
type CatalogEntity = AcademicYear | Location | Institution | Subject | StudentGroup | TimeSlot;
type CatalogFormValues = { name: string; year: number; active: boolean; abbreviation: string; locationId: string; institutionId: string; subjectId: string; color: string; startTime: string; endTime: string; order: number };

const metadata: Record<CatalogKind, { title: string; description: string; singular: string }> = {
  academicYears: { title: "Años lectivos", description: "Administrá ciclos de trabajo sin fechas de vigencia.", singular: "año lectivo" },
  locations: { title: "Localidades", description: "Información descriptiva; no produce reglas de traslado.", singular: "localidad" },
  institutions: { title: "Instituciones", description: "Centros educativos, localidad y color opcional.", singular: "institución" },
  subjects: { title: "Materias", description: "Asignaturas y su color opcional.", singular: "materia" },
  groups: { title: "Grupos", description: "Cursos activos, institución, materia y color efectivo.", singular: "grupo" },
  timeSlots: { title: "Franjas horarias", description: "Bloques ordenados que definen las filas del horario.", singular: "franja horaria" },
};

const schemas: Record<CatalogKind, z.ZodType<CatalogFormValues>> = {
  academicYears: academicYearSchema as unknown as z.ZodType<CatalogFormValues>, locations: locationSchema as unknown as z.ZodType<CatalogFormValues>, institutions: institutionSchema as unknown as z.ZodType<CatalogFormValues>, subjects: subjectSchema as unknown as z.ZodType<CatalogFormValues>, groups: groupSchema as unknown as z.ZodType<CatalogFormValues>, timeSlots: timeSlotSchema as unknown as z.ZodType<CatalogFormValues>,
};
const defaults: CatalogFormValues = { name: "", year: 2026, active: true, abbreviation: "", locationId: "", institutionId: "", subjectId: "", color: "", startTime: "08:00", endTime: "09:30", order: 0 };
const normalize = (value: string) => value.trim().toLocaleLowerCase("es");
const deletionEntities: Record<CatalogKind, CatalogDeletionEntity> = {
  academicYears: "academicYear",
  locations: "location",
  institutions: "institution",
  subjects: "subject",
  groups: "group",
  timeSlots: "timeSlot",
};
const impactLabels: Array<
  [keyof CatalogDeletionImpact, string, string]
> = [
  ["academicYears", "año lectivo", "años lectivos"],
  ["locations", "localidad", "localidades"],
  ["institutions", "institución", "instituciones"],
  ["subjects", "materia", "materias"],
  ["groups", "grupo", "grupos"],
  ["timeSlots", "franja horaria", "franjas horarias"],
  ["baseClasses", "clase del horario base", "clases del horario base"],
  ["weeklyChanges", "cambio semanal", "cambios semanales"],
];

function describeImpact(impact: CatalogDeletionImpact): string {
  return impactLabels
    .filter(([key]) => impact[key] > 0)
    .map(([key, singular, plural]) => `${impact[key]} ${impact[key] === 1 ? singular : plural}`)
    .join(", ");
}

function entityValues(entity: CatalogEntity | null, kind: CatalogKind): CatalogFormValues {
  if (!entity) return defaults;
  if (kind === "academicYears") { const item = entity as AcademicYear; return { ...defaults, name: item.name, year: item.year, active: item.active }; }
  if (kind === "institutions") { const item = entity as Institution; return { ...defaults, name: item.name, abbreviation: item.abbreviation ?? "", locationId: item.locationId, color: item.color ?? "" }; }
  if (kind === "subjects") { const item = entity as Subject; return { ...defaults, name: item.name, abbreviation: item.abbreviation ?? "", color: item.color ?? "" }; }
  if (kind === "groups") { const item = entity as StudentGroup; return { ...defaults, name: item.name, institutionId: item.institutionId, subjectId: item.subjectId ?? "", color: item.color ?? "", active: item.active }; }
  if (kind === "timeSlots") { const item = entity as TimeSlot; return { ...defaults, name: item.name, startTime: item.startTime, endTime: item.endTime, order: item.order, active: item.active }; }
  return { ...defaults, name: (entity as Location).name };
}

function FieldError({ message }: { message?: string }) { return message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null; }

export function CatalogPage({ kind }: { kind: CatalogKind }) {
  const { snapshot, loading, error, refresh } = usePrototypeData();
  const [query, setQuery] = useState(""); const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState<CatalogEntity | null>(null); const [formOpen, setFormOpen] = useState(false); const [deleteTarget, setDeleteTarget] = useState<CatalogEntity | null>(null);
  const form = useForm<CatalogFormValues>({ resolver: zodResolver(schemas[kind] as never) as unknown as Resolver<CatalogFormValues>, defaultValues: defaults, mode: "onBlur" });
  const selectedColor = useWatch({ control: form.control, name: "color" });
  const values = useMemo(() => snapshot?.[kind] ?? [], [snapshot, kind]);
  const deletionPreview = useMemo(
    () =>
      snapshot && deleteTarget
        ? buildCatalogCascadeDeletion(
            snapshot,
            deletionEntities[kind],
            deleteTarget.id,
          ).impact
        : null,
    [snapshot, deleteTarget, kind],
  );
  const deletionCount = deletionPreview
    ? Object.values(deletionPreview).reduce((total, count) => total + count, 0)
    : 0;
  const filtered = useMemo(() => values.filter((item) => {
    const needle = normalize(query); const text = [item.name, "abbreviation" in item ? item.abbreviation ?? "" : ""].join(" ");
    if (!normalize(text).includes(needle)) return false;
    if (filter === "all") return true;
    if (kind === "institutions") return (item as Institution).locationId === filter;
    if (kind === "groups") { const group = item as StudentGroup; return filter === "active" ? group.active : filter === "inactive" ? !group.active : group.institutionId === filter || group.subjectId === filter; }
    return true;
  }), [values, query, filter, kind]);
  const info = metadata[kind];

  function openForm(entity: CatalogEntity | null = null) { setEditing(entity); form.reset(entityValues(entity, kind)); setFormOpen(true); }
  async function save(data: CatalogFormValues) {
    const now = scheduleApplication.nowIso(); const id = editing?.id ?? scheduleApplication.generateId(); let result;
    if (kind === "academicYears") result = await scheduleApplication.saveAcademicYear({ id: id as AcademicYear["id"], name: data.name, year: data.year, active: data.active, createdAt: editing && "createdAt" in editing ? editing.createdAt : now, updatedAt: now });
    else if (kind === "locations") result = await scheduleApplication.saveLocation({ id: id as Location["id"], name: data.name, createdAt: editing && "createdAt" in editing ? editing.createdAt : now, updatedAt: now });
    else if (kind === "institutions") result = await scheduleApplication.saveInstitution({ id: id as Institution["id"], name: data.name, abbreviation: data.abbreviation || undefined, locationId: data.locationId as Institution["locationId"], color: data.color || undefined, createdAt: editing && "createdAt" in editing ? editing.createdAt : now, updatedAt: now });
    else if (kind === "subjects") result = await scheduleApplication.saveSubject({ id: id as Subject["id"], name: data.name, abbreviation: data.abbreviation || undefined, color: data.color || undefined, createdAt: editing && "createdAt" in editing ? editing.createdAt : now, updatedAt: now });
    else if (kind === "groups") result = await scheduleApplication.saveGroup({ id: id as StudentGroup["id"], name: data.name, institutionId: data.institutionId as StudentGroup["institutionId"], subjectId: data.subjectId ? data.subjectId as StudentGroup["subjectId"] : undefined, color: data.color || undefined, active: data.active, createdAt: editing && "createdAt" in editing ? editing.createdAt : now, updatedAt: now });
    else result = await scheduleApplication.saveTimeSlot({ id: id as TimeSlot["id"], name: data.name, shift: editing && "shift" in editing ? editing.shift : "morning", periodLabel: editing && "periodLabel" in editing ? editing.periodLabel : "1.º", startTime: data.startTime as TimeSlot["startTime"], endTime: data.endTime as TimeSlot["endTime"], order: data.order, active: data.active });
    if (!result.ok) { toast.error(result.error.code === "REFERENCE_CONFLICT" ? "No se puede completar la operación porque el registro tiene referencias." : result.error.message); return; }
    await refresh(); setFormOpen(false); toast.success(`${info.singular} guardado correctamente.`);
  }
  async function remove() {
    if (!deleteTarget) return;
    const result = await scheduleApplication.deleteCatalogWithReferences(
      deletionEntities[kind],
      deleteTarget.id,
    );
    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }
    await refresh();
    setDeleteTarget(null);
    toast.success(
      deletionCount > 1
        ? `${info.singular} y sus datos relacionados fueron eliminados.`
        : `${info.singular} eliminado.`,
    );
  }
  async function reorder(slot: TimeSlot, direction: -1 | 1) { const ordered = [...(snapshot?.timeSlots ?? [])].sort((a, b) => a.order - b.order); const index = ordered.findIndex((item) => item.id === slot.id); const other = ordered[index + direction]; if (!other) return; const first = await scheduleApplication.saveTimeSlot({ ...slot, order: other.order }); const second = first.ok ? await scheduleApplication.saveTimeSlot({ ...other, order: slot.order }) : first; if (!second.ok) return toast.error(second.error.message); await refresh(); }
  function selectRelated(created: QuickCatalogCreated) {
    if (created.kind === "location") form.setValue("locationId", created.id, { shouldDirty: true, shouldValidate: true });
    if (created.kind === "institution") form.setValue("institutionId", created.id, { shouldDirty: true, shouldValidate: true });
    if (created.kind === "subject") form.setValue("subjectId", created.id, { shouldDirty: true, shouldValidate: true });
  }
  if (loading) return <FeedbackState kind="loading" />; if (error || !snapshot) return <FeedbackState kind="error" onRetry={() => void refresh()} />;
  const field = (name: keyof CatalogFormValues) => form.register(name);
  return <div className="space-y-7 pb-8"><PageHeader title={info.title} description={info.description} actions={<Button onClick={() => openForm()}><Plus aria-hidden="true" />Agregar {info.singular}</Button>} />
    <Card className="border-0 shadow-card"><CardHeader className="border-b"><CardTitle>{values.length} registros</CardTitle><CardDescription>Buscá, editá o eliminá cada etiqueta desde su propia tarjeta.</CardDescription></CardHeader><CardContent className="space-y-5"><div className="flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Label htmlFor={`search-${kind}`} className="sr-only">Buscar</Label><Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground" aria-hidden="true" /><Input id={`search-${kind}`} value={query} onChange={(event) => setQuery(event.target.value)} className="pl-10" placeholder={`Buscar ${info.title.toLocaleLowerCase("es")}…`} /></div>{query ? <Button variant="outline" onClick={() => setQuery("")}><X aria-hidden="true" />Limpiar</Button> : null}{(kind === "institutions" || kind === "groups") ? <select aria-label="Filtrar registros" className="min-h-11 rounded-md border bg-background px-3" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">Todos</option>{kind === "institutions" ? snapshot.locations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>) : <><option value="active">Activos</option><option value="inactive">Inactivos</option>{snapshot.institutions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</>}</select> : null}</div>
    {filtered.length === 0 ? <FeedbackState kind={query || filter !== "all" ? "no-results" : "empty"} /> : <div className="grid gap-3 lg:grid-cols-2">{[...filtered].sort((a, b) => kind === "timeSlots" ? (a as TimeSlot).order - (b as TimeSlot).order : a.name.localeCompare(b.name, "es")).map((entity) => { const detail = kind === "timeSlots" ? `${(entity as TimeSlot).startTime}–${(entity as TimeSlot).endTime} · orden ${(entity as TimeSlot).order}` : kind === "groups" ? `${snapshot.institutions.find((x) => x.id === (entity as StudentGroup).institutionId)?.name ?? "Institución"} · ${(entity as StudentGroup).active ? "Activo" : "Inactivo"}` : "abbreviation" in entity && entity.abbreviation ? entity.abbreviation : kind === "academicYears" ? `${(entity as AcademicYear).year} · ${(entity as AcademicYear).active ? "Activo" : "Inactivo"}` : "Disponible"; const color = "color" in entity ? entity.color : undefined; return <article key={entity.id} className="flex min-w-0 items-center gap-3 rounded-2xl border bg-background p-3 transition-shadow hover:shadow-sm sm:p-4"><span className="size-4 shrink-0 rounded-full border" style={{ backgroundColor: color ?? "var(--muted)" }} aria-label={color ? `Color configurado para ${entity.name}` : "Color heredado"} /><div className="min-w-0 flex-1"><h2 className="truncate font-semibold">{entity.name}</h2><p className="mt-1 truncate text-xs text-muted-foreground">{detail}</p></div><div className="flex shrink-0 items-center gap-1" aria-label={`Acciones de ${entity.name}`}>{kind === "timeSlots" ? <><Button variant="ghost" size="icon" aria-label={`Subir ${entity.name}`} title="Subir una posición" disabled={(entity as TimeSlot).order === Math.min(...snapshot.timeSlots.map((item) => item.order))} onClick={() => void reorder(entity as TimeSlot, -1)}><ArrowUp aria-hidden="true" /></Button><Button variant="ghost" size="icon" aria-label={`Bajar ${entity.name}`} title="Bajar una posición" disabled={(entity as TimeSlot).order === Math.max(...snapshot.timeSlots.map((item) => item.order))} onClick={() => void reorder(entity as TimeSlot, 1)}><ArrowDown aria-hidden="true" /></Button></> : null}<Button variant="outline" size="sm" onClick={() => openForm(entity)} aria-label={`Editar ${entity.name}`}><Pencil aria-hidden="true" /><span className="hidden xl:inline">Editar</span></Button><Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setDeleteTarget(entity)} aria-label={`Eliminar ${entity.name}`} title={`Eliminar ${entity.name}`}><Trash2 aria-hidden="true" /></Button></div></article>; })}</div>}</CardContent></Card>
    <Dialog open={formOpen} onOpenChange={setFormOpen}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>{editing ? "Editar" : "Agregar"} {info.singular}</DialogTitle><DialogDescription>{editing ? `Modificá los datos de ${editing.name}. Los cambios se aplicarán al guardar.` : `Completá los datos para crear una nueva ${info.singular}.`}</DialogDescription></DialogHeader><form className="grid gap-4 py-2" onSubmit={form.handleSubmit(save)}><div className="grid gap-2"><Label htmlFor="catalog-name">Nombre</Label><Input id="catalog-name" autoFocus {...field("name")} /><FieldError message={form.formState.errors.name?.message} /></div>
      {kind === "academicYears" ? <div className="grid gap-2"><Label htmlFor="catalog-year">Año</Label><Input id="catalog-year" type="number" {...form.register("year", { valueAsNumber: true })} /><FieldError message={form.formState.errors.year?.message} /></div> : null}
      {(kind === "institutions" || kind === "subjects") ? <div className="grid gap-2"><Label htmlFor="catalog-abbreviation">Abreviatura (opcional)</Label><Input id="catalog-abbreviation" {...field("abbreviation")} /><FieldError message={form.formState.errors.abbreviation?.message} /></div> : null}
      {kind === "institutions" ? <><div className="grid gap-2"><Label htmlFor="catalog-location">Localidad</Label><select id="catalog-location" className="min-h-11 rounded-md border bg-background px-3" {...field("locationId")}><option value="">Seleccionar</option>{snapshot.locations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><FieldError message={form.formState.errors.locationId?.message} /></div><QuickRelatedCatalogCreate kinds={["location"]} locations={snapshot.locations} institutions={snapshot.institutions} subjects={snapshot.subjects} timeSlots={snapshot.timeSlots} onCatalogChanged={refresh} onCreated={selectRelated} /></> : null}
      {kind === "groups" ? <><div className="grid gap-2"><Label htmlFor="catalog-institution">Institución</Label><select id="catalog-institution" className="min-h-11 rounded-md border bg-background px-3" {...field("institutionId")}><option value="">Seleccionar</option>{snapshot.institutions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><FieldError message={form.formState.errors.institutionId?.message} /></div><div className="grid gap-2"><Label htmlFor="catalog-subject">Materia (opcional)</Label><select id="catalog-subject" className="min-h-11 rounded-md border bg-background px-3" {...field("subjectId")}><option value="">Sin materia</option>{snapshot.subjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div><QuickRelatedCatalogCreate kinds={["institution", "subject"]} locations={snapshot.locations} institutions={snapshot.institutions} subjects={snapshot.subjects} timeSlots={snapshot.timeSlots} onCatalogChanged={refresh} onCreated={selectRelated} /></> : null}
      {kind === "timeSlots" ? <><div className="grid grid-cols-2 gap-3"><div className="grid gap-2"><Label htmlFor="catalog-start">Inicio</Label><Input id="catalog-start" type="time" step="600" {...field("startTime")} /><FieldError message={form.formState.errors.startTime?.message} /></div><div className="grid gap-2"><Label htmlFor="catalog-end">Fin</Label><Input id="catalog-end" type="time" step="600" {...field("endTime")} /><FieldError message={form.formState.errors.endTime?.message} /></div></div><div className="grid gap-2"><Label htmlFor="catalog-order">Orden</Label><Input id="catalog-order" type="number" {...form.register("order", { valueAsNumber: true })} /><FieldError message={form.formState.errors.order?.message} /></div></> : null}
      {(kind === "institutions" || kind === "subjects" || kind === "groups") ? <ColorPickerField value={selectedColor ?? ""} onChange={(value) => form.setValue("color", value, { shouldValidate: true })} error={form.formState.errors.color?.message} inheritedFrom={kind === "groups" ? "la institución o materia" : "el sistema"} /> : null}
      {(kind === "academicYears" || kind === "groups" || kind === "timeSlots") ? <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5" {...field("active")} />Activo</label> : null}
      <DialogFooter className="border-t pt-4"><Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button><Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Guardando…" : editing ? "Guardar cambios" : `Crear ${info.singular}`}</Button></DialogFooter></form></DialogContent></Dialog>
    <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>¿Eliminar {deleteTarget?.name ?? info.singular}?</AlertDialogTitle><AlertDialogDescription>{deletionPreview ? <>Esta operación eliminará definitivamente {describeImpact(deletionPreview)}. Se realizará de forma atómica: si algo falla, no se borrará nada.</> : "Esta acción eliminará el registro seleccionado."}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => void remove()}>{deletionCount > 1 ? "Eliminar todo lo relacionado" : "Eliminar"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}
