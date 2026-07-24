"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { scheduleApplication } from "@/config/prototype-composition";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DEFAULT_CLASS_COLOR } from "@/config/colors";
import type {
  AcademicYear, Institution, Location, StudentGroup, Subject, TimeSlot,
} from "@/domain/schedule/types";
import { parseLocalTime } from "@/domain/schedule/value-objects/local-time";
import { PageHeader } from "@/presentation/components/layout/page-header";
import { FeedbackState } from "@/presentation/components/states/feedback-state";
import { usePrototypeData } from "@/presentation/providers/prototype-data-provider";

export type CatalogKind =
  | "academicYears" | "locations" | "institutions" | "subjects" | "groups" | "timeSlots";

type CatalogEntity = AcademicYear | Location | Institution | Subject | StudentGroup | TimeSlot;

const metadata: Record<CatalogKind, { title: string; description: string; singular: string }> = {
  academicYears: { title: "Años lectivos", description: "Definí el ciclo de trabajo sin fechas de vigencia.", singular: "año lectivo" },
  locations: { title: "Localidades", description: "Información descriptiva para ubicar instituciones, sin reglas de traslado.", singular: "localidad" },
  institutions: { title: "Instituciones", description: "Administrá los centros educativos y sus colores sugeridos.", singular: "institución" },
  subjects: { title: "Materias", description: "Organizá las asignaturas que dictás.", singular: "materia" },
  groups: { title: "Grupos", description: "Gestioná cursos y grupos activos.", singular: "grupo" },
  timeSlots: { title: "Franjas horarias", description: "Configurá los bloques que forman las filas del planificador.", singular: "franja horaria" },
};

function getName(entity: CatalogEntity) {
  return entity.name;
}

function getDetail(entity: CatalogEntity, kind: CatalogKind) {
  if (kind === "academicYears") return (entity as AcademicYear).active ? "Activo" : String((entity as AcademicYear).year);
  if (kind === "timeSlots") {
    const slot = entity as TimeSlot;
    return `${slot.startTime}–${slot.endTime} · orden ${slot.order}`;
  }
  if ("abbreviation" in entity && entity.abbreviation) return entity.abbreviation;
  if ("active" in entity) return entity.active ? "Activo" : "Inactivo";
  return "Disponible en el prototipo";
}

export function CatalogPage({ kind }: { kind: CatalogKind }) {
  const { snapshot, loading, error, refresh } = usePrototypeData();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<CatalogEntity | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CatalogEntity | null>(null);
  const [name, setName] = useState("");
  const [secondary, setSecondary] = useState("");
  const [relationId, setRelationId] = useState("");
  const [color, setColor] = useState(DEFAULT_CLASS_COLOR);
  const [active, setActive] = useState(true);

  const values = useMemo(() => {
    const source = snapshot?.[kind] ?? [];
    return source.filter((item) => getName(item).toLocaleLowerCase("es").includes(query.trim().toLocaleLowerCase("es")));
  }, [snapshot, kind, query]);

  function openForm(entity?: CatalogEntity) {
    setEditing(entity ?? null);
    setName(entity?.name ?? "");
    if (kind === "academicYears") setSecondary(String((entity as AcademicYear | undefined)?.year ?? 2026));
    else if (kind === "timeSlots") setSecondary(String((entity as TimeSlot | undefined)?.startTime ?? "08:00"));
    else setSecondary(("abbreviation" in (entity ?? {}) ? (entity as Institution | Subject).abbreviation : "") ?? "");
    if (kind === "institutions") setRelationId(String((entity as Institution | undefined)?.locationId ?? snapshot?.locations[0]?.id ?? ""));
    if (kind === "groups") setRelationId(String((entity as StudentGroup | undefined)?.institutionId ?? snapshot?.institutions[0]?.id ?? ""));
    if (entity && "color" in entity) setColor(entity.color ?? DEFAULT_CLASS_COLOR);
    if (entity && "active" in entity) setActive(entity.active);
    setFormOpen(true);
  }

  async function save() {
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("El nombre es obligatorio.");
      return;
    }
    const now = scheduleApplication.nowIso();
    const id = editing?.id ?? scheduleApplication.generateId();
    try {
      let result;
      if (kind === "academicYears") {
        const year = Number(secondary);
        if (!Number.isInteger(year)) return void toast.error("Ingresá un año válido.");
        result = await scheduleApplication.saveAcademicYear({ id: id as AcademicYear["id"], name: trimmedName, year, active, createdAt: "createdAt" in (editing ?? {}) ? (editing as AcademicYear).createdAt : now, updatedAt: now });
      } else if (kind === "locations") {
        result = await scheduleApplication.saveLocation({ id: id as Location["id"], name: trimmedName, createdAt: "createdAt" in (editing ?? {}) ? (editing as Location).createdAt : now, updatedAt: now });
      } else if (kind === "institutions") {
        if (!relationId) return void toast.error("Seleccioná una localidad.");
        result = await scheduleApplication.saveInstitution({ id: id as Institution["id"], name: trimmedName, abbreviation: secondary.trim() || undefined, locationId: relationId as Institution["locationId"], color, createdAt: "createdAt" in (editing ?? {}) ? (editing as Institution).createdAt : now, updatedAt: now });
      } else if (kind === "subjects") {
        result = await scheduleApplication.saveSubject({ id: id as Subject["id"], name: trimmedName, abbreviation: secondary.trim() || undefined, color, createdAt: "createdAt" in (editing ?? {}) ? (editing as Subject).createdAt : now, updatedAt: now });
      } else if (kind === "groups") {
        if (!relationId) return void toast.error("Seleccioná una institución.");
        result = await scheduleApplication.saveGroup({ id: id as StudentGroup["id"], name: trimmedName, institutionId: relationId as StudentGroup["institutionId"], color, active, createdAt: "createdAt" in (editing ?? {}) ? (editing as StudentGroup).createdAt : now, updatedAt: now });
      } else {
        const current = editing as TimeSlot | null;
        const startTime = parseLocalTime(secondary);
        const endTime = parseLocalTime(relationId || "09:30");
        if (!startTime.ok || !endTime.ok) return void toast.error("Ingresá horas válidas.");
        result = await scheduleApplication.saveTimeSlot({ id: id as TimeSlot["id"], name: trimmedName, startTime: startTime.value, endTime: endTime.value, order: current?.order ?? (snapshot?.timeSlots.length ?? 0) + 1, active });
      }
      if (!result.ok) return void toast.error(result.error.message);
      await refresh();
      setFormOpen(false);
      toast.success(`${metadata[kind].singular} guardado correctamente.`);
    } catch {
      toast.error("No se pudo guardar el registro simulado.");
    }
  }

  async function remove() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    const result =
      kind === "academicYears" ? await scheduleApplication.deleteAcademicYear(id as AcademicYear["id"]) :
      kind === "locations" ? await scheduleApplication.deleteLocation(id as Location["id"]) :
      kind === "institutions" ? await scheduleApplication.deleteInstitution(id as Institution["id"]) :
      kind === "subjects" ? await scheduleApplication.deleteSubject(id as Subject["id"]) :
      kind === "groups" ? await scheduleApplication.deleteGroup(id as StudentGroup["id"]) :
      await scheduleApplication.deleteTimeSlot(id as TimeSlot["id"]);
    if (!result.ok) {
      toast.error(result.error.message);
      return;
    }
    await refresh();
    setDeleteTarget(null);
    toast.success("Registro eliminado del prototipo.");
  }

  const info = metadata[kind];
  if (loading) return <FeedbackState kind="loading" />;
  if (error || !snapshot) return <FeedbackState kind="error" onRetry={() => void refresh()} />;

  return (
    <div className="space-y-7 pb-8">
      <PageHeader title={info.title} description={info.description} actions={<Button onClick={() => openForm()}><Plus aria-hidden="true" />Agregar</Button>} />
      <Card className="border-0 shadow-card">
        <CardHeader className="border-b">
          <CardTitle>Registros del prototipo</CardTitle>
          <CardDescription>Los cambios permanecen en memoria mientras la aplicación siga abierta.</CardDescription>
        </CardHeader>
        <CardContent>
          <Label htmlFor={`search-${kind}`} className="sr-only">Buscar</Label>
          <div className="relative mb-5 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground" aria-hidden="true" />
            <Input id={`search-${kind}`} value={query} onChange={(event) => setQuery(event.target.value)} className="pl-10" placeholder={`Buscar ${info.title.toLocaleLowerCase("es")}…`} />
          </div>
          {values.length === 0 ? <FeedbackState kind={query ? "no-results" : "empty"} /> : (
            <div className="grid gap-3 lg:grid-cols-2">
              {values.map((entity) => (
                <article key={entity.id} className="flex min-w-0 items-center gap-3 rounded-2xl border bg-background p-4">
                  {"color" in entity ? <span className="size-4 shrink-0 rounded-full border" style={{ backgroundColor: entity.color }} aria-label={`Color configurado para ${entity.name}`} /> : null}
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold">{getName(entity)}</h2>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{getDetail(entity, kind)}</p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => openForm(entity)} aria-label={`Editar ${entity.name}`}><Pencil aria-hidden="true" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(entity)} aria-label={`Eliminar ${entity.name}`}><Trash2 aria-hidden="true" /></Button>
                </article>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar" : "Agregar"} {info.singular}</DialogTitle>
            <DialogDescription>Formulario simple conectado al repositorio en memoria.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2"><Label htmlFor="catalog-name">Nombre</Label><Input id="catalog-name" value={name} onChange={(event) => setName(event.target.value)} autoFocus /></div>
            {kind === "academicYears" ? <div className="grid gap-2"><Label htmlFor="catalog-year">Año</Label><Input id="catalog-year" type="number" value={secondary} onChange={(event) => setSecondary(event.target.value)} /></div> : null}
            {kind === "institutions" || kind === "subjects" ? <div className="grid gap-2"><Label htmlFor="catalog-abbreviation">Abreviatura (opcional)</Label><Input id="catalog-abbreviation" value={secondary} onChange={(event) => setSecondary(event.target.value)} /></div> : null}
            {kind === "institutions" ? <div className="grid gap-2"><Label>Localidad</Label><Select value={relationId} onValueChange={setRelationId}><SelectTrigger className="w-full"><SelectValue placeholder="Seleccionar" /></SelectTrigger><SelectContent>{snapshot.locations.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></div> : null}
            {kind === "groups" ? <div className="grid gap-2"><Label>Institución</Label><Select value={relationId} onValueChange={setRelationId}><SelectTrigger className="w-full"><SelectValue placeholder="Seleccionar" /></SelectTrigger><SelectContent>{snapshot.institutions.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></div> : null}
            {kind === "timeSlots" ? <div className="grid grid-cols-2 gap-3"><div className="grid gap-2"><Label htmlFor="starts-at">Inicio</Label><Input id="starts-at" type="time" value={secondary} onChange={(event) => setSecondary(event.target.value)} /></div><div className="grid gap-2"><Label htmlFor="ends-at">Fin</Label><Input id="ends-at" type="time" value={relationId || "09:30"} onChange={(event) => setRelationId(event.target.value)} /></div></div> : null}
            {kind === "institutions" || kind === "subjects" || kind === "groups" ? <div className="grid gap-2"><Label htmlFor="catalog-color">Color sugerido</Label><Input id="catalog-color" type="color" value={color} onChange={(event) => setColor(event.target.value)} className="w-full" /></div> : null}
            {kind === "academicYears" || kind === "groups" || kind === "timeSlots" ? <label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />Activo</label> : null}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button><Button onClick={() => void save()}>Guardar</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>¿Eliminar {info.singular}?</AlertDialogTitle><AlertDialogDescription>Se quitará “{deleteTarget?.name}” de esta sesión simulada.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => void remove()}>Eliminar</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
