import { afterEach, describe, expect, it, vi } from "vitest";
import { createBrowserSupabaseClient } from "./supabase-client";
import { readSupabasePublicEnvironment } from "./supabase-env";

describe("configuración pública de Supabase", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("permanece ausente sin exponer valores", () => {
    expect(readSupabasePublicEnvironment({})).toBeNull();
  });
  it("acepta exclusivamente URL y clave anónima públicas", () => {
    expect(readSupabasePublicEnvironment({ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-test" }))
      .toEqual({ url: "http://127.0.0.1:54321", anonKey: "anon-test" });
  });
  it("crea el cliente sólo al invocarse y falla si falta configuración pública", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    expect(createBrowserSupabaseClient).toThrow("configuración pública de Supabase");
  });
  it("crea un cliente con valores públicos cuando el modo cloud lo solicita", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-test");
    expect(createBrowserSupabaseClient()).toHaveProperty("auth");
  });
});
