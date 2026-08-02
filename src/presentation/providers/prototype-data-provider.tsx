"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createClientScheduleComposition, createCloudScheduleComposition, type ClientScheduleComposition } from "@/config/client-schedule-composition";
import { scheduleApplication } from "@/config/prototype-composition";
import { CloudAuthForm } from "@/components/auth/cloud-auth-form";
import { LocalLockScreen } from "@/components/auth/local-lock-screen";
import { Button } from "@/components/ui/button";
import { PersistenceModeStep, type PersistenceChoice } from "@/components/onboarding/persistence-mode-step";
import type { ScheduleSnapshot } from "@/domain/schedule/types";

type ProviderState =
  | { status: "initializing" | "protecting" | "unlocking" | "loading-data"; error: null }
  | { status: "needs-password-creation" | "locked" | "error"; error: string | null }
  | { status: "ready"; error: null };
type Value = { snapshot: ScheduleSnapshot | null; loading: boolean; error: string | null; refresh: () => Promise<void>; lock: () => void };
const Context = createContext<Value | null>(null);
const message = (error: unknown) => error instanceof Error && /contraseña/i.test(error.message) ? "La contraseña no es correcta." : "No pudimos completar la operación local. Podés reintentar.";

type PrototypeDataProviderProps = { children: React.ReactNode; compositionFactory?: () => Promise<ClientScheduleComposition> };
const PERSISTENCE_MODE_KEY = "planificador-docente.persistence-mode";

function readPersistenceMode(): PersistenceChoice | null {
  if (typeof window === "undefined") return null;
  const value = window.sessionStorage.getItem(PERSISTENCE_MODE_KEY);
  return value === "local" || value === "cloud" ? value : null;
}

export function PrototypeDataProvider({ children, compositionFactory }: PrototypeDataProviderProps) {
  const [mode, setMode] = useState<PersistenceChoice | null>(compositionFactory ? "local" : null);
  const [cloudReady, setCloudReady] = useState(false);
  const [state, setState] = useState<ProviderState>({ status: "initializing", error: null });
  const [snapshot, setSnapshot] = useState<ScheduleSnapshot | null>(null);
  const composition = useRef<ClientScheduleComposition | null>(null); const mounted = useRef(true);
  const persistenceModeInitialized = useRef(Boolean(compositionFactory));
  useEffect(() => {
    if (compositionFactory || persistenceModeInitialized.current) return;
    persistenceModeInitialized.current = true;
    setMode(readPersistenceMode());
  }, [compositionFactory]);
  const load = useCallback(async (current: ClientScheduleComposition) => { setState({ status: "loading-data", error: null }); const result = await current.application.getSnapshot(); if (!result.ok) throw result.error; if (mounted.current) { setSnapshot(result.value); setState({ status: "ready", error: null }); } }, []);
  const initialize = useCallback(async () => { if (!mode) return; try { const current = await (compositionFactory ?? (mode === "cloud" ? createCloudScheduleComposition : createClientScheduleComposition))(); composition.current = current; if (mode === "cloud") setCloudReady(true); const status = current.session.getStatus().status; if (status === "unprotected") setState({ status: "needs-password-creation", error: null }); else if (status === "locked") setState({ status: "locked", error: null }); else if (status === "unlocked") { await current.activate(); await load(current); } else setState({ status: "error", error: "No se pudo inicializar la protección local." }); } catch { setState({ status: "error", error: mode === "cloud" ? "No pudimos abrir la sesión cloud." : "No pudimos abrir el almacenamiento local." }); } }, [compositionFactory, load, mode]);
  useEffect(() => { mounted.current = true; if (mode === "local" || compositionFactory) queueMicrotask(() => { void initialize(); }); return () => { mounted.current = false; }; }, [compositionFactory, initialize, mode]);
  const protect = useCallback(async (password: string, confirmation?: string) => { const current = composition.current; if (!current) return; setState({ status: "protecting", error: null }); try { await current.session.createProtection(password, confirmation ?? ""); await current.activate(); await load(current); } catch (error) { setSnapshot(null); setState({ status: "needs-password-creation", error: message(error) }); } }, [load]);
  const unlock = useCallback(async (password: string) => { const current = composition.current; if (!current) return; setState({ status: "unlocking", error: null }); try { await current.session.unlock(password); await current.activate(); await load(current); } catch (error) { setSnapshot(null); setState({ status: "locked", error: message(error) }); } }, [load]);
  const lock = useCallback(() => { composition.current?.session.lock(); setSnapshot(null); setState({ status: "locked", error: null }); }, []);
  const selectMode = useCallback((next: PersistenceChoice) => { persistenceModeInitialized.current = true; window.sessionStorage.setItem(PERSISTENCE_MODE_KEY, next); setMode(next); }, []);
  const refresh = useCallback(async () => { if (state.status !== "ready") return; const result = await scheduleApplication.getSnapshot(); if (!result.ok) { setSnapshot(null); setState({ status: "error", error: "No pudimos cargar los datos protegidos." }); return; } setSnapshot(result.value); }, [state.status]);
  const value = useMemo(() => ({ snapshot, loading: state.status === "initializing" || state.status === "protecting" || state.status === "unlocking" || state.status === "loading-data", error: state.status === "error" ? state.error : null, refresh, lock }), [snapshot, state, refresh, lock]);
  if (!mode) return <PersistenceModeStep onSelect={selectMode} />;
  if (mode === "cloud" && !cloudReady) return <main className="mx-auto grid min-h-screen max-w-md content-center p-6"><CloudAuthForm onAuthenticated={() => { void initialize(); }} /></main>;
  if (state.status === "needs-password-creation" || state.status === "protecting") return <LocalLockScreen mode="create" pending={state.status === "protecting"} error={state.error} onSubmit={protect} />;
  if (state.status === "locked" || state.status === "unlocking") return <LocalLockScreen mode="unlock" pending={state.status === "unlocking"} error={state.error} onSubmit={unlock} />;
  if (state.status === "initializing" || state.status === "loading-data") return <p className="p-6" role="status">Cargando información</p>;
  if (state.status === "error") {
    if (mode === "cloud") return <main className="mx-auto grid min-h-screen max-w-md content-center gap-4 p-6">
      <p role="alert" aria-live="assertive">{state.error}</p>
      <Button type="button" onClick={() => { void initialize(); }}>Reintentar conexión cloud</Button>
      <CloudAuthForm notifyOnRestore={false} onAuthenticated={() => { void initialize(); }} />
    </main>;
    return <LocalLockScreen mode="unlock" error={state.error} onSubmit={unlock} />;
  }
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function usePrototypeData() { const value = useContext(Context); if (!value) throw new Error("usePrototypeData debe usarse dentro de PrototypeDataProvider"); return value; }
