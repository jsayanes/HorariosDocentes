"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { scheduleApplication } from "@/config/prototype-composition";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import type { BaseClass, EffectiveWeek } from "@/domain/schedule/types";
import type { DayOfWeek } from "@/domain/schedule/value-objects/day-of-week";
import { DAYS_OF_WEEK } from "@/domain/schedule/value-objects/day-of-week";
import { PageHeader } from "@/presentation/components/layout/page-header";
import { FeedbackState } from "@/presentation/components/states/feedback-state";
import { ScheduleGrid } from "@/presentation/features/schedule/components/schedule-grid";
import { usePrototypeData } from "@/presentation/providers/prototype-data-provider";

export function BaseSchedule() {
  const { snapshot, loading, error, refresh } = usePrototypeData();
  const [yearId, setYearId] = useState("");
  const [baseWeek, setBaseWeek] = useState<EffectiveWeek | null>(null);
  const [editing, setEditing] = useState<BaseClass | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BaseClass | null>(null);
  const [day, setDay] = useState<DayOfWeek>("monday");
  const [slotId, setSlotId] = useState("");
  const [groupId, setGroupId] = useState("");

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

  function openForm(value?: BaseClass) {
    setEditing(value ?? null);
    setDay(value?.dayOfWeek ?? "monday");
    setSlotId(String(value?.timeSlotId ?? snapshot?.timeSlots[0]?.id ?? ""));
    setGroupId(String(value?.groupId ?? snapshot?.groups[0]?.id ?? ""));
    setFormOpen(true);
  }

  async function save() {
    if (!snapshot || !selectedYearId || !slotId || !groupId) return;
    const group = snapshot.groups.find((item) => item.id === groupId);
    const subject = snapshot.subjects.find((item) => item.id === group?.subjectId);
    const institution = snapshot.institutions.find((item) => item.id === group?.institutionId);
    if (!group || !subject || !institution) return void toast.error("El grupo debe tener materia e institución.");
    const now = scheduleApplication.nowIso();
    const value: BaseClass = {
      id: editing?.id ?? scheduleApplication.generateId<BaseClass["id"]>(),
      academicYearId: selectedYearId as BaseClass["academicYearId"],
      groupId: group.id,
      subjectId: subject.id,
      institutionId: institution.id,
      dayOfWeek: day,
      timeSlotId: slotId as BaseClass["timeSlotId"],
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };
    const result = await scheduleApplication.saveBaseClass(value);
    if (!result.ok) return void toast.error(result.error.message);
    await refresh();
    setFormOpen(false);
    toast.success("Clase base guardada.");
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
  if (error || !snapshot || !baseWeek) return <FeedbackState kind="error" onRetry={() => void refresh()} />;

  return (
    <div className="space-y-7 pb-8">
      <PageHeader title="Horario base" description="La organización habitual que sirve de punto de partida. Los cambios semanales nunca alteran esta vista." actions={<Button onClick={() => openForm()}><Plus aria-hidden="true" />Agregar clase base</Button>} />
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4">
        <Label>Año lectivo</Label>
        <Select value={String(selectedYearId)} onValueChange={setYearId}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{snapshot.academicYears.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>
        <p className="text-sm text-muted-foreground">{baseWeek.classes.length} clases habituales</p>
      </div>
      <ScheduleGrid
        classes={baseWeek.classes}
        timeSlots={snapshot.timeSlots}
        onEdit={(value) => {
          const base = snapshot.baseClasses.find((item) => item.id === value.baseClassId);
          if (base) openForm(base);
        }}
        onCancel={(value) => {
          const base = snapshot.baseClasses.find((item) => item.id === value.baseClassId);
          if (base) setDeleteTarget(base);
        }}
        secondaryActionLabel="Eliminar"
      />

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Editar clase base" : "Agregar clase base"}</DialogTitle><DialogDescription>La validación impide solapamientos reales del mismo día y permite horarios consecutivos.</DialogDescription></DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2"><Label>Grupo</Label><Select value={groupId} onValueChange={setGroupId}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{snapshot.groups.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid gap-2"><Label>Día</Label><Select value={day} onValueChange={(value) => setDay(value as DayOfWeek)}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{DAYS_OF_WEEK.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid gap-2"><Label>Franja</Label><Select value={slotId} onValueChange={setSlotId}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{snapshot.timeSlots.map((item) => <SelectItem key={item.id} value={item.id}>{item.name} · {item.startTime}–{item.endTime}</SelectItem>)}</SelectContent></Select></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button><Button onClick={() => void save()}>Guardar clase</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>¿Eliminar clase base?</AlertDialogTitle><AlertDialogDescription>Se quitará de todas las semanas que dependan de este horario.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => void remove()}>Eliminar</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
