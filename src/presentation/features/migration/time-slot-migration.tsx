"use client";

import { useRef, useState } from "react";
import { migrateLocalSchedule, summarizeSchedule, type LocalScheduleMigrationSummary } from "@/application/schedule/use-cases/migrate-local-schedule";
import { createClientScheduleComposition, createCloudScheduleComposition, type ClientScheduleComposition } from "@/config/client-schedule-composition";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type State =
  | { status: "idle" | "reviewing" }
  | { status: "ready"; summary: LocalScheduleMigrationSummary }
  | { status: "migrating" }
  | { status: "success"; summary: LocalScheduleMigrationSummary }
  | { status: "error"; message: string };

export function TimeSlotMigration() {
  const [password, setPassword] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [state, setState] = useState<State>({ status: "idle" });
  const localComposition = useRef<ClientScheduleComposition | null>(null);
  const pending = state.status === "migrating" || state.status === "reviewing";
  const isLocalOrigin = typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  if (!isLocalOrigin) {
    return <section className="mx-auto max-w-xl space-y-3 rounded-2xl border bg-card p-6 shadow-card" aria-labelledby="migration-local-title">
      <h1 id="migration-local-title" className="text-2xl font-semibold">Esta migración se ejecuta en la notebook</h1>
      <p className="text-sm text-muted-foreground">Abrí esta misma ruta en <code>http://localhost:3000/migrar-franjas</code>. Vercel no puede acceder a los datos cifrados guardados sólo en este navegador.</p>
    </section>;
  }

  async function review() {
    if (!password) {
      setState({ status: "error", message: "Ingresá la contraseña que protegía los datos locales." });
      return;
    }
    setState({ status: "reviewing" });
    try {
      const local = await createClientScheduleComposition();
      if (local.session.getStatus().status !== "locked") throw new Error("No se encontró una base local cifrada.");
      await local.session.unlock(password);
      const source = await local.activate();
      const summary = summarizeSchedule(await source.getSnapshot());
      localComposition.current = local;
      setPassword("");
      setState({ status: "ready", summary });
    } catch {
      setState({ status: "error", message: "No pudimos leer los datos locales. Verificá la contraseña local." });
    }
  }

  async function migrate() {
    const local = localComposition.current;
    if (!local || !confirmed) return;
    setState({ status: "migrating" });
    try {
      const cloud = await createCloudScheduleComposition();
      const source = await local.activate();
      const target = await cloud.activate();
      const summary = await migrateLocalSchedule(source, target);
      await cloud.activate();
      setState({ status: "success", summary });
    } catch {
      setState({ status: "error", message: "No pudimos completar la copia cloud. Tus datos locales siguen intactos; podés reintentar." });
    }
  }

  return <section className="mx-auto max-w-xl space-y-5 rounded-2xl border bg-card p-6 shadow-card" aria-labelledby="migration-title">
    <header className="space-y-2">
      <h1 id="migration-title" className="text-2xl font-semibold">Migrar mi horario a la nube</h1>
      <p className="text-sm text-muted-foreground">Un asistente único para copiar tu horario de esta notebook a la cuenta cloud. La copia local no se borra ni se modifica.</p>
    </header>
    {state.status === "idle" || state.status === "reviewing" || state.status === "error" ? <div className="space-y-2">
      <Label htmlFor="migration-local-password">Contraseña local anterior</Label>
      <Input id="migration-local-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} disabled={pending} />
    </div> : null}
    {state.status === "error" && <p role="alert" className="text-sm text-destructive">{state.message}</p>}
    {state.status === "ready" && <div className="space-y-3 rounded-lg border p-4">
      <p className="font-medium">Datos encontrados en esta notebook:</p>
      <p className="text-sm text-muted-foreground">{state.summary.locations} localidades, {state.summary.institutions} instituciones, {state.summary.subjects} materias, {state.summary.groups} grupos, {state.summary.timeSlots} franjas, {state.summary.baseClasses} clases base y {state.summary.weeklyChanges} cambios semanales.</p>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> Confirmo que deseo reemplazar mi horario cloud actual por esta copia local.</label>
      <Button type="button" disabled={!confirmed || pending} aria-busy={pending} onClick={() => void migrate()}>{pending ? "Migrando horario…" : "Migrar horario completo"}</Button>
    </div>}
    {state.status === "success" && <p role="status" className="text-sm text-primary">Migración completada: {state.summary.timeSlots} franjas y todo el horario ya están en la nube.</p>}
    {state.status !== "ready" && state.status !== "success" ? <Button type="button" disabled={pending} aria-busy={pending} onClick={() => void review()}>{pending ? "Revisando datos locales…" : "Revisar y migrar mi horario"}</Button> : null}
  </section>;
}
