import type { ScheduleGridSettings, ScheduleSnapshot } from "@/domain/schedule/types";
import { createBrowserSupabaseClient } from "@/infrastructure/supabase/supabase-client";

const STORAGE_KEY = "planificador-docente.public-schedule.v1";
export const DEFAULT_PUBLIC_ACTIVE_DAYS: ScheduleGridSettings["activeDays"] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
];

export type PublicScheduleCache = {
  snapshot: ScheduleSnapshot;
  activeDays: ScheduleGridSettings["activeDays"];
};

function isScheduleSnapshot(value: unknown): value is ScheduleSnapshot {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return [
    "academicYears",
    "locations",
    "institutions",
    "subjects",
    "groups",
    "timeSlots",
    "baseClasses",
    "weeklyChanges",
  ].every((key) => Array.isArray(candidate[key]));
}

function isDevelopmentScheduleSnapshot(snapshot: ScheduleSnapshot): boolean {
  return snapshot.baseClasses.some((item) => item.id === "clase-01")
    && snapshot.institutions.some((item) => item.id === "liceo-12")
    && snapshot.subjects.some((item) => item.id === "matematica");
}

function isActiveDays(value: unknown): value is ScheduleGridSettings["activeDays"] {
  return Array.isArray(value) && value.length > 0 && value.every((day) => typeof day === "string");
}

export function isPublicScheduleCache(value: unknown): value is PublicScheduleCache {
  return Boolean(
    value
    && typeof value === "object"
    && isScheduleSnapshot((value as Record<string, unknown>).snapshot)
    && !isDevelopmentScheduleSnapshot((value as Record<string, unknown>).snapshot as ScheduleSnapshot)
    && isActiveDays((value as Record<string, unknown>).activeDays),
  );
}

export function hasStoredPublicScheduleCache(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return isPublicScheduleCache(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null"));
  } catch {
    return false;
  }
}

export function readPublicScheduleCache(): PublicScheduleCache | null {
  if (typeof window === "undefined") return null;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");
    if (isPublicScheduleCache(parsed)) return parsed;
  } catch {
    // Un caché público corrupto no debe impedir la consulta de la grilla.
  }
  return null;
}

export function writePublicScheduleCache(value: PublicScheduleCache): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
}

export function isNotebookBrowser() {
  if (typeof window === "undefined") return false;
  return window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
}

export async function publishPublicScheduleToLocalServer(value: PublicScheduleCache): Promise<void> {
  if (!isNotebookBrowser()) return;
  await fetch("/api/public-schedule", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
}

export async function readPublicScheduleFromLocalServer(): Promise<PublicScheduleCache | null> {
  const response = await fetch("/api/public-schedule", { cache: "no-store" });
  if (!response.ok) return null;
  const value: unknown = await response.json();
  return isPublicScheduleCache(value) ? value : null;
}

/** Fuente pública persistente: no depende del disco efímero de Vercel. */
export async function readPublicScheduleFromCloud(): Promise<PublicScheduleCache | null> {
  const { data, error } = await createBrowserSupabaseClient()
    .from("published_schedule")
    .select("snapshot, active_days")
    .eq("id", true)
    .maybeSingle();
  if (error || !data) return null;
  const value: unknown = { snapshot: data.snapshot, activeDays: data.active_days };
  return isPublicScheduleCache(value) ? value : null;
}

/** La escritura se autoriza por RLS con la sesión cloud del propietario. */
export async function publishPublicScheduleToCloud(value: PublicScheduleCache): Promise<void> {
  const client = createBrowserSupabaseClient();
  const { data, error: userError } = await client.auth.getUser();
  if (userError || !data.user) throw new Error("Se requiere una sesión para publicar el horario.");
  const { error } = await client.from("published_schedule").upsert({
    id: true,
    owner_id: data.user.id,
    snapshot: value.snapshot,
    active_days: value.activeDays,
  }, { onConflict: "id" });
  if (error) throw new Error("No se pudo actualizar el horario público.");
}
