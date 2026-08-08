"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { scheduleApplication } from "@/config/prototype-composition";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import type { BaseClass, EffectiveWeek, ScheduleGridSettings } from "@/domain/schedule/types";
import { durationInMinutes, shiftLocalTime } from "@/domain/schedule/time-utils";
import type { DayOfWeek } from "@/domain/schedule/value-objects/day-of-week";
import { parseLocalTime } from "@/domain/schedule/value-objects/local-time";
import { PageHeader } from "@/presentation/components/layout/page-header";
import { FeedbackState } from "@/presentation/components/states/feedback-state";
import { ScheduleGrid } from "@/presentation/features/schedule/components/schedule-grid";
import { BaseClassForm } from "@/presentation/features/schedule/components/base-class-form";
import { WeekendVisibilityControl } from "@/presentation/features/schedule/components/weekend-visibility-control";
import { ScheduleShareDialog } from "@/presentation/features/sharing/schedule-share-dialog";
import type { BaseClassFormValues } from "@/presentation/features/schedule/schedule-schemas";
import { splitClassTime } from "@/presentation/features/schedule/split-class-time";
import { ScheduleDndContext, type ScheduleMoveRequest } from "@/presentation/features/schedule/dnd/schedule-dnd-context";
import { usePrototypeData } from "@/presentation/providers/prototype-data-provider";

export function BaseSchedule() {
  const router = useRouter();
  const { snapshot, loading, error, refresh } = usePrototypeData();
  const [yearId, setYearId] = useState("");
  const [baseWeek, setBaseWeek] = useState<EffectiveWeek | null>(null);
  const [editing, setEditing] = useState<BaseClass | null>(null);
  const [duplicateSource, setDuplicateSource] = useState<BaseClass | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BaseClass | null>(null);
  const [gridSettings, setGridSettings] = useState<ScheduleGridSettings>({
    activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
  });
  const [savingVisibleDays, setSavingVisibleDays] = useState(false);

  const selectedYearId = yearId || snapshot?.academicYears.find((item) => item.active)?.id || snapshot?.academicYears[0]?.id || "";
  useEffect(() => {
    if (!selectedYearId) return;
    let active = true;
    scheduleApplication
      .getBaseWeek(selectedYearId as BaseClass["academicYearId"])
      .then((result) => {
        if (active && result.ok) setBaseWeek(result.value);
      });
    return () => {
      active = false;
    };
  }, [selectedYearId, snapshot]);

  useEffect(() => {
    let active = true;
    void scheduleApplication.getScheduleGridSettings().then((result) => {
      if (active && result.ok) setGridSettings(result.value);
    });
    return () => {
      active = false;
    };
  }, []);

  async function setWeekendDayVisible(day: DayOfWeek, visible: boolean) {
    const previousSettings = gridSettings;
    const activeDays: ScheduleGridSettings["activeDays"] = visible
      ? gridSettings.activeDays.includes(day)
        ? gridSettings.activeDays
        : [...gridSettings.activeDays, day]
      : gridSettings.activeDays.filter((value) => value !== day);
    setGridSettings({ activeDays });
    setSavingVisibleDays(true);
    try {
      const result = await scheduleApplication.saveScheduleGridSettings({ activeDays });
      if (!result.ok) {
        setGridSettings(previousSettings);
        toast.error(result.error.message);
        return;
      }
      setGridSettings(result.value);
      const label = day === "saturday" ? "Sábado" : "Domingo";
      toast.success(`${label} ${visible ? "visible" : "oculto"} en el horario base.`);
    } finally {
      setSavingVisibleDays(false);
    }
  }

  async function hideWeekend() {
    const previousSettings = gridSettings;
    const activeDays = gridSettings.activeDays.filter(
      (day) => day !== "saturday" && day !== "sunday",
    );
    setGridSettings({ activeDays });
    setSavingVisibleDays(true);
    try {
      const result = await scheduleApplication.saveScheduleGridSettings({ activeDays });
      if (!result.ok) {
        setGridSettings(previousSettings);
        return void toast.error(result.error.message);
      }
      setGridSettings(result.value);
      toast.success("Sábado y domingo ocultos del horario base.");
    } finally {
      setSavingVisibleDays(false);
    }
  }

  function openForm(value?: BaseClass) {
    setEditing(value ?? null);
    setDuplicateSource(null);
    setFormOpen(true);
  }

  async function save(data: BaseClassFormValues) {
    if (!snapshot) return false;
    const group = snapshot.groups.find((item) => item.id === data.groupId);
    const subject = snapshot.subjects.find((item) => item.id === group?.subjectId);
    const institution = snapshot.institutions.find((item) => item.id === group?.institutionId);
    if (!group || !subject || !institution) { toast.error("El grupo debe tener materia e institución."); return false; }
    const now = scheduleApplication.nowIso();
    const startTime = parseLocalTime(data.startTime);
    const endTime = parseLocalTime(data.endTime);
    if (!startTime.ok || !endTime.ok) {
      toast.error("Ingresá un horario válido.");
      return false;
    }
    const value: BaseClass = {
      id: editing?.id ?? scheduleApplication.generateId<BaseClass["id"]>(),
      academicYearId: data.academicYearId as BaseClass["academicYearId"],
      groupId: group.id,
      subjectId: subject.id,
      institutionId: institution.id,
      dayOfWeek: data.dayOfWeek as DayOfWeek,
      timeSlotId: data.timeSlotId as BaseClass["timeSlotId"],
      startTime: startTime.value,
      endTime: endTime.value,
      color: data.color || undefined,
      notes: data.notes || undefined,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };
    const segments = splitClassTime(value.startTime!, value.endTime!, { mode: data.splitMode, minutes: Number(data.splitMinutes), breakMinutes: Number(data.breakMinutes) });
    if (segments.length === 1) {
      const result = await scheduleApplication.saveBaseClass(value);
      if (!result.ok) { toast.error(result.error.code === "SCHEDULE_OVERLAP" ? "No se puede guardar: el horario se superpone con otra clase." : result.error.message); return false; }
    } else {
      for (const [index, segment] of segments.entries()) {
        const result = await scheduleApplication.saveBaseClass({
          ...value,
          id: index === 0 && editing ? editing.id : scheduleApplication.generateId<BaseClass["id"]>(),
          createdAt: index === 0 && editing ? editing.createdAt : now,
          startTime: segment.startTime as BaseClass["startTime"],
          endTime: segment.endTime as BaseClass["endTime"],
        });
        if (!result.ok) { toast.error(result.error.code === "SCHEDULE_OVERLAP" ? "No se puede guardar: el horario se superpone con otra clase." : result.error.message); return false; }
      }
    }
    await refresh();
    setFormOpen(false);
    setDuplicateSource(null);
    toast.success("Clase base guardada.");
    return true;
  }

  function duplicate(value: EffectiveWeek["classes"][number]) {
    const base = snapshot?.baseClasses.find((item) => item.id === value.baseClassId);
    if (!base) return;
    setEditing(null);
    setDuplicateSource({
      ...base,
      startTime: value.startTime,
      endTime: value.endTime,
    });
    setFormOpen(true);
  }

  async function resize(
    value: EffectiveWeek["classes"][number],
    edge: "start" | "end",
    deltaMinutes: number,
  ) {
    const base = snapshot?.baseClasses.find((item) => item.id === value.baseClassId);
    if (!base) return;
    const nextStart = edge === "start" ? shiftLocalTime(value.startTime, deltaMinutes) : value.startTime;
    const nextEnd = edge === "end" ? shiftLocalTime(value.endTime, deltaMinutes) : value.endTime;
    if (!nextStart || !nextEnd) {
      toast.error("El horario debe permanecer dentro del mismo día.");
      return;
    }
    const result = await scheduleApplication.saveBaseClass({
      ...base,
      startTime: nextStart,
      endTime: nextEnd,
    });
    if (!result.ok) {
      toast.error(result.error.code === "SCHEDULE_OVERLAP" ? "No se puede redimensionar: el horario se superpone con otra clase." : result.error.message);
      return;
    }
    await refresh();
    toast.success(`Duración actualizada: ${nextStart}–${nextEnd}.`);
  }

  async function moveBaseClass({ source, destination }: ScheduleMoveRequest) {
    if (!snapshot || !source.baseClassId) return;
    const base = snapshot.baseClasses.find((item) => item.id === source.baseClassId);
    const destinationSlot = snapshot.timeSlots.find((item) => item.id === destination.timeSlotId && item.active);
    if (!base || !destinationSlot) return;
    const endTime = shiftLocalTime(destinationSlot.startTime, durationInMinutes(source.startTime, source.endTime));
    if (!endTime) {
      toast.error("El movimiento debe terminar dentro del mismo día.");
      return;
    }
    const result = await scheduleApplication.saveBaseClass({
      ...base,
      dayOfWeek: destination.dayOfWeek,
      timeSlotId: destinationSlot.id,
      startTime: destinationSlot.startTime,
      endTime,
      updatedAt: scheduleApplication.nowIso(),
    });
    if (!result.ok) {
      toast.error(result.error.code === "SCHEDULE_OVERLAP" ? "No se puede mover: el horario se superpone con otra clase." : result.error.message);
      return;
    }
    await refresh();
    toast.success("Clase base movida.");
  }

  async function remove() {
    if (!deleteTarget) return;
    const result = await scheduleApplication.deleteBaseClass(deleteTarget.id);
    if (!result.ok) return void toast.error(result.error.message);
    await refresh();
    setDeleteTarget(null);
    toast.success("Clase eliminada del horario base.");
  }

  if (loading) return <FeedbackState kind="loading" />;
  if (error || !snapshot) return <FeedbackState kind="error" onRetry={() => void refresh()} />;
  if (snapshot.academicYears.length === 0) {
    return <div className="space-y-7 pb-8"><PageHeader title="Horario base" description="Empezá creando los datos de tu primera clase." /><section className="rounded-2xl border border-dashed bg-muted/30 p-8 text-center"><h2 className="text-lg font-semibold">Todavía no hay clases para organizar</h2><p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">Completá un recorrido corto con tu institución, materia, grupo y primera clase. Las franjas horarias ya están preparadas.</p><Button className="mt-5" onClick={() => router.push("/comenzar")}><Plus aria-hidden="true" />Crear mi primera clase</Button></section></div>;
  }
  if (!baseWeek) return <FeedbackState kind="loading" />;

  return (
    <div className="space-y-7 pb-8">
      <PageHeader title="Horario base" description="La organización habitual que sirve de punto de partida. Los cambios semanales nunca alteran esta vista." actions={<><ScheduleShareDialog academicYear={snapshot.academicYears.find((item) => item.id === selectedYearId)?.year} scheduleType="base" /><Button onClick={() => openForm()}><Plus aria-hidden="true" />Agregar clase base</Button></>} />
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4">
        <Label>Año lectivo</Label>
        <Select value={String(selectedYearId)} onValueChange={setYearId}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{snapshot.academicYears.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>
        <p className="text-sm text-muted-foreground">{baseWeek.classes.length} clases habituales</p>
      </div>
      <WeekendVisibilityControl
        activeDays={gridSettings.activeDays}
        disabled={savingVisibleDays}
        onToggle={(day, visible) => void setWeekendDayVisible(day, visible)}
        onReset={() => void hideWeekend()}
      />
      {baseWeek.classes.length === 0 ? (
        <p role="status" className="rounded-xl border border-dashed bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          Todavía no hay clases en el horario base. Agregá la primera clase para empezar.
        </p>
      ) : null}
      {baseWeek.classes.length > 0 ? <ScheduleDndContext classes={baseWeek.classes} timeSlotIds={snapshot.timeSlots.filter((slot) => slot.active).sort((first, second) => first.order - second.order).map((slot) => slot.id)} onMoveRequested={moveBaseClass}>
        <ScheduleGrid
          classes={baseWeek.classes}
          timeSlots={snapshot.timeSlots}
          hideUnusedTimeSlots={false}
          activeDays={gridSettings.activeDays}
          onEdit={(value) => {
            const base = snapshot.baseClasses.find((item) => item.id === value.baseClassId);
            if (base) openForm(base);
          }}
          onDuplicate={duplicate}
          onResize={(value, edge, deltaMinutes) => void resize(value, edge, deltaMinutes)}
          onCancel={(value) => {
            const base = snapshot.baseClasses.find((item) => item.id === value.baseClassId);
            if (base) setDeleteTarget(base);
          }}
          secondaryActionLabel="Eliminar"
        />
      </ScheduleDndContext> : <ScheduleGrid classes={baseWeek.classes} timeSlots={snapshot.timeSlots} hideUnusedTimeSlots={false} activeDays={gridSettings.activeDays} />}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Editar clase base" : duplicateSource ? "Duplicar clase base" : "Agregar clase base"}</DialogTitle><DialogDescription>{duplicateSource ? "Elegí otro día u horario libre antes de guardar la copia." : "La validación impide solapamientos reales del mismo día y permite horarios consecutivos."}</DialogDescription></DialogHeader>
          <BaseClassForm value={editing ?? duplicateSource} academicYears={snapshot.academicYears} groups={snapshot.groups} subjects={snapshot.subjects} institutions={snapshot.institutions} locations={snapshot.locations} timeSlots={snapshot.timeSlots} onSubmit={save} onCatalogChanged={refresh} onCancel={() => { setFormOpen(false); setDuplicateSource(null); }} />
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>¿Eliminar clase base?</AlertDialogTitle><AlertDialogDescription>También se eliminarán los cambios semanales asociados a esta clase. No se modificarán otras clases ni catálogos.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => void remove()}>Eliminar</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
