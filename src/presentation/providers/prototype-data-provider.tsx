"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { createClientScheduleComposition } from "@/config/client-schedule-composition";
import { scheduleApplication } from "@/config/prototype-composition";
import type { ScheduleSnapshot } from "@/domain/schedule/types";
import { logger } from "@/shared/logging/logger";

type PrototypeDataContextValue = {
  snapshot: ScheduleSnapshot | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

const PrototypeDataContext = createContext<PrototypeDataContextValue | null>(null);

export function PrototypeDataProvider({ children }: { children: React.ReactNode }) {
  const [snapshot, setSnapshot] = useState<ScheduleSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const refreshPromiseRef = useRef<Promise<void> | null>(null);

  const refresh = useCallback((): Promise<void> => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current;
    const operation = (async () => {
      if (mountedRef.current) {
        setLoading(true);
        setError(null);
      }
      try {
        if (process.env.NODE_ENV !== "test") await createClientScheduleComposition();
        const result = await scheduleApplication.getSnapshot();
        if (!result.ok) throw result.error;
        if (mountedRef.current) setSnapshot(result.value);
      } catch (cause) {
        logger.error("No se pudo leer el repositorio local", { cause });
        if (mountedRef.current) setError("No pudimos abrir el almacenamiento local del planificador. Revisá los permisos del navegador y reintentá.");
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    })();
    refreshPromiseRef.current = operation;
    void operation.finally(() => {
      if (refreshPromiseRef.current === operation) refreshPromiseRef.current = null;
    });
    return operation;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    queueMicrotask(() => {
      void refresh();
    });
    return () => {
      mountedRef.current = false;
    };
  }, [refresh]);

  const value = useMemo(() => ({ snapshot, loading, error, refresh }), [snapshot, loading, error, refresh]);
  return <PrototypeDataContext.Provider value={value}>{children}</PrototypeDataContext.Provider>;
}

export function usePrototypeData() {
  const value = useContext(PrototypeDataContext);
  if (!value) throw new Error("usePrototypeData debe usarse dentro de PrototypeDataProvider");
  return value;
}
