"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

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

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await scheduleApplication.getSnapshot();
      if (!result.ok) throw result.error;
      setSnapshot(result.value);
    } catch (cause) {
      logger.error("No se pudo leer el repositorio de prototipo", { cause });
      setError("No pudimos cargar los datos simulados.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    scheduleApplication.getSnapshot()
      .then((result) => {
        if (active && result.ok) setSnapshot(result.value);
        if (active && !result.ok) setError(result.error.message);
      })
      .catch((cause: unknown) => {
        logger.error("No se pudo iniciar el repositorio de prototipo", { cause });
        if (active) setError("No pudimos cargar los datos simulados.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(() => ({ snapshot, loading, error, refresh }), [snapshot, loading, error, refresh]);
  return <PrototypeDataContext.Provider value={value}>{children}</PrototypeDataContext.Provider>;
}

export function usePrototypeData() {
  const value = useContext(PrototypeDataContext);
  if (!value) throw new Error("usePrototypeData debe usarse dentro de PrototypeDataProvider");
  return value;
}
