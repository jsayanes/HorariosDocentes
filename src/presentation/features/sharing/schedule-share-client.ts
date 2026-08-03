import type { ScheduleGridSettings, ScheduleSnapshot } from "@/domain/schedule/types";
import {
  isPublicScheduleCache,
  type PublicScheduleCache,
} from "@/presentation/providers/public-schedule-cache";
import { createBrowserSupabaseClient } from "@/infrastructure/supabase/supabase-client";

export type ScheduleShareInvitation = {
  id: string;
  recipientEmail: string;
  expiresAt: string | null;
  revokedAt: string | null;
  acceptedAt: string | null;
  createdAt: string;
};

type ScheduleShareRow = {
  id: string;
  recipient_email: string;
  expires_at: string | null;
  revoked_at: string | null;
  accepted_at: string | null;
  created_at: string;
};

type SharedScheduleResponse = {
  snapshot: ScheduleSnapshot;
  activeDays: ScheduleGridSettings["activeDays"];
};

function toInvitation(row: ScheduleShareRow): ScheduleShareInvitation {
  return {
    id: row.id,
    recipientEmail: row.recipient_email,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    acceptedAt: row.accepted_at,
    createdAt: row.created_at,
  };
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((value) => {
    binary += String.fromCharCode(value);
  });
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
}

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

function safeError(): Error {
  return new Error("No pudimos completar la invitación. Reintentá.");
}

export async function listScheduleShareInvitations(): Promise<ScheduleShareInvitation[]> {
  const { data, error } = await createBrowserSupabaseClient()
    .from("schedule_share_invitations")
    .select("id, recipient_email, expires_at, revoked_at, accepted_at, created_at")
    .order("created_at", { ascending: false });
  if (error) throw safeError();
  return ((data ?? []) as ScheduleShareRow[]).map(toInvitation);
}

export async function createScheduleShareInvitation(input: {
  recipientEmail: string;
  expiresAt: string | null;
}): Promise<{ invitation: ScheduleShareInvitation; url: string; emailSent: boolean }> {
  const client = createBrowserSupabaseClient();
  const { data: userData, error: userError } = await client.auth.getUser();
  const recipientEmail = normalizeEmail(input.recipientEmail);
  if (userError || !userData.user || !recipientEmail) throw safeError();

  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  const token = base64Url(tokenBytes);
  const tokenHash = await sha256Hex(token);
  const { data, error } = await client
    .from("schedule_share_invitations")
    .insert({
      owner_id: userData.user.id,
      recipient_email: recipientEmail,
      token_hash: tokenHash,
      expires_at: input.expiresAt,
    })
    .select("id, recipient_email, expires_at, revoked_at, accepted_at, created_at")
    .single();
  if (error || !data) throw safeError();

  const url = new URL("/acceso", window.location.origin);
  url.searchParams.set("token", token);
  const { error: emailError } = await client.auth.signInWithOtp({
    email: recipientEmail,
    options: {
      emailRedirectTo: url.toString(),
      shouldCreateUser: true,
    },
  });
  return { invitation: toInvitation(data as ScheduleShareRow), url: url.toString(), emailSent: !emailError };
}

export async function revokeScheduleShareInvitation(id: string): Promise<void> {
  const { error } = await createBrowserSupabaseClient()
    .from("schedule_share_invitations")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .is("revoked_at", null);
  if (error) throw safeError();
}

export async function readScheduleShareInvitation(token: string): Promise<PublicScheduleCache> {
  const { data, error } = await createBrowserSupabaseClient().rpc("read_schedule_share", { p_token: token });
  if (error || !data || typeof data !== "object") throw new Error("Este acceso no está disponible o no corresponde a tu cuenta.");
  const value = data as SharedScheduleResponse;
  const cache: unknown = { snapshot: value.snapshot, activeDays: value.activeDays };
  if (!isPublicScheduleCache(cache)) throw new Error("El horario compartido no tiene un formato válido.");
  return cache;
}

export function createWhatsAppShareUrl(invitationUrl: string): string {
  const message = `Hola. Te comparto acceso de solo lectura a mi horario docente: ${invitationUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function createEmailShareUrl(invitationUrl: string): string {
  const subject = encodeURIComponent("Acceso a horario docente");
  const body = encodeURIComponent(`Hola. Te comparto acceso de solo lectura a mi horario docente: ${invitationUrl}`);
  return `mailto:?subject=${subject}&body=${body}`;
}
