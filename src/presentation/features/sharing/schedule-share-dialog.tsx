"use client";

import { Check, Copy, Mail, MessageCircle, Plus, Share2, ShieldOff } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createScheduleShareInvitation,
  createEmailShareUrl,
  createWhatsAppShareUrl,
  listScheduleShareInvitations,
  revokeScheduleShareInvitation,
  type ScheduleShareInvitation,
  type ScheduleShareType,
} from "./schedule-share-client";

type ExpirationPreset = "academic-year" | "week" | "custom" | "never";

type Props = {
  academicYear?: number;
  scheduleType?: ScheduleShareType;
};

function asDateTimeLocal(value: Date): string {
  const offset = value.getTimezoneOffset() * 60_000;
  return new Date(value.getTime() - offset).toISOString().slice(0, 16);
}

function expirationFor(preset: ExpirationPreset, academicYear: number | undefined, custom: string): string | null {
  if (preset === "never") return null;
  if (preset === "custom") {
    if (!custom) return null;
    const date = new Date(custom);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  if (preset === "week") return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  return new Date(Date.UTC(academicYear ?? new Date().getFullYear(), 11, 31, 23, 59, 59)).toISOString();
}

function formatDate(value: string | null): string {
  if (!value) return "Sin vencimiento";
  return new Intl.DateTimeFormat("es-UY", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function invitationStatus(value: ScheduleShareInvitation): string {
  if (value.revokedAt) return "Revocado";
  if (value.expiresAt && new Date(value.expiresAt).getTime() <= Date.now()) return "Vencido";
  if (value.acceptedAt) return "Activo";
  return "Pendiente";
}

export function ScheduleShareDialog({ academicYear, scheduleType = "planned" }: Props) {
  const [open, setOpen] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [preset, setPreset] = useState<ExpirationPreset>("academic-year");
  const [customExpiration, setCustomExpiration] = useState(() => asDateTimeLocal(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)));
  const [invitations, setInvitations] = useState<ScheduleShareInvitation[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);

  const expiration = useMemo(
    () => expirationFor(preset, academicYear, customExpiration),
    [academicYear, customExpiration, preset],
  );

  async function loadInvitations() {
    setLoading(true);
    try {
      setInvitations(await listScheduleShareInvitations());
    } catch {
      toast.error("No pudimos cargar los accesos compartidos.");
    } finally {
      setLoading(false);
    }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Enlace copiado.");
    } catch {
      toast.error("No pudimos copiar el enlace. Podés seleccionarlo y copiarlo manualmente.");
    }
  }

  async function createInvitation() {
    if (!recipientEmail.trim() || !recipientEmail.includes("@")) {
      toast.error("Ingresá un correo válido para la persona autorizada.");
      return;
    }
    if (preset === "custom" && !expiration) {
      toast.error("Elegí una fecha de vencimiento válida.");
      return;
    }
    setCreating(true);
    try {
      const result = await createScheduleShareInvitation({ recipientEmail, expiresAt: expiration, scheduleType });
      setCreatedUrl(result.url);
      setEmailSent(result.emailSent);
      setRecipientEmail("");
      setInvitations((current) => [result.invitation, ...current]);
      toast.success(result.emailSent ? "Acceso creado y correo enviado." : "Acceso creado. Enviá el enlace por WhatsApp o correo.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No pudimos crear el acceso.");
    } finally {
      setCreating(false);
    }
  }

  async function revoke(invitation: ScheduleShareInvitation) {
    setRevokingId(invitation.id);
    try {
      await revokeScheduleShareInvitation(invitation.id);
      setInvitations((current) => current.map((item) => item.id === invitation.id ? { ...item, revokedAt: new Date().toISOString() } : item));
      toast.success("El acceso fue revocado inmediatamente.");
    } catch {
      toast.error("No pudimos revocar el acceso.");
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { setOpen(nextOpen); if (nextOpen) void loadInvitations(); }}>
      <DialogTrigger asChild>
        <Button variant="outline"><Share2 aria-hidden="true" />{scheduleType === "base" ? "Compartir horario base" : "Compartir horario planificado"}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Compartir {scheduleType === "base" ? "horario base" : "horario planificado"} de forma segura</DialogTitle>
          <DialogDescription>
            La persona invitada podrá consultar este horario, pero no editarlo. Tras crear el acceso podés enviarlo directamente por WhatsApp. El enlace queda asociado al correo autorizado y se puede revocar en cualquier momento.
          </DialogDescription>
        </DialogHeader>

        <section className="grid gap-4 rounded-xl border bg-muted/25 p-4" aria-label="Crear acceso de solo lectura">
          <div className="grid gap-2">
            <Label htmlFor="share-recipient-email">Correo de la persona autorizada</Label>
            <Input
              id="share-recipient-email"
              type="email"
              autoComplete="email"
              placeholder="adscripcion@centro.edu.uy"
              value={recipientEmail}
              onChange={(event) => setRecipientEmail(event.target.value)}
              disabled={creating}
            />
            <p className="text-xs text-muted-foreground">Funciona con Gmail, Outlook, iCloud, Adinet y correos institucionales.</p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="share-expiration">Vigencia del acceso</Label>
            <select
              id="share-expiration"
              className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
              value={preset}
              onChange={(event) => setPreset(event.target.value as ExpirationPreset)}
              disabled={creating}
            >
              <option value="academic-year">Hasta finalizar el año lectivo</option>
              <option value="week">Durante una semana</option>
              <option value="custom">Fecha y hora personalizada</option>
              <option value="never">Sin vencimiento automático</option>
            </select>
          </div>
          {preset === "custom" ? <div className="grid gap-2"><Label htmlFor="share-custom-expiration">Vence el</Label><Input id="share-custom-expiration" type="datetime-local" value={customExpiration} onChange={(event) => setCustomExpiration(event.target.value)} disabled={creating} /></div> : null}
          <Button type="button" onClick={() => void createInvitation()} disabled={creating} aria-busy={creating}>
            <Plus aria-hidden="true" />{creating ? "Creando acceso…" : "Crear acceso de solo lectura"}
          </Button>
        </section>

        {createdUrl ? (
          <section className="grid gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4" aria-label="Enlace de acceso creado">
            <p className="font-medium">{emailSent ? "El correo de acceso fue enviado. También podés usar estas alternativas:" : "No pudimos confirmar el envío del correo. Enviá el enlace ahora: no se vuelve a mostrar por seguridad."}</p>
            <Input value={createdUrl} readOnly aria-label="Enlace seguro de acceso" />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => void copy(createdUrl)}><Copy aria-hidden="true" />Copiar enlace</Button>
              <Button type="button" variant="outline" asChild><a href={createWhatsAppShareUrl(createdUrl, scheduleType)} target="_blank" rel="noreferrer"><MessageCircle aria-hidden="true" />Enviar por WhatsApp</a></Button>
              <Button type="button" variant="outline" asChild><a href={createEmailShareUrl(createdUrl, scheduleType)}><Mail aria-hidden="true" />Preparar correo</a></Button>
            </div>
          </section>
        ) : null}

        <section className="grid gap-3" aria-labelledby="shared-access-list-title">
          <div><h3 id="shared-access-list-title" className="font-medium">Accesos creados</h3><p className="text-xs text-muted-foreground">Revocar invalida el enlace de inmediato, incluso si fue reenviado.</p></div>
          {loading ? <p role="status" className="text-sm text-muted-foreground">Cargando accesos…</p> : null}
          {!loading && invitations.length === 0 ? <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Todavía no compartiste el horario con nadie.</p> : null}
          {invitations.map((invitation) => {
            const active = invitationStatus(invitation) === "Activo" || invitationStatus(invitation) === "Pendiente";
            return <article key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><div><p className="font-medium">{invitation.recipientEmail}</p><p className="text-xs text-muted-foreground">{invitation.scheduleType === "base" ? "Horario base" : "Horario planificado"} · {invitationStatus(invitation)} · {formatDate(invitation.expiresAt)}</p></div>{active ? <Button type="button" size="sm" variant="outline" disabled={revokingId === invitation.id} onClick={() => void revoke(invitation)}><ShieldOff aria-hidden="true" />{revokingId === invitation.id ? "Revocando…" : "Revocar"}</Button> : <Check className="size-4 text-muted-foreground" aria-label={invitationStatus(invitation)} />}</article>;
          })}
        </section>

        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  );
}
