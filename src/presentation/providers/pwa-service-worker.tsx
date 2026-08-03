"use client";

import { useEffect } from "react";

/** Registra la PWA sin cachear datos de horarios ni respuestas autenticadas. */
export function PwaServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  return null;
}
