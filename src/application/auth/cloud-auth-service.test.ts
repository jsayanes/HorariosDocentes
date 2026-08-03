import { describe, expect, it, vi } from "vitest";
import { CloudAuthService } from "./cloud-auth-service";
import type { CloudAuthPort } from "./cloud-auth-port";
import type { CloudAuthUser } from "./cloud-auth-types";

const user: CloudAuthUser = { id: "user-a", email: "user-a@example.test" };
const safeMessage = "No pudimos completar la autenticación. Revisá tus datos e intentá de nuevo.";

function createPort(overrides: Partial<CloudAuthPort> = {}): CloudAuthPort {
  return {
    getCurrentUser: vi.fn().mockResolvedValue(null),
    signIn: vi.fn().mockResolvedValue(user),
    signInWithProvider: vi.fn().mockResolvedValue(undefined),
    signUp: vi.fn().mockResolvedValue(user),
    signOut: vi.fn().mockResolvedValue(undefined),
    onAuthStateChange: vi.fn().mockReturnValue(() => undefined),
    ...overrides,
  };
}

describe("CloudAuthService", () => {
  it("restaura los estados anónimo y autenticado", async () => {
    await expect(new CloudAuthService(createPort()).restore()).resolves.toEqual({ status: "anonymous" });
    await expect(new CloudAuthService(createPort({ getCurrentUser: vi.fn().mockResolvedValue(user) })).restore())
      .resolves.toEqual({ status: "authenticated", user });
  });

  it("normaliza los errores de restauración y permite reintentar", async () => {
    const getCurrentUser = vi.fn().mockRejectedValueOnce(new Error("token secreto")).mockResolvedValueOnce(user);
    const service = new CloudAuthService(createPort({ getCurrentUser }));
    await expect(service.restore()).resolves.toEqual({ status: "error", message: safeMessage });
    await expect(service.restore()).resolves.toEqual({ status: "authenticated", user });
  });

  it("resuelve login, registro pendiente y logout", async () => {
    const auth = createPort({ signUp: vi.fn().mockResolvedValue(null) });
    const service = new CloudAuthService(auth);
    await expect(service.signIn("a@example.test", "sin-filtrar")).resolves.toEqual({ status: "authenticated", user });
    await expect(service.signUp("a@example.test", "sin-filtrar")).resolves.toEqual({ status: "anonymous" });
    await expect(service.signOut()).resolves.toEqual({ status: "anonymous" });
  });

  it("no filtra errores de operaciones", async () => {
    const service = new CloudAuthService(createPort({
      signIn: vi.fn().mockRejectedValue(new Error("contraseña-super-secreta")),
      signUp: vi.fn().mockRejectedValue(new Error("contraseña-super-secreta")),
      signOut: vi.fn().mockRejectedValue(new Error("token-super-secreto")),
    }));
    for (const state of await Promise.all([service.signIn("a", "clave"), service.signUp("a", "clave"), service.signOut()])) {
      expect(state).toEqual({ status: "error", message: safeMessage });
      expect(JSON.stringify(state)).not.toContain("secreta");
    }
  });

  it("traduce login, logout y expiración externos y libera una única suscripción", () => {
    const cleanup = vi.fn();
    let event: (next: CloudAuthUser | null) => void = () => undefined;
    const onAuthStateChange = vi.fn().mockImplementation((listener: (next: CloudAuthUser | null) => void) => {
      event = listener;
      return cleanup;
    });
    const listener = vi.fn();
    const stop = new CloudAuthService(createPort({ onAuthStateChange })).subscribe(listener);
    event(user);
    event(null);
    stop();
    expect(listener).toHaveBeenNthCalledWith(1, { status: "authenticated", user });
    expect(listener).toHaveBeenNthCalledWith(2, { status: "anonymous" });
    expect(cleanup).toHaveBeenCalledOnce();
    expect(onAuthStateChange).toHaveBeenCalledOnce();
  });
});
