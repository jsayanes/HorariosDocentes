"use client";

import { Cloud, HardDrive } from "lucide-react";
import { Button } from "@/components/ui/button";

export type PersistenceChoice = "local" | "cloud";
type Props = { onSelect: (mode: PersistenceChoice) => void };

export function PersistenceModeStep({ onSelect }: Props) {
  return <main className="mx-auto grid min-h-screen max-w-2xl content-center gap-6 p-6" aria-labelledby="persistence-title">
    <header className="space-y-2"><p className="text-sm font-semibold text-primary">Primer paso</p><h1 id="persistence-title" className="text-3xl font-bold">¿Dónde querés guardar tu horario?</h1><p className="text-muted-foreground">Podés usar este dispositivo o tu cuenta cloud. Cambiar de modo no copia ni mezcla datos entre ambos almacenamientos.</p></header>
    <section className="grid gap-4 sm:grid-cols-2" aria-label="Modo de persistencia">
      <article className="rounded-xl border p-5"><HardDrive className="mb-4 size-7 text-primary" aria-hidden="true" /><h2 className="font-semibold">En este dispositivo</h2><p className="mt-2 text-sm text-muted-foreground">Tus datos quedan cifrados y protegidos con una contraseña local.</p><Button className="mt-5 w-full" onClick={() => onSelect("local")}>Usar almacenamiento local</Button></article>
      <article className="rounded-xl border p-5"><Cloud className="mb-4 size-7 text-primary" aria-hidden="true" /><h2 className="font-semibold">En la nube</h2><p className="mt-2 text-sm text-muted-foreground">Iniciá sesión para acceder a un horario asociado a tu cuenta.</p><Button className="mt-5 w-full" variant="outline" onClick={() => onSelect("cloud")}>Usar almacenamiento cloud</Button></article>
    </section>
  </main>;
}
