/** @vitest-environment jsdom */
import { describe, expect, it, vi } from "vitest";
import { CloudAuthenticationError, SupabaseAuthAdapter, type SupabaseAuthClient } from "./supabase-auth-adapter";

const user = { id: "user-a", email: "user-a@example.test" };

function createClient(): SupabaseAuthClient & { unsubscribe: ReturnType<typeof vi.fn> } {
  const unsubscribe = vi.fn();
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
      signInWithPassword: vi.fn().mockResolvedValue({ data: { user }, error: null }),
      signInWithOAuth: vi.fn().mockResolvedValue({ data: { url: "https://provider.example.test" }, error: null }),
      signUp: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe } } }),
    },
    unsubscribe,
  };
}

describe("SupabaseAuthAdapter", () => {
  it("mapea sesión anónima y autenticada sin tokens", async () => {
    const client = createClient();
    const auth = new SupabaseAuthAdapter(client);
    await expect(auth.getCurrentUser()).resolves.toBeNull();
    client.auth.getUser = vi.fn().mockResolvedValue({ data: { user }, error: null });
    await expect(auth.getCurrentUser()).resolves.toEqual(user);
    expect(JSON.stringify(await auth.getCurrentUser())).not.toMatch(/token|refresh/i);
  });

  it("normaliza error de login sin incluir contraseña", async () => {
    const client = createClient();
    client.auth.signInWithPassword = vi.fn().mockResolvedValue({ data: { user: null }, error: { message: "contraseña-secreta" } });
    const error = await new SupabaseAuthAdapter(client).signIn("a@example.test", "contraseña-secreta").catch((value: unknown) => value);
    expect(error).toBeInstanceOf(CloudAuthenticationError);
    expect(String(error)).not.toContain("contraseña-secreta");
  });

  it("distingue registro autenticado de confirmación pendiente", async () => {
    const client = createClient();
    const auth = new SupabaseAuthAdapter(client);
    await expect(auth.signUp("a@example.test", "secreto")).resolves.toBeNull();
    client.auth.signUp = vi.fn().mockResolvedValue({ data: { user }, error: null });
    await expect(auth.signUp("a@example.test", "secreto")).resolves.toEqual(user);
  });

  it("redirige a Google y GitHub sin exponer ni persistir credenciales", async () => {
    const client = createClient();
    const auth = new SupabaseAuthAdapter(client);
    await auth.signInWithProvider("google");
    await auth.signInWithProvider("github");
    expect(client.auth.signInWithOAuth).toHaveBeenNthCalledWith(1, {
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    expect(client.auth.signInWithOAuth).toHaveBeenNthCalledWith(2, {
      provider: "github",
      options: { redirectTo: window.location.origin },
    });
  });

  it("realiza logout y normaliza su fallo", async () => {
    const client = createClient();
    const auth = new SupabaseAuthAdapter(client);
    await expect(auth.signOut()).resolves.toBeUndefined();
    client.auth.signOut = vi.fn().mockResolvedValue({ error: { message: "refresh-token" } });
    await expect(auth.signOut()).rejects.toBeInstanceOf(CloudAuthenticationError);
  });

  it("traduce login, logout y expiración de suscripción y la libera", () => {
    const client = createClient();
    let event: (event: string, session: { user: typeof user } | null) => void = () => undefined;
    client.auth.onAuthStateChange = vi.fn().mockImplementation((listener) => {
      event = listener;
      return { data: { subscription: { unsubscribe: client.unsubscribe } } };
    });
    const listener = vi.fn();
    const stop = new SupabaseAuthAdapter(client).onAuthStateChange(listener);
    event("SIGNED_IN", { user });
    event("SIGNED_OUT", null);
    event("TOKEN_REFRESHED", null);
    stop();
    expect(listener).toHaveBeenNthCalledWith(1, user);
    expect(listener).toHaveBeenNthCalledWith(2, null);
    expect(listener).toHaveBeenNthCalledWith(3, null);
    expect(client.unsubscribe).toHaveBeenCalledOnce();
  });
});
