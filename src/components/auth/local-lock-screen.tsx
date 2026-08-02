"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = { mode: "create" | "unlock"; pending?: boolean; error?: string | null; onSubmit: (password: string, confirmation?: string) => Promise<void> };

export function LocalLockScreen({ mode, pending = false, error, onSubmit }: Props) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => { first.current?.focus(); }, [mode]);
  const create = mode === "create";
  return <main className="mx-auto flex min-h-dvh max-w-lg items-center p-6"><section className="w-full rounded-2xl border bg-card p-6 shadow-card" aria-labelledby="local-lock-title">
    <h1 id="local-lock-title" className="text-2xl font-semibold">{create ? "Protegé tus datos locales" : "Desbloqueá tus datos"}</h1>
    <p className="mt-2 text-sm text-muted-foreground">{create ? "Esta contraseña protege únicamente los datos guardados en este navegador. No se envía a ningún servidor y no puede recuperarse." : "Ingresá tu contraseña local para acceder al planificador."}</p>
    <form className="mt-6 space-y-4" onSubmit={(event) => { event.preventDefault(); void onSubmit(password, create ? confirmation : undefined); }}>
      <div><Label htmlFor="local-password">Contraseña</Label><Input ref={first} id="local-password" type="password" autoComplete={create ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} disabled={pending} aria-describedby={error ? "local-lock-error" : undefined} /></div>
      {create && <div><Label htmlFor="local-confirmation">Confirmar contraseña</Label><Input id="local-confirmation" type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} disabled={pending} aria-describedby={error ? "local-lock-error" : undefined} /></div>}
      {error && <p id="local-lock-error" role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={pending} aria-busy={pending}>{pending ? "Procesando…" : create ? "Proteger mis datos" : "Desbloquear"}</Button>
    </form>
  </section></main>;
}
