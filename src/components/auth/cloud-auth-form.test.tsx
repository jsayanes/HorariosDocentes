/** @vitest-environment jsdom */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CloudAuthService } from "@/application/auth/cloud-auth-service";
import type { CloudAuthPort } from "@/application/auth/cloud-auth-port";
import type { CloudAuthUser } from "@/application/auth/cloud-auth-types";
import { CloudAuthForm } from "./cloud-auth-form";

const account: CloudAuthUser = { id: "private-id", email: "a@example.test" };
const safeMessage = "No pudimos completar la autenticación. Revisá tus datos e intentá de nuevo.";

function createPort(overrides: Partial<CloudAuthPort> = {}) {
  const port: CloudAuthPort = {
    getCurrentUser: vi.fn().mockResolvedValue(null), signIn: vi.fn().mockResolvedValue(account),
    signInWithProvider: vi.fn().mockResolvedValue(undefined),
    signUp: vi.fn().mockResolvedValue(account), signOut: vi.fn().mockResolvedValue(undefined),
    onAuthStateChange: vi.fn().mockReturnValue(() => undefined), ...overrides,
  };
  return { port, auth: new CloudAuthService(port) };
}

describe("CloudAuthForm", () => {
  it("muestra loading y luego un login semántico", async () => {
    let resolve: (value: CloudAuthUser | null) => void = () => undefined;
    const getCurrentUser = vi.fn().mockReturnValue(new Promise<CloudAuthUser | null>((done) => { resolve = done; }));
    render(<CloudAuthForm auth={createPort({ getCurrentUser }).auth} />);
    expect(screen.getByRole("status")).toHaveTextContent("Recuperando sesión cloud…");
    resolve(null);
    const email = await screen.findByLabelText("Correo");
    expect(email).toHaveAttribute("type", "email");
    expect(email).toHaveAttribute("autocomplete", "email");
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("autocomplete", "current-password");
  });

  it("valida campos, anuncia errores y enfoca el primer error", async () => {
    const user = userEvent.setup();
    render(<CloudAuthForm auth={createPort().auth} />);
    await screen.findByRole("heading", { name: "Iniciar sesión cloud" });
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));
    const email = screen.getByLabelText("Correo");
    expect(await screen.findByText("El correo es obligatorio.")).toBeInTheDocument();
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAttribute("aria-describedby", "cloud-email-error");
    expect(email).toHaveFocus();
  });

  it("normaliza correo, conserva contraseña, bloquea doble envío y recupera tras éxito", async () => {
    const user = userEvent.setup();
    let resolve: (value: CloudAuthUser) => void = () => undefined;
    const signIn = vi.fn().mockReturnValue(new Promise<CloudAuthUser>((done) => { resolve = done; }));
    const harness = createPort({ signIn });
    render(<CloudAuthForm auth={harness.auth} />);
    await screen.findByRole("heading", { name: "Iniciar sesión cloud" });
    await user.type(screen.getByLabelText("Correo"), "  a@example.test  ");
    await user.type(screen.getByLabelText("Contraseña"), " clave  ");
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));
    expect(screen.getByRole("button", { name: "Procesando…" })).toBeDisabled();
    await user.keyboard("{Enter}");
    expect(signIn).toHaveBeenCalledOnce();
    expect(signIn).toHaveBeenCalledWith("a@example.test", " clave  ");
    resolve(account);
    expect(await screen.findByText("Sesión iniciada como a@example.test.")).toBeInTheDocument();
  });

  it("notifica al onboarding únicamente después de autenticar correctamente", async () => {
    const user = userEvent.setup();
    const onAuthenticated = vi.fn();
    render(<CloudAuthForm auth={createPort().auth} onAuthenticated={onAuthenticated} />);
    await screen.findByRole("heading", { name: "Iniciar sesión cloud" });
    await user.type(screen.getByLabelText("Correo"), "a@example.test");
    await user.type(screen.getByLabelText("Contraseña"), "secreto");
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));
    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledOnce());
  });

  it("inicia la redirección segura a Google sin enviar contraseña", async () => {
    const user = userEvent.setup();
    const signInWithProvider = vi.fn().mockResolvedValue(undefined);
    render(<CloudAuthForm auth={createPort({ signInWithProvider }).auth} />);
    await screen.findByRole("heading", { name: "Iniciar sesión cloud" });
    await user.click(screen.getByRole("button", { name: "Continuar con Google" }));
    expect(signInWithProvider).toHaveBeenNthCalledWith(1, "google");
  });

  it("inicia la redirección segura a GitHub sin enviar contraseña", async () => {
    const user = userEvent.setup();
    const signInWithProvider = vi.fn().mockResolvedValue(undefined);
    render(<CloudAuthForm auth={createPort({ signInWithProvider }).auth} />);
    await screen.findByRole("heading", { name: "Iniciar sesión cloud" });
    await user.click(screen.getByRole("button", { name: "Continuar con GitHub" }));
    expect(signInWithProvider).toHaveBeenCalledWith("github");
  });

  it("muestra error seguro y permite reintentar", async () => {
    const user = userEvent.setup();
    const signIn = vi.fn().mockRejectedValueOnce(new Error("contraseña-no-visible")).mockResolvedValueOnce(account);
    render(<CloudAuthForm auth={createPort({ signIn }).auth} />);
    await screen.findByRole("heading", { name: "Iniciar sesión cloud" });
    await user.type(screen.getByLabelText("Correo"), "a@example.test");
    await user.type(screen.getByLabelText("Contraseña"), "secreto");
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));
    const error = await screen.findByRole("alert");
    expect(error).toHaveTextContent(safeMessage);
    expect(error).not.toHaveTextContent("contraseña-no-visible");
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));
    expect(await screen.findByText("Sesión iniciada como a@example.test.")).toBeInTheDocument();
  });

  it("separa registro pendiente y autenticado", async () => {
    const user = userEvent.setup();
    const signUp = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(account);
    render(<CloudAuthForm auth={createPort({ signUp }).auth} />);
    await screen.findByRole("heading", { name: "Iniciar sesión cloud" });
    await user.click(screen.getByRole("button", { name: "Crear cuenta" }));
    expect(screen.getByRole("heading", { name: "Crear cuenta cloud" })).toBeInTheDocument();
    expect(screen.getByLabelText("Contraseña")).toHaveAttribute("autocomplete", "new-password");
    await user.type(screen.getByLabelText("Correo"), "a@example.test");
    await user.type(screen.getByLabelText("Contraseña"), "secreto");
    await user.click(screen.getByRole("button", { name: "Crear cuenta" }));
    await waitFor(() => expect(signUp).toHaveBeenCalledOnce());
    expect(screen.getByRole("heading", { name: "Crear cuenta cloud" })).toBeInTheDocument();
  });

  it("muestra sólo correo y permite reintentar logout", async () => {
    const user = userEvent.setup();
    const signOut = vi.fn().mockRejectedValueOnce(new Error("refresh-token-secreto")).mockResolvedValueOnce(undefined);
    render(<CloudAuthForm auth={createPort({ getCurrentUser: vi.fn().mockResolvedValue(account), signOut }).auth} />);
    expect(await screen.findByText("Sesión iniciada como a@example.test.")).toBeInTheDocument();
    expect(screen.queryByText("private-id")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cerrar sesión" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(safeMessage);
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));
    expect(await screen.findByRole("heading", { name: "Iniciar sesión cloud" })).toBeInTheDocument();
  });

  it("aplica eventos externos y libera la suscripción al desmontar", async () => {
    let event: (user: CloudAuthUser | null) => void = () => undefined;
    const cleanup = vi.fn();
    const onAuthStateChange = vi.fn().mockImplementation((listener: (user: CloudAuthUser | null) => void) => { event = listener; return cleanup; });
    const view = render(<CloudAuthForm auth={createPort({ onAuthStateChange }).auth} />);
    await screen.findByRole("heading", { name: "Iniciar sesión cloud" });
    event(account);
    expect(await screen.findByText("Sesión iniciada como a@example.test.")).toBeInTheDocument();
    event(null);
    expect(await screen.findByRole("heading", { name: "Iniciar sesión cloud" })).toBeInTheDocument();
    view.unmount();
    expect(cleanup).toHaveBeenCalledOnce();
  });
});
