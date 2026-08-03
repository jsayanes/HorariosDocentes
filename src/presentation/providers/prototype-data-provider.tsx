"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createClientScheduleComposition, createCloudScheduleComposition, type ClientScheduleComposition } from "@/config/client-schedule-composition";
import { scheduleApplication } from "@/config/prototype-composition";
import { CloudAuthForm } from "@/components/auth/cloud-auth-form";
import { LocalLockScreen } from "@/components/auth/local-lock-screen";
import { Button } from "@/components/ui/button";
import type { ScheduleSnapshot } from "@/domain/schedule/types";
import { DEFAULT_PUBLIC_ACTIVE_DAYS, publishPublicScheduleToCloud, readPublicScheduleFromCloud, type PublicScheduleCache, writePublicScheduleCache } from "@/presentation/providers/public-schedule-cache";

type ProviderState =
  | { status: "initializing" | "protecting" | "unlocking" | "loading-data"; error: null }
  | { status: "needs-password-creation" | "locked" | "error"; error: string | null }
  | { status: "ready"; error: null };
type Value = {
  snapshot: ScheduleSnapshot | null;
  publicSchedule: PublicScheduleCache | null;
  publicScheduleLoading: boolean;
  loading: boolean;
  error: string | null;
  editing: boolean;
  /** Recarga y publica la proyección; false evita anunciar un éxito incompleto. */
  refresh: () => Promise<boolean>;
  lock: () => void;
  requestEditing: () => void;
  savePublicActiveDays: (activeDays: PublicScheduleCache["activeDays"]) => Promise<boolean>;
  refreshPublicSchedule: () => Promise<void>;
};
const Context = createContext<Value | null>(null);
const message = (error: unknown) => error instanceof Error && /contraseña/i.test(error.message) ? "La contraseña no es correcta." : "No pudimos completar la operación local. Podés reintentar.";
const PUBLIC_SCHEDULE_REFRESH_INTERVAL_MS = 15_000;

type PrototypeDataProviderProps = { children: React.ReactNode; compositionFactory?: () => Promise<ClientScheduleComposition> };

export function PrototypeDataProvider({ children, compositionFactory }: PrototypeDataProviderProps) {
  // La aplicación desplegada usa exclusivamente la cuenta cloud. La opción
  // local sólo se conserva mediante una composición inyectada para pruebas.
  const [mode, setMode] = useState<"local" | "cloud">(compositionFactory ? "local" : "cloud");
  const [editing, setEditing] = useState(Boolean(compositionFactory));
  const [cloudAuthenticated, setCloudAuthenticated] = useState(Boolean(compositionFactory));
  const [state, setState] = useState<ProviderState>({ status: "initializing", error: null });
  const [snapshot, setSnapshot] = useState<ScheduleSnapshot | null>(null);
  // La vista pública siempre parte vacía y consulta la proyección compartida.
  // Nunca debe mostrar ni volver a publicar un caché privado/antiguo del navegador.
  const [publicSchedule, setPublicSchedule] = useState<PublicScheduleCache | null>(null);
  const [publicScheduleLoading, setPublicScheduleLoading] = useState(!compositionFactory);
  const composition = useRef<ClientScheduleComposition | null>(null); const mounted = useRef(true); const publicScheduleRef = useRef(publicSchedule);
  useEffect(() => { publicScheduleRef.current = publicSchedule; }, [publicSchedule]);
  const refreshPublicSchedule = useCallback(async () => {
    const shared = await readPublicScheduleFromCloud().catch(() => null);
    if (!mounted.current) return;
    setPublicSchedule(shared);
    if (shared) writePublicScheduleCache(shared);
    setPublicScheduleLoading(false);
  }, []);
  useEffect(() => {
    if (compositionFactory) return;
    mounted.current = true;
    void refreshPublicSchedule();
    const synchronizeWhenVisible = () => {
      if (document.visibilityState === "visible") void refreshPublicSchedule();
    };
    window.addEventListener("focus", synchronizeWhenVisible);
    window.addEventListener("pageshow", synchronizeWhenVisible);
    document.addEventListener("visibilitychange", synchronizeWhenVisible);
    // En una WebView Android la página puede continuar viva al volver a abrir
    // la app. Esta relectura corta evita mostrar un horario público anterior.
    const interval = window.setInterval(synchronizeWhenVisible, PUBLIC_SCHEDULE_REFRESH_INTERVAL_MS);
    return () => {
      mounted.current = false;
      window.removeEventListener("focus", synchronizeWhenVisible);
      window.removeEventListener("pageshow", synchronizeWhenVisible);
      document.removeEventListener("visibilitychange", synchronizeWhenVisible);
      window.clearInterval(interval);
    };
  }, [compositionFactory, refreshPublicSchedule]);
  const publishSnapshot = useCallback(async (nextSnapshot: ScheduleSnapshot, activeDays = publicScheduleRef.current?.activeDays ?? DEFAULT_PUBLIC_ACTIVE_DAYS) => {
    const next = { snapshot: nextSnapshot, activeDays };
    // La copia pública es la que consume la APK y cualquier visitante. No se
    // puede dejar una escritura pendiente: al cerrar el editor quedaría una
    // grilla pública anterior aunque los datos privados ya se hayan guardado.
    if (!compositionFactory && mode === "cloud") await publishPublicScheduleToCloud(next);
    if (!mounted.current) return;
    setPublicSchedule(next);
    writePublicScheduleCache(next);
  }, [compositionFactory, mode]);
  const load = useCallback(async (current: ClientScheduleComposition) => {
    setState({ status: "loading-data", error: null });
    let result = await current.application.getSnapshot();
    if (!result.ok) throw result.error;
    if (!compositionFactory && mode === "cloud" && result.value.timeSlots.length === 0) {
      const grid = await current.application.ensureDefaultTimeGrid();
      if (!grid.ok) throw grid.error;
      result = await current.application.getSnapshot();
      if (!result.ok) throw result.error;
    }
    await publishSnapshot(result.value);
    if (mounted.current) { setSnapshot(result.value); setState({ status: "ready", error: null }); }
  }, [compositionFactory, mode, publishSnapshot]);
  const initialize = useCallback(async () => { try { const current = await (compositionFactory ?? (mode === "cloud" ? createCloudScheduleComposition : createClientScheduleComposition))(); composition.current = current; const status = current.session.getStatus().status; if (status === "unprotected") setState({ status: "needs-password-creation", error: null }); else if (status === "locked") setState({ status: "locked", error: null }); else if (status === "unlocked") { await current.activate(); await load(current); } else setState({ status: "error", error: "No se pudo inicializar la protección local." }); } catch { setState({ status: "error", error: mode === "cloud" ? "No pudimos abrir la sesión cloud." : "No pudimos abrir el almacenamiento local." }); } }, [compositionFactory, load, mode]);
  useEffect(() => { mounted.current = true; if (editing && (mode !== "cloud" || cloudAuthenticated)) queueMicrotask(() => { void initialize(); }); return () => { mounted.current = false; }; }, [cloudAuthenticated, editing, initialize, mode]);
  const protect = useCallback(async (password: string, confirmation?: string) => { const current = composition.current; if (!current) return; setState({ status: "protecting", error: null }); try { await current.session.createProtection(password, confirmation ?? ""); await current.activate(); await load(current); } catch (error) { setSnapshot(null); setState({ status: "needs-password-creation", error: message(error) }); } }, [load]);
  const unlock = useCallback(async (password: string) => { const current = composition.current; if (!current) return; setState({ status: "unlocking", error: null }); try { await current.session.unlock(password); await current.activate(); await load(current); } catch (error) { setSnapshot(null); setState({ status: "locked", error: message(error) }); } }, [load]);
  const lock = useCallback(() => { composition.current?.session.lock(); setSnapshot(null); setState({ status: "locked", error: null }); }, []);
  const requestEditing = useCallback(() => {
    // La edición siempre se protege con la sesión Supabase de la cuenta cloud.
    setMode("cloud");
    setCloudAuthenticated(false);
    setEditing(true);
  }, []);
  const savePublicActiveDays = useCallback(async (activeDays: PublicScheduleCache["activeDays"]): Promise<boolean> => {
    if (!publicSchedule) return false;
    const next = { ...publicSchedule, activeDays };
    try {
      if (!compositionFactory && mode === "cloud") await publishPublicScheduleToCloud(next);
      if (mounted.current) {
        setPublicSchedule(next);
        writePublicScheduleCache(next);
      }
      return true;
    } catch {
      return false;
    }
  }, [compositionFactory, mode, publicSchedule]);
  const refresh = useCallback(async (): Promise<boolean> => {
    if (state.status !== "ready") return false;
    const result = await scheduleApplication.getSnapshot();
    if (!result.ok) {
      setSnapshot(null);
      setState({ status: "error", error: "No pudimos cargar los datos protegidos." });
      return false;
    }
    try {
      await publishSnapshot(result.value);
      if (mounted.current) setSnapshot(result.value);
      return true;
    } catch {
      if (mounted.current) setState({ status: "error", error: "Tus cambios se guardaron, pero no pudimos actualizar el horario público. Reintentá antes de cerrar." });
      return false;
    }
  }, [publishSnapshot, state.status]);
  const value = useMemo(() => ({ snapshot, publicSchedule, publicScheduleLoading, loading: editing && (state.status === "initializing" || state.status === "protecting" || state.status === "unlocking" || state.status === "loading-data"), error: state.status === "error" ? state.error : null, editing, refresh, lock, requestEditing, savePublicActiveDays, refreshPublicSchedule }), [editing, lock, publicSchedule, publicScheduleLoading, refresh, refreshPublicSchedule, requestEditing, savePublicActiveDays, snapshot, state]);
  if (!editing && !compositionFactory) return <Context.Provider value={value}>{children}</Context.Provider>;
  if (mode === "cloud" && !cloudAuthenticated) return <main className="mx-auto grid min-h-screen max-w-md content-center p-6"><CloudAuthForm onAuthenticated={() => setCloudAuthenticated(true)} /></main>;
  if (state.status === "needs-password-creation" || state.status === "protecting") return <LocalLockScreen mode="create" pending={state.status === "protecting"} error={state.error} onSubmit={protect} />;
  if (state.status === "locked" || state.status === "unlocking") return <LocalLockScreen mode="unlock" pending={state.status === "unlocking"} error={state.error} onSubmit={unlock} />;
  if (state.status === "initializing" || state.status === "loading-data") return <p className="p-6" role="status">Cargando información</p>;
  if (state.status === "error") {
    if (mode === "cloud") return <main className="mx-auto grid min-h-screen max-w-md content-center gap-4 p-6">
      <p role="alert" aria-live="assertive">{state.error}</p>
      <Button type="button" onClick={() => { void initialize(); }}>Reintentar conexión cloud</Button>
      <CloudAuthForm notifyOnRestore={false} onAuthenticated={() => setCloudAuthenticated(true)} />
    </main>;
    return <LocalLockScreen mode="unlock" error={state.error} onSubmit={unlock} />;
  }
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function usePrototypeData() { const value = useContext(Context); if (!value) throw new Error("usePrototypeData debe usarse dentro de PrototypeDataProvider"); return value; }
