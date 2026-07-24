"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { scheduleApplication } from "@/config/prototype-composition";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { addWeeks, getWeekRangeLabel, getWeekStart } from "@/domain/schedule/dates";
import type { EffectiveClass, EffectiveWeek, WeeklyChange } from "@/domain/schedule/types";
import type { DayOfWeek } from "@/domain/schedule/value-objects/day-of-week";
import { DAYS_OF_WEEK } from "@/domain/schedule/value-objects/day-of-week";
import { PageHeader } from "@/presentation/components/layout/page-header";
import { FeedbackState } from "@/presentation/components/states/feedback-state";
import { ScheduleGrid } from "@/presentation/features/schedule/components/schedule-grid";
import { usePrototypeData } from "@/presentation/providers/prototype-data-provider";
import { logger } from "@/shared/logging/logger";

type EditorState = { mode: "move" | "extra"; value?: EffectiveClass } | null;

export function SchedulePlanner() {
  const { snapshot, loading, error, refresh } = usePrototypeData();
  const [weekStart, setWeekStart] = useState(() => getWeekStart(new Date()));
  const [week, setWeek] = useState<EffectiveWeek | null>(null);
  const [weekLoading, setWeekLoading] = useState(true);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [editor, setEditor] = useState<EditorState>(null);
  const [day, setDay] = useState<DayOfWeek>("monday");
  const [slotId, setSlotId] = useState("");
  const [groupId, setGroupId] = useState("");

  async function loadWeek() {
    setWeekLoading(true);
    try {
      const result = await scheduleApplication.getEffectiveWeek(weekStart);
      if (result.ok) setWeek(result.value);
    } finally {
      setWeekLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    scheduleApplication.getEffectiveWeek(weekStart)
      .then((result) => {
        if (active && result.ok) setWeek(result.value);
      })
      .finally(() => {
        if (active) setWeekLoading(false);
      });
    return () => {
      active = false;
    };
  }, [weekStart]);

  const activeYear = snapshot?.academicYears.find((item) => item.active);
  const changeCount = week?.changes.length ?? 0;
  const summary = useMemo(() => ({
    moved: week?.classes.filter((item) => item.status === "moved").length ?? 0,
    extras: week?.classes.filter((item) => item.status === "extra").length ?? 0,
    canceled: week?.cancellations.length ?? 0,
  }), [week]);

  function openEditor(mode: "move" | "extra", value?: EffectiveClass) {
    setEditor({ mode, value });
    setDay(value?.dayOfWeek ?? "monday");
    setSlotId(String(value?.timeSlot.id ?? snapshot?.timeSlots[0]?.id ?? ""));
    setGroupId(String(value?.group.id ?? snapshot?.groups[0]?.id ?? ""));
  }

  async function saveEditor() {
    if (!snapshot || !editor || !slotId) return;
    const now = scheduleApplication.nowIso();
    let result;
    if (editor.mode === "move" && editor.value?.baseClassId) {
      result = await scheduleApplication.moveClassForWeek({
        type: "move",
        weekStart,
        baseClassId: editor.value.baseClassId,
        targetDayOfWeek: day,
        targetTimeSlotId: slotId as Extract<WeeklyChange, { type: "move" }>["targetTimeSlotId"],
      });
    } else {
      const group = snapshot.groups.find((item) => item.id === groupId);
      const subject = snapshot.subjects.find((item) => item.id === group?.subjectId);
      const institution = snapshot.institutions.find((item) => item.id === group?.institutionId);
      if (!activeYear || !group || !subject || !institution) return void toast.error("Seleccioná un grupo completo.");
      const draft = {
        type: "extra",
        weekStart,
        academicYearId: activeYear.id,
        groupId: group.id,
        subjectId: subject.id,
        institutionId: institution.id,
        dayOfWeek: day,
        timeSlotId: slotId as typeof snapshot.timeSlots[number]["id"],
        notes: "Clase extraordinaria creada en el prototipo.",
      } as const;
      result =
        editor.value?.status === "extra"
          ? await scheduleApplication.updateWeeklyChange({
              ...draft,
              id: editor.value.sourceId as WeeklyChange["id"],
              createdAt: now,
              updatedAt: now,
            })
          : await scheduleApplication.createExtraClassForWeek(draft);
    }
    if (!result.ok) return void toast.error(result.error.message);
    setEditor(null);
    await refresh();
    await loadWeek();
    toast.success(editor.mode === "move" ? "Movimiento semanal guardado." : "Clase extraordinaria guardada.");
  }

  async function cancelClass(value: EffectiveClass) {
    if (!value.baseClassId) return;
    const result = await scheduleApplication.cancelClassForWeek({
      type: "cancellation",
      weekStart,
      baseClassId: value.baseClassId,
      notes: "Cancelada desde el prototipo.",
    });
    if (!result.ok) return void toast.error(result.error.message);
    await refresh();
    await loadWeek();
    toast.success("Clase cancelada únicamente para esta semana.");
  }

  async function deleteChange(value: EffectiveClass | EffectiveWeek["cancellations"][number]) {
    const id = "changeId" in value ? value.changeId : value.sourceId;
    const result = await scheduleApplication.deleteWeeklyChange(id as WeeklyChange["id"]);
    if (!result.ok) return void toast.error(result.error.message);
    await refresh();
    await loadWeek();
    toast.success("Cambio semanal eliminado.");
  }

  async function restore(simulateFailure = false) {
    if (simulateFailure) scheduleApplication.simulateNextRestoreFailure();
    try {
      const result = await scheduleApplication.restoreWeek(weekStart);
      if (!result.ok) throw result.error;
      await refresh();
      await loadWeek();
      setRestoreOpen(false);
      toast.success("Semana restaurada al horario base.");
    } catch (cause) {
      logger.info("Fallo simulado de restauración controlado", { cause, weekStart });
      toast.error("No se pudo restaurar. El horario anterior se conservó.");
    }
  }

  if (loading || weekLoading) return <FeedbackState kind="loading" />;
  if (error || !snapshot || !week) return <FeedbackState kind="error" onRetry={() => void refresh()} />;

  return (
    <div className="space-y-7 pb-8">
      <PageHeader
        eyebrow={activeYear?.name}
        title="Planificador semanal"
        description="Horario efectivo: combina la base con movimientos, cancelaciones y clases extraordinarias de la semana."
        actions={<><Button variant="outline" onClick={() => setRestoreOpen(true)} disabled={changeCount === 0}><RotateCcw aria-hidden="true" />Restaurar semana</Button><Button onClick={() => openEditor("extra")}><CalendarPlus aria-hidden="true" />Clase extraordinaria</Button></>}
      />
      <Card className="border-0 shadow-card">
        <CardHeader className="border-b">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div><CardTitle>{getWeekRangeLabel(weekStart)}</CardTitle><CardDescription>{week.classes.length} clases visibles · {changeCount} cambios temporales</CardDescription></div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="icon" onClick={() => setWeekStart(addWeeks(weekStart, -1))} aria-label="Semana anterior"><ChevronLeft aria-hidden="true" /></Button>
              <Button variant="outline" onClick={() => setWeekStart(getWeekStart(new Date()))}>Hoy</Button>
              <Button variant="outline" size="icon" onClick={() => setWeekStart(addWeeks(weekStart, 1))} aria-label="Semana siguiente"><ChevronRight aria-hidden="true" /></Button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2"><Badge variant="secondary">{summary.moved} movidas</Badge><Badge variant="secondary">{summary.canceled} canceladas</Badge><Badge variant="secondary">{summary.extras} extraordinarias</Badge></div>
        </CardHeader>
        <CardContent className="pt-1">
          <ScheduleGrid classes={week.classes} cancellations={week.cancellations} timeSlots={snapshot.timeSlots} onEdit={(value) => openEditor(value.status === "extra" ? "extra" : "move", value)} onCancel={(value) => void cancelClass(value)} onDeleteChange={(value) => void deleteChange(value)} />
        </CardContent>
      </Card>

      <Dialog open={Boolean(editor)} onOpenChange={(open) => !open && setEditor(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>{editor?.mode === "move" ? "Mover clase esta semana" : editor?.value ? "Editar clase extraordinaria" : "Agregar clase extraordinaria"}</DialogTitle><DialogDescription>Este cambio no modifica el horario base.</DialogDescription></DialogHeader>
          <div className="grid gap-4">
            {editor?.mode === "extra" ? <div className="grid gap-2"><Label>Grupo</Label><Select value={groupId} onValueChange={setGroupId}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{snapshot.groups.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></div> : null}
            <div className="grid gap-2"><Label>Día</Label><Select value={day} onValueChange={(value) => setDay(value as DayOfWeek)}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{DAYS_OF_WEEK.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid gap-2"><Label>Franja</Label><Select value={slotId} onValueChange={setSlotId}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{snapshot.timeSlots.map((item) => <SelectItem key={item.id} value={item.id}>{item.name} · {item.startTime}–{item.endTime}</SelectItem>)}</SelectContent></Select></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setEditor(null)}>Cancelar</Button><Button onClick={() => void saveEditor()}>Guardar cambio</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={restoreOpen} onOpenChange={setRestoreOpen}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>¿Restaurar esta semana?</AlertDialogTitle><AlertDialogDescription>Se eliminarán los {changeCount} movimientos, cancelaciones y clases extraordinarias de {getWeekRangeLabel(weekStart)}. El horario base no cambiará.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="sm:flex-wrap"><AlertDialogCancel>Cancelar</AlertDialogCancel><Button variant="outline" onClick={() => void restore(true)}>Simular fallo</Button><AlertDialogAction onClick={() => void restore()}>Restaurar semana</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
