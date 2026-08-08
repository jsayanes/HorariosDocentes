"use client";

import { ArrowLeft, KeyRound, LockKeyhole, Mail, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getWeekRangeLabel, getWeekStart } from "@/domain/schedule/dates";
import { buildEffectiveWeek } from "@/domain/schedule/effective-week";
import { createBrowserSupabaseClient } from "@/infrastructure/supabase/supabase-client";
import { ScheduleGrid } from "@/presentation/features/schedule/components/schedule-grid";
import { readScheduleShareInvitation } from "./schedule-share-client";

type AccessState =
  | { status: "loading" }
  | { status: "needs-auth" }
  | { status: "ready"; schedule: Awaited<ReturnType<typeof readScheduleShareInvitation>> }
  | { status: "error"; message: string };

export function SharedScheduleAccess() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [state, setState] = useState<AccessState>({ status: "loading" });
  const [email, setEmail] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [redirecting, setRedirecting] = useState<"google" | "github" | null>(null);
  const weekStart = useMemo(() => getWeekStart(new Date()), []);

  const resolveAccess = useCallback(async () => {
    if (token.length < 32) {
      setState({ status: "error", message: "El enlace de acceso no es válido." });
      return;
    }
    const client = createBrowserSupabaseClient();
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) {
      setState({ status: "needs-auth" });
      return;
    }
    try {
      setState({ status: "loading" });
      setState({ status: "ready", schedule: await readScheduleShareInvitation(token) });
    } catch (reason) {
      setState({ status: "error", message: reason instanceof Error ? reason.message : "No pudimos validar este acceso." });
    }
  }, [token]);

  useEffect(() => {
    void Promise.resolve().then(resolveAccess);
    const client = createBrowserSupabaseClient();
    const { data } = client.auth.onAuthStateChange(() => { void Promise.resolve().then(resolveAccess); });
    return () => data.subscription.unsubscribe();
  }, [resolveAccess]);

  async function sendMagicLink() {
    if (!email.trim() || !email.includes("@")) {
      setState({ status: "error", message: "Ingresá el correo al que llegó la invitación." });
      return;
    }
    setSendingEmail(true);
    const { error } = await createBrowserSupabaseClient().auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: window.location.href },
    });
    setSendingEmail(false);
    if (error) {
      setState({ status: "error", message: "No pudimos enviar el enlace de acceso. Reintentá." });
      return;
    }
    setState({ status: "error", message: "Revisá tu correo y abrí el enlace de acceso desde ese mismo navegador." });
  }

  async function signInWithProvider(provider: "google" | "github") {
    setRedirecting(provider);
    const { error } = await createBrowserSupabaseClient().auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.href },
    });
    if (error) {
      setRedirecting(null);
      setState({ status: "error", message: "No pudimos iniciar la autenticación. Reintentá." });
    }
  }

  if (state.status === "ready") {
    const week = buildEffectiveWeek(state.schedule.snapshot, weekStart);
    const scheduleTitle = state.schedule.scheduleType === "base" ? "Horario base" : "Horario planificado";
    if (!week.ok) return <AccessMessage title="Horario no disponible" message="No pudimos preparar la consulta compartida." />;
    return <section className="flex min-h-dvh flex-col overflow-hidden bg-background p-2 sm:p-4" aria-label="Horario compartido de solo lectura"><header className="flex shrink-0 items-center justify-between gap-3 px-1 pb-2 sm:px-2"><div><p className="text-xs font-medium text-primary">Acceso compartido</p><h1 className="text-sm font-semibold sm:text-base">{scheduleTitle}</h1><p className="text-xs text-muted-foreground">{getWeekRangeLabel(weekStart)} · Solo lectura</p></div><Button variant="outline" size="sm" asChild><Link href="/"><ArrowLeft aria-hidden="true" />Salir</Link></Button></header><div className="min-h-0 flex-1"><ScheduleGrid classes={week.value.classes} cancellations={week.value.cancellations} timeSlots={state.schedule.snapshot.timeSlots} activeDays={state.schedule.activeDays} hideUnusedTimeSlots readOnly fillAvailableHeight /></div></section>;
  }

  if (state.status === "loading") return <main className="grid min-h-dvh place-items-center p-6" role="status">Validando acceso compartido…</main>;

  return <main className="grid min-h-dvh place-items-center bg-background p-6"><section className="grid w-full max-w-md gap-5 rounded-2xl border bg-card p-6 shadow-sm" aria-labelledby="shared-access-title"><div className="space-y-2 text-center"><LockKeyhole className="mx-auto size-8 text-primary" aria-hidden="true" /><h1 id="shared-access-title" className="text-xl font-semibold">Acceso a horario compartido</h1><p className="text-sm text-muted-foreground">Identificate con el correo autorizado para consultar este horario. No podrás editarlo.</p></div>{state.status === "error" ? <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{state.message}</p> : null}<div className="grid gap-3"><Button type="button" variant="outline" disabled={redirecting !== null} onClick={() => void signInWithProvider("google")}><KeyRound aria-hidden="true" />{redirecting === "google" ? "Redirigiendo…" : "Continuar con Google"}</Button><Button type="button" variant="outline" disabled={redirecting !== null} onClick={() => void signInWithProvider("github")}><KeyRound aria-hidden="true" />{redirecting === "github" ? "Redirigiendo…" : "Continuar con GitHub"}</Button></div><div className="relative text-center text-xs text-muted-foreground before:absolute before:inset-x-0 before:top-1/2 before:border-t"><span className="relative bg-card px-2">o usá tu correo</span></div><div className="grid gap-2"><Label htmlFor="shared-access-email">Correo autorizado</Label><Input id="shared-access-email" type="email" autoComplete="email" placeholder="nombre@centro.edu.uy" value={email} onChange={(event) => setEmail(event.target.value)} disabled={sendingEmail} /><p className="text-xs text-muted-foreground">Funciona con Gmail, Outlook, iCloud, Adinet y correos institucionales.</p><Button type="button" disabled={sendingEmail} aria-busy={sendingEmail} onClick={() => void sendMagicLink()}><Mail aria-hidden="true" />{sendingEmail ? "Enviando enlace…" : "Recibir enlace por correo"}</Button></div><p className="text-xs text-muted-foreground">¿Recibiste este enlace por <MessageCircle className="inline size-3" aria-hidden="true" /> WhatsApp? Usá el mismo correo al que fue enviada la invitación.</p><Button variant="ghost" asChild><Link href="/"><ArrowLeft aria-hidden="true" />Volver al horario público</Link></Button></section></main>;
}

function AccessMessage({ title, message }: { title: string; message: string }) {
  return <main className="grid min-h-dvh place-items-center p-6"><section className="grid max-w-md gap-4 text-center"><h1 className="text-xl font-semibold">{title}</h1><p className="text-sm text-muted-foreground">{message}</p><Button asChild><Link href="/">Volver</Link></Button></section></main>;
}
