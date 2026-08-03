"use client";

import { ArrowRight, LockKeyhole } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { getWeekRangeLabel, getWeekStart } from "@/domain/schedule/dates";
import { buildEffectiveWeek } from "@/domain/schedule/effective-week";
import { ScheduleGrid } from "@/presentation/features/schedule/components/schedule-grid";
import { usePrototypeData } from "@/presentation/providers/prototype-data-provider";

export function PublicSchedule() {
  const router = useRouter();
  const { publicSchedule, publicScheduleLoading, requestEditing } = usePrototypeData();
  const [weekStart] = useState(() => getWeekStart(new Date()));
  const effectiveWeek = useMemo(
    () => publicSchedule ? buildEffectiveWeek(publicSchedule.snapshot, weekStart) : null,
    [publicSchedule, weekStart],
  );

  const openEditor = () => { requestEditing(); router.push("/planificador"); };
  const startSetup = () => { requestEditing(); router.push("/comenzar"); };

  if (publicScheduleLoading) {
    return <main className="grid min-h-dvh place-items-center bg-background p-6" role="status" aria-live="polite"><p className="text-sm text-muted-foreground">Cargando horario planificado…</p></main>;
  }

  if (!publicSchedule) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background p-6">
        <section className="max-w-md space-y-3 text-center" aria-labelledby="public-schedule-pending-title">
          <h1 id="public-schedule-pending-title" className="text-lg font-semibold">Horario planificado</h1>
          <p className="text-sm text-muted-foreground">Empezá cargando tu primer centro, tus materias y una clase. Después este horario se podrá consultar desde cualquier dispositivo.</p>
          <Button type="button" onClick={startSetup}><ArrowRight aria-hidden="true" /> Comenzar a configurar mi horario</Button>
          <Button type="button" variant="ghost" onClick={openEditor}><LockKeyhole aria-hidden="true" /> Ya tengo una cuenta</Button>
        </section>
      </main>
    );
  }

  if (!effectiveWeek?.ok) {
    return <main className="grid min-h-dvh place-items-center p-6" role="alert">No pudimos preparar el horario de consulta.</main>;
  }

  return (
    <section className="group/public-schedule flex h-dvh flex-col overflow-hidden bg-background p-2 sm:p-4" aria-label="Horario planificado de solo lectura">
      <div className="flex shrink-0 items-center justify-between gap-2 px-1 pb-2 sm:px-2">
        <div>
          <h1 className="text-sm font-semibold sm:text-base">Horario planificado</h1>
          <p className="text-xs text-muted-foreground">{getWeekRangeLabel(weekStart)} · Solo lectura</p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-10 gap-1 sm:hidden"
            aria-label="Habilitar edición protegida desde el celular"
            onClick={openEditor}
          >
            <LockKeyhole aria-hidden="true" />
            Editar
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1">
        <ScheduleGrid
          classes={effectiveWeek.value.classes}
          cancellations={effectiveWeek.value.cancellations}
          timeSlots={publicSchedule.snapshot.timeSlots}
          activeDays={publicSchedule.activeDays}
          hideUnusedTimeSlots
          readOnly
          fillAvailableHeight
        />
      </div>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="fixed bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] right-3 z-50 hidden min-h-11 bg-background/95 shadow-md transition-opacity focus:opacity-100 sm:inline-flex sm:opacity-0 sm:group-hover/public-schedule:opacity-100"
        aria-label="Habilitar edición protegida"
        title="Habilitar edición protegida"
        onClick={openEditor}
      >
        <LockKeyhole aria-hidden="true" />
        Editar
      </Button>
    </section>
  );
}
