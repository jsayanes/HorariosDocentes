import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readSupabasePublicEnvironment } from "./supabase-env";

/** Crea el cliente sólo cuando el modo nube lo solicite; no abre conexión al importarse. */
let browserClient: SupabaseClient | null = null;

/**
 * La grilla pública se consulta desde navegadores y WebViews que pueden
 * conservar respuestas GET. La fuente de verdad es Supabase: nunca una
 * respuesta REST previamente cacheada por el dispositivo.
 */
const noStoreFetch: typeof fetch = (input, init) => fetch(input, {
  ...init,
  cache: "no-store",
});

export function createBrowserSupabaseClient(): SupabaseClient {
  if (browserClient) return browserClient;
  const environment = readSupabasePublicEnvironment({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  if (!environment) throw new Error("La configuración pública de Supabase no está disponible.");
  browserClient = createClient(environment.url, environment.anonKey, {
    global: { fetch: noStoreFetch },
  });
  return browserClient;
}
