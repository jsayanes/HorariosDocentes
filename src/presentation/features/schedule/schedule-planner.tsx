"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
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
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { addWeeks, getWeekRangeLabel, getWeekStart } from "@/domain/schedule/dates";
import type { DayOfWeek } from "@/domain/schedule/value-objects/day-of-week";
import { DAYS_OF_WEEK } from "@/domain/schedule/value-objects/day-of-week";
import type { EffectiveClass, EffectiveWeek, ScheduleGridSettings, WeeklyCancellation, WeeklyChange, WeeklyExtraClass, WeeklyMove } from "@/domain/schedule/types";
import { durationInMinutes, shiftLocalTime } from "@/domain/schedule/time-utils";
import { parseLocalTime } from "@/domain/schedule/value-objects/local-time";
import { PageHeader } from "@/presentation/components/layout/page-header";
import { FeedbackState } from "@/presentation/components/states/feedback-state";
import { ScheduleGrid } from "@/presentation/features/schedule/components/schedule-grid";
import { WeekendVisibilityControl } from "@/presentation/features/schedule/components/weekend-visibility-control";
import { ScheduleDndContext, type ScheduleMoveRequest } from "@/presentation/features/schedule/dnd/schedule-dnd-context";
import { decodeScheduleDroppableId } from "@/presentation/features/schedule/dnd/schedule-dnd-ids";
import { buildDragCancelAnnouncement, buildDragOverAnnouncement, buildDragStartAnnouncement, buildIgnoredAnnouncement, buildOverlapAnnouncement, buildRepositoryErrorAnnouncement, buildSavingAnnouncement, buildSuccessAnnouncement, buildOutsideAnnouncement } from "@/presentation/features/schedule/dnd/schedule-dnd-announcements";
import { ScheduleDndDebugPanel, type ScheduleDndDebugState } from "@/presentation/features/schedule/dnd/schedule-dnd-debug-panel";
import { ScheduleShareDialog } from "@/presentation/features/sharing/schedule-share-dialog";
import { WeeklyMoveForm } from "@/presentation/features/schedule/components/weekly-move-form";
import { WeeklyCancellationForm } from "@/presentation/features/schedule/components/weekly-cancellation-form";
import { WeeklyExtraClassForm } from "@/presentation/features/schedule/components/weekly-extra-class-form";
import { WeeklyChangeDeleteDialog } from "@/presentation/features/schedule/components/weekly-change-delete-dialog";
import type { WeeklyMoveFormValues } from "@/presentation/features/schedule/schedule-schemas";
import type { WeeklyCancellationFormValues } from "@/presentation/features/schedule/schedule-schemas";
import type { WeeklyExtraClassFormValues } from "@/presentation/features/schedule/schedule-schemas";
import { splitClassTime } from "@/presentation/features/schedule/split-class-time";
import { usePrototypeData } from "@/presentation/providers/prototype-data-provider";
import { logger } from "@/shared/logging/logger";

type EditorState = { mode: "move" | "extra" | "cancellation"; value?: EffectiveClass } | null;

type PendingWeeklyChangeDeletion =
  | { type: "move"; change: WeeklyMove }
  | { type: "cancellation"; change: WeeklyCancellation }
  | { type: "extra"; change: WeeklyExtraClass }
  | null;

function getDayLabel(day: DayOfWeek) {
  return DAYS_OF_WEEK.find((item) => item.value === day)?.label ?? day;
}

export function SchedulePlanner() {
  const searchParams = useSearchParams();
  const debugEnabled = process.env.NODE_ENV === "development" && searchParams.get("dnd-debug") === "1";
  const [dndDebug, setDndDebug] = useState<ScheduleDndDebugState>({ dragStartActiveId: null, dragOverId: null, dragEndActiveId: null, dragEndOverId: null, result: "idle" });
  const [dndAnnouncement, setDndAnnouncement] = useState("");
  const draggedSourceRef = useRef<EffectiveClass | null>(null);
  const lastDndDestinationIdRef = useRef<string | null>(null);
  const { snapshot, loading, error, refresh, savePublicActiveDays } = usePrototypeData();
  const [weekStart, setWeekStart] = useState(() => getWeekStart(new Date()));
  const [week, setWeek] = useState<EffectiveWeek | null>(null);
  const [weekLoading, setWeekLoading] = useState(true);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restorePending, setRestorePending] = useState(false);
  const [restoreError, setRestoreError] = useState<string>();
  const [editor, setEditor] = useState<EditorState>(null);
  const [extraDraft, setExtraDraft] = useState<WeeklyExtraClass>();
  const [pendingDeletion, setPendingDeletion] = useState<PendingWeeklyChangeDeletion>(null);
  const [deletionPending, setDeletionPending] = useState(false);
  const [deletionError, setDeletionError] = useState<string>();
  const [savingScheduleItemIds, setSavingScheduleItemIds] = useState<Set<string>>(() => new Set());
  const [draggingScheduleItem, setDraggingScheduleItem] = useState(false);
  const [gridSettings, setGridSettings] = useState<ScheduleGridSettings>({ activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"] });
  const [savingVisibleDays, setSavingVisibleDays] = useState(false);
  const savingScheduleItemIdsRef = useRef(new Set<string>());
  const extraClassTriggerRef = useRef<HTMLButtonElement>(null);
  const returnFocusToExtraClassTriggerRef = useRef(false);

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

  useEffect(() => { void scheduleApplication.getScheduleGridSettings().then((result) => { if (result.ok) setGridSettings(result.value); }); }, []);

  async function saveVisibleDays(activeDays: ScheduleGridSettings["activeDays"]) {
    const previousSettings = gridSettings;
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
      savePublicActiveDays(result.value.activeDays);
      toast.success("Días visibles guardados.");
    } finally {
      setSavingVisibleDays(false);
    }
  }

  const activeYear = snapshot?.academicYears.find((item) => item.active);
  const changeCount = week?.changes.length ?? 0;
  const summary = useMemo(() => ({
    moved: week?.classes.filter((item) => item.status === "moved").length ?? 0,
    extras: week?.classes.filter((item) => item.status === "extra").length ?? 0,
    canceled: week?.cancellations.length ?? 0,
  }), [week]);

  function openEditor(mode: "move" | "extra" | "cancellation", value?: EffectiveClass) {
    setExtraDraft(undefined);
    setEditor({ mode, value });
  }

  function duplicateForWeek(value: EffectiveClass) {
    if (!activeYear) return;
    const now = scheduleApplication.nowIso();
    setExtraDraft({
      id: scheduleApplication.generateId<WeeklyExtraClass["id"]>(),
      type: "extra",
      weekStart,
      academicYearId: activeYear.id,
      groupId: value.group.id,
      subjectId: value.subject.id,
      institutionId: value.institution.id,
      dayOfWeek: value.dayOfWeek,
      timeSlotId: value.timeSlot.id,
      startTime: value.startTime,
      endTime: value.endTime,
      notes: value.notes,
      createdAt: now,
      updatedAt: now,
    });
    setEditor({ mode: "extra" });
  }

  async function saveDraggedMove({ source, destination }: ScheduleMoveRequest) {
    const savingKey = source.baseClassId ?? source.sourceId;
    if (!snapshot || !week || savingScheduleItemIdsRef.current.has(savingKey)) { setDndDebug((state) => ({ ...state, result: "ignored" })); return; }
    if (!snapshot.timeSlots.some((slot) => slot.id === destination.timeSlotId && slot.active)) return;
    savingScheduleItemIdsRef.current.add(savingKey);
    setDndAnnouncement(buildSavingAnnouncement(source));
    setDndDebug((state) => ({ ...state, result: "saving" }));
    setSavingScheduleItemIds(new Set(savingScheduleItemIdsRef.current));
    try {
      const extra = source.status === "extra"
        ? week.changes.find((change): change is WeeklyExtraClass => change.type === "extra" && change.id === source.sourceId)
        : undefined;
      const existingMove = source.baseClassId
        ? week.changes.find((change): change is WeeklyMove => change.type === "move" && change.baseClassId === source.baseClassId)
        : undefined;
      const destinationSlot = snapshot.timeSlots.find((slot) => slot.id === destination.timeSlotId);
      if (!destinationSlot) return;
      const duration = durationInMinutes(source.startTime, source.endTime);
      const targetEndTime = shiftLocalTime(destinationSlot.startTime, duration);
      if (!targetEndTime) {
        toast.error("El movimiento debe terminar dentro del mismo día.");
        return;
      }
      if (source.status === "extra" && !extra) {
        setDndDebug((state) => ({ ...state, result: "ignored" }));
        return;
      }
      const result = extra
        ? await scheduleApplication.updateWeeklyChange({ ...extra, dayOfWeek: destination.dayOfWeek, timeSlotId: destination.timeSlotId as WeeklyExtraClass["timeSlotId"], startTime: destinationSlot.startTime, endTime: targetEndTime })
        : existingMove
          ? await scheduleApplication.updateWeeklyChange({ ...existingMove, targetDayOfWeek: destination.dayOfWeek, targetTimeSlotId: destination.timeSlotId as WeeklyMove["targetTimeSlotId"], targetStartTime: destinationSlot.startTime, targetEndTime })
          : source.baseClassId
            ? await scheduleApplication.moveClassForWeek({ type: "move", weekStart, baseClassId: source.baseClassId, targetDayOfWeek: destination.dayOfWeek, targetTimeSlotId: destination.timeSlotId as WeeklyMove["targetTimeSlotId"], targetStartTime: destinationSlot.startTime, targetEndTime })
            : undefined;
      if (!result) return;
      if (!result.ok) {
        const overlap = result.error.code === "SCHEDULE_OVERLAP";
        setDndDebug((state) => ({ ...state, result: overlap ? "overlap" : "repository-error" })); toast.error(overlap ? "No se puede guardar: el horario se superpone con otra clase." : result.error.message);
        setDndAnnouncement(overlap ? buildOverlapAnnouncement(source) : buildRepositoryErrorAnnouncement(source));
        return;
      }
      await refresh();
      await loadWeek();
      toast.success(extra ? "Clase extraordinaria actualizada." : "Movimiento semanal guardado.");
      if (destinationSlot) setDndAnnouncement(buildSuccessAnnouncement(source, destination.dayOfWeek, destinationSlot));
      setDndDebug((state) => ({ ...state, result: "success" }));
    } finally {
      savingScheduleItemIdsRef.current.delete(savingKey);
      setSavingScheduleItemIds(new Set(savingScheduleItemIdsRef.current));
    }
  }

  async function saveExtra(data: WeeklyExtraClassFormValues) {
    if (!snapshot || !activeYear) return false;
    const existing = editor?.value?.status === "extra" ? week?.changes.find((change): change is WeeklyExtraClass => change.type === "extra" && change.id === editor.value?.sourceId) : undefined;
    const startTime = parseLocalTime(data.startTime); const endTime = parseLocalTime(data.endTime);
    if (!startTime.ok || !endTime.ok) { toast.error("Ingresá un horario válido."); return false; }
    const draft = { type: "extra" as const, weekStart, academicYearId: activeYear.id, groupId: data.groupId as WeeklyExtraClass["groupId"], subjectId: data.subjectId as WeeklyExtraClass["subjectId"], institutionId: data.institutionId as WeeklyExtraClass["institutionId"], dayOfWeek: data.dayOfWeek, timeSlotId: data.timeSlotId as WeeklyExtraClass["timeSlotId"], startTime: startTime.value, endTime: endTime.value, color: data.color || undefined, notes: data.notes || undefined };
    const segments = splitClassTime(startTime.value, endTime.value, { mode: data.splitMode, minutes: Number(data.splitMinutes), breakMinutes: Number(data.breakMinutes) });
    if (segments.length === 1) {
      const result = existing ? await scheduleApplication.updateWeeklyChange({ ...existing, ...draft }) : await scheduleApplication.createExtraClassForWeek(draft);
      if (!result.ok) { toast.error(result.error.code === "SCHEDULE_OVERLAP" ? "No se puede guardar: el horario se superpone con otra clase." : result.error.message); return false; }
    } else {
      for (const [index, segment] of segments.entries()) {
        const block = { ...draft, startTime: segment.startTime as WeeklyExtraClass["startTime"], endTime: segment.endTime as WeeklyExtraClass["endTime"] };
        const result = index === 0 && existing
          ? await scheduleApplication.updateWeeklyChange({ ...existing, ...block })
          : await scheduleApplication.createExtraClassForWeek(block);
        if (!result.ok) { toast.error(result.error.code === "SCHEDULE_OVERLAP" ? "No se puede guardar: el horario se superpone con otra clase." : result.error.message); return false; }
      }
    }
    setEditor(null); setExtraDraft(undefined); await refresh(); await loadWeek(); toast.success(existing ? "Clase extraordinaria actualizada." : "Clase extraordinaria guardada."); return true;
  }

  async function saveMove(data: WeeklyMoveFormValues) {
    if (!editor?.value?.baseClassId) return false;
    const startTime = parseLocalTime(data.startTime); const endTime = parseLocalTime(data.endTime);
    if (!startTime.ok || !endTime.ok) { toast.error("Ingresá un horario válido."); return false; }
    const existing = week?.changes.find((change): change is WeeklyMove => change.type === "move" && change.baseClassId === editor.value?.baseClassId);
    const result = existing ? await scheduleApplication.updateWeeklyChange({ ...existing, targetDayOfWeek: data.dayOfWeek, targetTimeSlotId: data.timeSlotId as WeeklyMove["targetTimeSlotId"], targetStartTime: startTime.value, targetEndTime: endTime.value, notes: data.notes || undefined }) : await scheduleApplication.moveClassForWeek({ type: "move", weekStart, baseClassId: editor.value.baseClassId, targetDayOfWeek: data.dayOfWeek, targetTimeSlotId: data.timeSlotId as WeeklyMove["targetTimeSlotId"], targetStartTime: startTime.value, targetEndTime: endTime.value, notes: data.notes || undefined });
    if (!result.ok) { toast.error(result.error.code === "SCHEDULE_OVERLAP" ? "No se puede guardar: el horario se superpone con otra clase." : result.error.message); return false; }
    setEditor(null); await refresh(); await loadWeek(); toast.success("Movimiento semanal guardado."); return true;
  }

  async function resizeWeeklyClass(value: EffectiveClass, edge: "start" | "end", deltaMinutes: number) {
    const nextStart = edge === "start" ? shiftLocalTime(value.startTime, deltaMinutes) : value.startTime;
    const nextEnd = edge === "end" ? shiftLocalTime(value.endTime, deltaMinutes) : value.endTime;
    if (!nextStart || !nextEnd) { toast.error("El horario debe permanecer dentro del mismo día."); return; }
    const extra = value.status === "extra"
      ? week?.changes.find((change): change is WeeklyExtraClass => change.type === "extra" && change.id === value.sourceId)
      : undefined;
    const move = value.baseClassId
      ? week?.changes.find((change): change is WeeklyMove => change.type === "move" && change.baseClassId === value.baseClassId)
      : undefined;
    const result = extra
      ? await scheduleApplication.updateWeeklyChange({ ...extra, startTime: nextStart, endTime: nextEnd })
      : move
        ? await scheduleApplication.updateWeeklyChange({ ...move, targetStartTime: nextStart, targetEndTime: nextEnd })
        : value.baseClassId
          ? await scheduleApplication.moveClassForWeek({ type: "move", weekStart, baseClassId: value.baseClassId, targetDayOfWeek: value.dayOfWeek, targetTimeSlotId: value.timeSlot.id, targetStartTime: nextStart, targetEndTime: nextEnd })
          : undefined;
    if (!result) return;
    if (!result.ok) { toast.error(result.error.code === "SCHEDULE_OVERLAP" ? "No se puede redimensionar: el horario se superpone con otra clase." : result.error.message); return; }
    await refresh(); await loadWeek(); toast.success(`Duración actualizada: ${nextStart}–${nextEnd}.`);
  }


  async function saveCancellation(data: WeeklyCancellationFormValues) {
    if (!editor?.value?.baseClassId) return false;
    const existing = week?.changes.find((change): change is WeeklyCancellation => change.type === "cancellation" && change.baseClassId === editor.value?.baseClassId);
    const result = existing ? await scheduleApplication.updateWeeklyChange({ ...existing, notes: data.notes || undefined }) : await scheduleApplication.cancelClassForWeek({ type: "cancellation", weekStart, baseClassId: editor.value.baseClassId, notes: data.notes || undefined });
    if (!result.ok) { toast.error(result.error.message); return false; }
    setEditor(null); await refresh(); await loadWeek(); toast.success("Clase cancelada únicamente para esta semana."); return true;
  }

  function requestDeletion(change: WeeklyChange) {
    setDeletionError(undefined);
    if (change.type === "move") setPendingDeletion({ type: "move", change });
    else if (change.type === "cancellation") setPendingDeletion({ type: "cancellation", change });
    else setPendingDeletion({ type: "extra", change });
  }

  function requestDeletionFromGrid(value: EffectiveClass | EffectiveWeek["cancellations"][number]) {
    const changeId = "changeId" in value
      ? value.changeId
      : value.origin.type === "base" ? undefined : value.origin.weeklyChangeId;
    const change = week?.changes.find((item) => item.id === changeId);
    if (change) requestDeletion(change);
  }

  async function confirmDeletion() {
    if (!pendingDeletion || deletionPending) return false;
    setDeletionPending(true);
    setDeletionError(undefined);
    try {
      const result = await scheduleApplication.deleteWeeklyChange(pendingDeletion.change.id);
      if (!result.ok) {
        logger.error("No se pudo eliminar un cambio semanal", { operation: pendingDeletion.type });
        setDeletionError("No se pudo completar la operación. Probá nuevamente.");
        return false;
      }
      await refresh();
      await loadWeek();
      const successMessage = pendingDeletion.type === "move"
        ? "Movimiento semanal revertido."
        : pendingDeletion.type === "cancellation"
          ? "Cancelación semanal revertida."
          : "Clase extraordinaria eliminada.";
      setPendingDeletion(null);
      toast.success(successMessage);
      return true;
    } catch (cause) {
      logger.error("Falló la eliminación de un cambio semanal", { cause, operation: pendingDeletion.type });
      setDeletionError("No se pudo completar la operación. Probá nuevamente.");
      return false;
    } finally {
      setDeletionPending(false);
    }
  }

  async function restore(simulateFailure = false) {
    if (restorePending) return false;
    if (simulateFailure) scheduleApplication.simulateNextRestoreFailure();
    setRestorePending(true);
    setRestoreError(undefined);
    try {
      const result = await scheduleApplication.restoreWeek(weekStart);
      if (!result.ok) throw result.error;
      await refresh();
      await loadWeek();
      setRestoreOpen(false);
      toast.success("Semana restaurada al horario base.");
      return true;
    } catch (cause) {
      logger.info("Fallo simulado de restauración controlado", { cause, weekStart });
      const message = "No se pudo restaurar. El horario anterior se conservó.";
      setRestoreError(message);
      toast.error(message);
      return false;
    } finally {
      setRestorePending(false);
    }
  }

  if (loading || weekLoading) return <FeedbackState kind="loading" />;
  if (error || !snapshot || !week) return <FeedbackState kind="error" onRetry={() => void refresh()} />;

  const deletionDialog = pendingDeletion ? (() => {
    const change = pendingDeletion.change;
    const base = change.type === "extra" ? undefined : snapshot.baseClasses.find((item) => item.id === change.baseClassId);
    const group = change.type === "extra" ? snapshot.groups.find((item) => item.id === change.groupId) : snapshot.groups.find((item) => item.id === base?.groupId);
    const subject = change.type === "extra" ? snapshot.subjects.find((item) => item.id === change.subjectId) : snapshot.subjects.find((item) => item.id === base?.subjectId);
    const institution = change.type === "extra" ? snapshot.institutions.find((item) => item.id === change.institutionId) : snapshot.institutions.find((item) => item.id === base?.institutionId);
    const timeSlotFor = (timeSlotId: string | undefined) => snapshot.timeSlots.find((item) => item.id === timeSlotId);
    const formatTimeSlot = (timeSlotId: string | undefined) => {
      const slot = timeSlotFor(timeSlotId);
      return slot ? `${slot.name} · ${slot.startTime}–${slot.endTime}` : "Horario no disponible";
    };
    const commonDetails = [
      { label: "Grupo", value: group?.name ?? "Grupo no disponible" },
      { label: "Materia", value: subject?.name ?? "Materia no disponible" },
      { label: "Institución", value: institution?.name ?? "Institución no disponible" },
      { label: "Semana", value: getWeekRangeLabel(weekStart) },
    ];
    const details = change.type === "move"
      ? [
          ...commonDetails.slice(0, 3),
          { label: "Horario original", value: `${getDayLabel(base?.dayOfWeek ?? change.targetDayOfWeek)} · ${formatTimeSlot(base?.timeSlotId)}` },
          { label: "Horario actual", value: `${getDayLabel(change.targetDayOfWeek)} · ${formatTimeSlot(change.targetTimeSlotId)}` },
          commonDetails[3],
        ]
      : [
          ...commonDetails.slice(0, 3),
          { label: "Día", value: getDayLabel(change.type === "extra" ? change.dayOfWeek : base?.dayOfWeek ?? "monday") },
          { label: "Horario", value: formatTimeSlot(change.type === "extra" ? change.timeSlotId : base?.timeSlotId) },
          commonDetails[3],
        ];
    const copy = change.type === "move"
      ? { title: "¿Revertir movimiento semanal?", description: "La clase volverá a su horario original únicamente durante esta semana. El horario base no cambiará.", confirmLabel: "Revertir movimiento" }
      : change.type === "cancellation"
        ? { title: "¿Revertir cancelación semanal?", description: "La clase volverá a aparecer únicamente durante esta semana. El horario base no cambiará.", confirmLabel: "Revertir cancelación" }
        : { title: "¿Eliminar clase extraordinaria?", description: "Solo se eliminará esta clase extraordinaria de la semana seleccionada. El horario base no cambiará.", confirmLabel: "Eliminar extraordinaria" };
    return <WeeklyChangeDeleteDialog open onOpenChange={(open) => { if (!open && !deletionPending) { setPendingDeletion(null); setDeletionError(undefined); } }} operation={change.type} title={copy.title} description={copy.description} details={details} confirmLabel={copy.confirmLabel} onConfirm={confirmDeletion} pending={deletionPending} error={deletionError} />;
  })() : null;

  return (
    <div className="space-y-7 pb-8">
      <PageHeader
        eyebrow={activeYear?.name}
        title="Planificador semanal"
        description="Horario efectivo: combina la base con movimientos, cancelaciones y clases extraordinarias de la semana."
        actions={<><ScheduleShareDialog academicYear={activeYear?.year} /><Button variant="outline" onClick={() => setRestoreOpen(true)} disabled={changeCount === 0}><RotateCcw aria-hidden="true" />Restaurar semana</Button><Button ref={extraClassTriggerRef} onClick={() => { returnFocusToExtraClassTriggerRef.current = true; openEditor("extra"); }}><CalendarPlus aria-hidden="true" />Clase extraordinaria</Button></>}
      />
      <WeekendVisibilityControl
        activeDays={gridSettings.activeDays}
        disabled={savingVisibleDays}
        onToggle={(day, visible) => {
          const activeDays = visible
            ? [...gridSettings.activeDays, day]
            : gridSettings.activeDays.filter((value) => value !== day);
          void saveVisibleDays(activeDays);
        }}
        onReset={() => void saveVisibleDays(
          gridSettings.activeDays.filter(
            (day) => day !== "saturday" && day !== "sunday",
          ),
        )}
      />
      <Card className="border-0 shadow-card">
        <CardHeader className="sticky top-16 z-20 border-b bg-card/95 backdrop-blur-xl">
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
          {week.classes.length === 0 ? (
            <p role="status" className="mb-4 rounded-xl border border-dashed bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
              No hay clases visibles en esta semana.
            </p>
          ) : null}
          <ScheduleDndContext classes={week.classes} timeSlotIds={snapshot.timeSlots.filter((slot) => slot.active).sort((first, second) => first.order - second.order).map((slot) => slot.id)} onMoveRequested={saveDraggedMove} onDragStartId={(id) => { setDraggingScheduleItem(true); lastDndDestinationIdRef.current = null; const source = week.classes.find((item) => item.id === id.split(":").at(-1)); if (source) { draggedSourceRef.current = source; setDndAnnouncement(buildDragStartAnnouncement(source)); } setDndDebug((state) => ({ ...state, dragStartActiveId: id, result: "dragging" })); }} onDragOverId={(id) => { if (lastDndDestinationIdRef.current === id) return; const destination = id ? decodeScheduleDroppableId(id) : null; const source = draggedSourceRef.current; if (destination && source && destination.dayOfWeek === source.dayOfWeek && destination.timeSlotId === source.timeSlot.id) return; lastDndDestinationIdRef.current = id; const slot = destination ? snapshot.timeSlots.find((item) => item.id === destination.timeSlotId) : undefined; if (destination && slot) setDndAnnouncement(buildDragOverAnnouncement(destination.dayOfWeek, slot)); else if (!destination) setDndAnnouncement(buildOutsideAnnouncement()); setDndDebug((state) => ({ ...state, dragOverId: id, result: id ? "over-target" : "dragging" })); }} onDragCancelEvent={() => { setDraggingScheduleItem(false); lastDndDestinationIdRef.current = null; if (draggedSourceRef.current) setDndAnnouncement(buildDragCancelAnnouncement(draggedSourceRef.current)); draggedSourceRef.current = null; setDndDebug((state) => ({ ...state, result: "cancelled" })); }} onIgnored={(id, reason) => { if (week.classes.some((item) => item.id === id.split(":").at(-1))) setDndAnnouncement(buildIgnoredAnnouncement(reason)); }} onDragEndIds={(activeId, overId) => { setDraggingScheduleItem(false); lastDndDestinationIdRef.current = null; draggedSourceRef.current = null; setDndDebug((state) => ({ ...state, dragEndActiveId: activeId, dragEndOverId: overId, result: "ignored" })); }}>
            <ScheduleGrid classes={week.classes} cancellations={week.cancellations} timeSlots={snapshot.timeSlots} activeDays={gridSettings.activeDays} hideUnusedTimeSlots={!draggingScheduleItem} savingScheduleItemIds={savingScheduleItemIds} onEdit={(value) => openEditor(value.status === "extra" ? "extra" : "move", value)} onDuplicate={duplicateForWeek} onCancel={(value) => openEditor("cancellation", value)} onDeleteChange={requestDeletionFromGrid} onResize={(value, edge, deltaMinutes) => void resizeWeeklyClass(value, edge, deltaMinutes)} />
          </ScheduleDndContext>
          <p role="status" aria-atomic="true" className="sr-only" data-schedule-dnd-announcement>{dndAnnouncement}</p>
          {debugEnabled ? <ScheduleDndDebugPanel state={dndDebug} /> : null}
        </CardContent>
      </Card>

      <Card className="border-0 shadow-card">
        <CardHeader><CardTitle>Cambios de la semana</CardTitle><CardDescription>{changeCount ? "Movimientos, cancelaciones y clases extraordinarias aplicados solo a esta semana." : "No hay cambios temporales en esta semana."}</CardDescription></CardHeader>
        {changeCount ? <CardContent className="grid gap-3">{week.changes.map((change) => {
          const base = change.type === "extra" ? undefined : snapshot.baseClasses.find((item) => item.id === change.baseClassId);
          const group = change.type === "extra" ? snapshot.groups.find((item) => item.id === change.groupId) : snapshot.groups.find((item) => item.id === base?.groupId);
          const subject = change.type === "extra" ? snapshot.subjects.find((item) => item.id === change.subjectId) : snapshot.subjects.find((item) => item.id === base?.subjectId);
          const institution = change.type === "extra" ? snapshot.institutions.find((item) => item.id === change.institutionId) : snapshot.institutions.find((item) => item.id === base?.institutionId);
          const origin = change.type === "move" ? `${getDayLabel(base?.dayOfWeek ?? change.targetDayOfWeek)} · ${snapshot.timeSlots.find((item) => item.id === base?.timeSlotId)?.name ?? ""}` : "";
          const destination = change.type === "move" ? `${getDayLabel(change.targetDayOfWeek)} · ${snapshot.timeSlots.find((item) => item.id === change.targetTimeSlotId)?.name ?? ""}` : change.type === "extra" ? `${getDayLabel(change.dayOfWeek)} · ${snapshot.timeSlots.find((item) => item.id === change.timeSlotId)?.name ?? ""}` : "Clase no activa esta semana";
          const deleteLabel = change.type === "move" ? "Revertir movimiento" : change.type === "cancellation" ? "Revertir cancelación" : "Eliminar extraordinaria";
          return <article key={change.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"><div><p className="font-semibold">{change.type === "move" ? "Movimiento" : change.type === "cancellation" ? "Cancelación" : "Clase extraordinaria"}</p><p className="text-sm text-muted-foreground">{group?.name ?? "Clase"} · {subject?.name ?? ""}</p><p className="text-sm text-muted-foreground">{institution?.name ?? "Institución no disponible"}</p><p className="text-sm text-muted-foreground">{origin ? `${origin} → ` : ""}{destination}</p>{change.notes ? <p className="text-sm text-muted-foreground">Notas: {change.notes}</p> : null}</div><div className="flex gap-2">{change.type !== "cancellation" ? <Button size="sm" variant="outline" onClick={() => { const item = week.classes.find((value) => value.sourceId === change.id || (change.type === "move" && value.baseClassId === change.baseClassId)); if (item) openEditor(change.type === "extra" ? "extra" : "move", item); }}>Editar</Button> : null}<Button size="sm" variant="outline" onClick={() => requestDeletion(change)}>{deleteLabel}</Button></div></article>;
        })}</CardContent> : null}
      </Card>

      <Dialog open={Boolean(editor)} onOpenChange={(open) => { if (!open) { setEditor(null); setExtraDraft(undefined); if (returnFocusToExtraClassTriggerRef.current) { returnFocusToExtraClassTriggerRef.current = false; queueMicrotask(() => extraClassTriggerRef.current?.focus()); } } }}>
        <DialogContent className="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>{editor?.mode === "move" ? "Mover clase esta semana" : editor?.mode === "cancellation" ? "Cancelar clase esta semana" : extraDraft ? "Duplicar clase esta semana" : editor?.value ? "Editar clase extraordinaria" : "Agregar clase extraordinaria"}</DialogTitle><DialogDescription>{extraDraft ? "Elegí otro día u horario libre para guardar la copia como clase extraordinaria." : "Este cambio no modifica el horario base."}</DialogDescription></DialogHeader>
          {editor?.mode === "move" && editor.value ? <WeeklyMoveForm value={editor.value} existing={week.changes.find((change): change is WeeklyMove => change.type === "move" && change.baseClassId === editor.value?.baseClassId)} timeSlots={snapshot.timeSlots} onSubmit={saveMove} onCancel={() => setEditor(null)} /> : editor?.mode === "cancellation" && editor.value ? <WeeklyCancellationForm value={editor.value} existing={week.changes.find((change): change is WeeklyCancellation => change.type === "cancellation" && change.baseClassId === editor.value?.baseClassId)} onSubmit={saveCancellation} onCancel={() => setEditor(null)} /> : <WeeklyExtraClassForm value={extraDraft ?? (editor?.value?.status === "extra" ? week.changes.find((change): change is WeeklyExtraClass => change.type === "extra" && change.id === editor.value?.sourceId) : undefined)} groups={snapshot.groups} subjects={snapshot.subjects} institutions={snapshot.institutions} locations={snapshot.locations} timeSlots={snapshot.timeSlots} onCatalogChanged={refresh} onSubmit={saveExtra} onCancel={() => { setEditor(null); setExtraDraft(undefined); }} />}
        </DialogContent>
      </Dialog>

      {deletionDialog}

      <AlertDialog open={restoreOpen} onOpenChange={(open) => { if (!restorePending) { setRestoreOpen(open); if (!open) setRestoreError(undefined); } }}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>¿Restaurar esta semana?</AlertDialogTitle><AlertDialogDescription>Se eliminarán los {changeCount} movimientos, cancelaciones y clases extraordinarias de {getWeekRangeLabel(weekStart)}. El horario base no cambiará.</AlertDialogDescription></AlertDialogHeader>
          <ul className="grid gap-1 text-sm text-muted-foreground" aria-label="Resumen de cambios a restaurar"><li>{summary.moved} movimientos</li><li>{summary.canceled} cancelaciones</li><li>{summary.extras} clases extraordinarias</li></ul>
          {restoreError ? <p role="alert" className="text-sm font-medium text-destructive">{restoreError}</p> : null}
          <AlertDialogFooter className="sm:flex-wrap"><AlertDialogCancel disabled={restorePending}>Cancelar</AlertDialogCancel><Button variant="outline" disabled={restorePending} onClick={() => void restore(true)}>Simular fallo</Button><AlertDialogAction asChild><Button variant="destructive" disabled={restorePending} onClick={(event) => { event.preventDefault(); void restore(); }}>{restorePending ? "Procesando…" : "Restaurar semana"}</Button></AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
