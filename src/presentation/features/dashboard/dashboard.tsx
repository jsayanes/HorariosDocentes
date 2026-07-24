"use client";

import Link from "next/link";
import { ArrowRight, BookOpenText, Building2, CalendarDays, Clock3, Settings2, UsersRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ROUTES } from "@/config/routes";
import { getWeekStart } from "@/domain/schedule/dates";
import { DAYS_OF_WEEK } from "@/domain/schedule/value-objects/day-of-week";
import { PageHeader } from "@/presentation/components/layout/page-header";
import { FeedbackState } from "@/presentation/components/states/feedback-state";
import { usePrototypeData } from "@/presentation/providers/prototype-data-provider";

export function Dashboard() {
  const { snapshot, loading, error, refresh } = usePrototypeData();
  if (loading) return <FeedbackState kind="loading" />;
  if (error || !snapshot) return <FeedbackState kind="error" onRetry={() => void refresh()} />;

  const activeYear = snapshot.academicYears.find((item) => item.active);
  const stats = [
    { label: "Clases semanales", value: snapshot.baseClasses.length, icon: CalendarDays },
    { label: "Instituciones", value: snapshot.institutions.length, icon: Building2 },
    { label: "Materias", value: snapshot.subjects.length, icon: BookOpenText },
    { label: "Grupos", value: snapshot.groups.length, icon: UsersRound },
  ];
  const nextClasses = snapshot.baseClasses.slice(0, 4).map((item) => ({
    base: item,
    group: snapshot.groups.find((value) => value.id === item.groupId),
    subject: snapshot.subjects.find((value) => value.id === item.subjectId),
    institution: snapshot.institutions.find((value) => value.id === item.institutionId),
    slot: snapshot.timeSlots.find((value) => value.id === item.timeSlotId),
  }));
  const currentChanges = snapshot.weeklyChanges.filter((item) => item.weekStart === getWeekStart(new Date()));

  return (
    <div className="space-y-8 pb-8">
      <PageHeader eyebrow={activeYear?.name} title="Tu actividad docente, en contexto" description="Resumen del prototipo alimentado por la misma capa de aplicación que el planificador y los catálogos." actions={<Button asChild><Link href={ROUTES.planner}>Abrir planificador<ArrowRight aria-hidden="true" /></Link></Button>} />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores">
        {stats.map(({ label, value, icon: Icon }) => <Card key={label} className="border-0 shadow-card"><CardHeader><CardTitle className="text-sm text-muted-foreground">{label}</CardTitle><Icon className="size-5 text-primary" aria-hidden="true" /></CardHeader><CardContent><p className="font-mono text-3xl font-semibold">{value}</p></CardContent></Card>)}
      </section>
      <div className="grid gap-6 xl:dashboard-primary-grid">
        <Card className="border-0 shadow-card">
          <CardHeader><CardTitle>Próximas clases</CardTitle><CardDescription>Una selección del horario base actual.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {nextClasses.map(({ base, group, subject, institution, slot }) => <article key={base.id} className="flex flex-col gap-2 rounded-2xl border p-4 sm:flex-row sm:items-center"><div className="flex min-w-32 items-center gap-2 font-mono text-xs font-semibold text-primary"><Clock3 className="size-4" aria-hidden="true" />{slot?.startTime}–{slot?.endTime}</div><div className="min-w-0 flex-1"><h2 className="truncate text-sm font-semibold">{subject?.name} · {group?.name}</h2><p className="mt-1 truncate text-xs text-muted-foreground">{institution?.name}</p></div><span className="text-xs font-semibold">{DAYS_OF_WEEK.find((day) => day.value === base.dayOfWeek)?.shortLabel}</span></article>)}
          </CardContent>
        </Card>
        <Card className="border-0 bg-sidebar text-sidebar-foreground shadow-float">
          <CardHeader><CardTitle className="text-sidebar-foreground">Resumen de la semana</CardTitle><CardDescription className="text-sidebar-foreground/70">La semana actual tiene {currentChanges.length} cambios temporales simulados.</CardDescription></CardHeader>
          <CardContent><p className="text-sm leading-6 text-sidebar-foreground/80">El horario base permanece protegido. Podés revisar movimientos, cancelaciones y clases extraordinarias en una sola grilla.</p><Button asChild variant="secondary" className="mt-6 w-full"><Link href={ROUTES.planner}>Ver semana efectiva<ArrowRight aria-hidden="true" /></Link></Button></CardContent>
        </Card>
      </div>
      <Card className="border-0 shadow-card"><CardHeader><CardTitle>Accesos rápidos</CardTitle><CardDescription>Configuración simulada disponible durante esta sesión.</CardDescription></CardHeader><CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[{ href: ROUTES.settings, label: "Años lectivos", icon: Settings2 }, { href: ROUTES.institutions, label: "Instituciones", icon: Building2 }, { href: ROUTES.groups, label: "Grupos", icon: UsersRound }, { href: ROUTES.timeSlots, label: "Franjas", icon: Clock3 }].map(({ href, label, icon: Icon }) => <Button key={href} asChild variant="outline" className="justify-start"><Link href={href}><Icon aria-hidden="true" />{label}</Link></Button>)}
      </CardContent></Card>
    </div>
  );
}
